-- Iron Log: Supabase database setup.
-- Paste this whole file in Supabase > SQL Editor > New query, then press Run.
-- Running it again is safe.

-- ============================================================
-- 1) Profiles: one row per account, filled in automatically.
-- ============================================================
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  created_at timestamptz not null default now(),
  last_seen  timestamptz not null default now(),
  status     text not null default 'active' check (status in ('active', 'blocked')),
  plan       text not null default 'free'   check (plan in ('free', 'pro')),
  is_admin   boolean not null default false
);
alter table public.profiles enable row level security;
-- No policies on purpose: nobody reads or edits profiles directly.
-- The functions below are the only way in, and they check who is asking.

-- A profile is made only once the person confirms the sign-in code (Dec 19 2026).
-- Supabase makes the account as soon as a code is requested, so a mistyped email
-- (like @gamil.com) used to show up in the admin list though it never got in.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null then
    insert into public.profiles (id, email) values (new.id, coalesce(new.email, ''))
    on conflict (id) do nothing;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row when (new.email_confirmed_at is not null)
  execute function public.handle_new_user();

drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_new_user();

-- Confirmed accounts made before this file ran get a profile too.
insert into public.profiles (id, email, created_at)
select u.id, coalesce(u.email, ''), u.created_at from auth.users u
where u.email_confirmed_at is not null
on conflict (id) do nothing;

-- Small helpers used by the policies and functions below.
create or replace function public.is_active()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active');
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active' and is_admin);
$$;

-- ============================================================
-- 2) Records: every workout, program, custom exercise and setting.
--    The phone keeps a copy and syncs. The server sets updated_at,
--    so the last change to reach the server wins. Deletes are soft.
-- ============================================================
create table if not exists public.records (
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null check (char_length(kind) between 1 and 32),
  id         text not null check (char_length(id) between 1 and 80),
  data       jsonb,
  updated_at timestamptz not null default clock_timestamp(),
  deleted_at timestamptz,
  primary key (user_id, kind, id)
);
create index if not exists records_user_updated on public.records (user_id, updated_at);
alter table public.records enable row level security;

drop policy if exists "read own records" on public.records;
create policy "read own records" on public.records
  for select to authenticated
  using (user_id = auth.uid() and public.is_active());
-- No insert/update/delete policies: writes go only through push_records().

create or replace function public.push_records(items jsonb)
returns table (kind text, id text, updated_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  it jsonb;
  now_ts timestamptz;
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if not public.is_active() then raise exception 'blocked' using errcode = '42501'; end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 500 then
    raise exception 'bad batch' using errcode = '22023';
  end if;
  -- One account can't fill the free database: 50,000 records is years of training.
  if (select count(*) from records r where r.user_id = uid) > 50000 then
    raise exception 'too many records' using errcode = '54000';
  end if;
  for it in select * from jsonb_array_elements(items) loop
    now_ts := clock_timestamp();
    if jsonb_typeof(it) <> 'object'
       or (it->>'kind') is null or (it->>'kind') not in ('workout', 'program', 'exercise', 'note', 'settings')
       or coalesce(length(it->>'id'), 0) not between 1 and 64 then
      raise exception 'bad record' using errcode = '22023';
    end if;
    if coalesce((it->>'deleted')::boolean, false) then
      insert into records as r (user_id, kind, id, data, updated_at, deleted_at)
      values (uid, it->>'kind', it->>'id', null, now_ts, now_ts)
      on conflict (user_id, kind, id) do update
        set data = null, updated_at = now_ts, deleted_at = coalesce(r.deleted_at, now_ts);
    else
      if pg_column_size(it->'data') > 200000 then raise exception 'record too big' using errcode = '22023'; end if;
      insert into records as r (user_id, kind, id, data, updated_at, deleted_at)
      values (uid, it->>'kind', it->>'id', it->'data', now_ts, null)
      on conflict (user_id, kind, id) do update
        set data = excluded.data, updated_at = now_ts, deleted_at = null;
    end if;
    kind := it->>'kind'; id := it->>'id'; updated_at := now_ts;
    return next;
  end loop;
end $$;

-- ============================================================
-- 3) touch(): called when the app opens. Saves "last seen" and
--    tells the app if the account is blocked, Pro or admin.
-- ============================================================
create or replace function public.touch()
returns table (status text, plan text, is_admin boolean, email text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  insert into profiles (id, email)
  select u.id, coalesce(u.email, '') from auth.users u where u.id = auth.uid()
  on conflict (id) do nothing;
  return query
    with u as (
      update profiles p set last_seen = now()
      where p.id = auth.uid()
      returning p.status, p.plan, p.is_admin, p.email
    ) select * from u;
end $$;

-- ============================================================
-- 4) Exercise videos the admin changed. Missing row = the link
--    built into the app. url = '' means "no video".
-- ============================================================
create table if not exists public.exercise_videos (
  exercise_id text primary key check (char_length(exercise_id) between 1 and 80),
  url         text not null check (url = '' or url ~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be)/'),
  updated_at  timestamptz not null default now()
);
alter table public.exercise_videos enable row level security;
drop policy if exists "anyone can read videos" on public.exercise_videos;
create policy "anyone can read videos" on public.exercise_videos
  for select to anon, authenticated using (true);

-- ============================================================
-- 5) Admin functions. Each one checks on the server that the
--    caller is an active admin, so hiding buttons is not the guard.
-- ============================================================
create or replace function public.admin_list_users(search text default '', filter text default 'all')
returns table (id uuid, email text, created_at timestamptz, last_seen timestamptz, status text, plan text, is_admin boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select p.id, p.email, p.created_at, p.last_seen, p.status, p.plan, p.is_admin
    from profiles p
    join auth.users u on u.id = p.id and u.email_confirmed_at is not null
    where (coalesce(search, '') = '' or p.email ilike '%' || replace(replace(search, '%', '\%'), '_', '\_') || '%')
      and case coalesce(filter, 'all')
            when 'active'  then p.status = 'active'
            when 'blocked' then p.status = 'blocked'
            when 'pro'     then p.plan = 'pro'
            else true
          end
    order by p.created_at desc
    limit 200;
end $$;

create or replace function public.admin_stats()
returns table (total bigint, active_week bigint, pro bigint, blocked bigint)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select count(*),
           count(*) filter (where p.last_seen > now() - interval '7 days'),
           count(*) filter (where p.plan = 'pro'),
           count(*) filter (where p.status = 'blocked')
    from profiles p
    join auth.users u on u.id = p.id and u.email_confirmed_at is not null;
end $$;

create or replace function public.admin_set_status(target uuid, new_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if new_status not in ('active', 'blocked') then raise exception 'bad status' using errcode = '22023'; end if;
  if target = auth.uid() and new_status = 'blocked' then raise exception 'self' using errcode = '22023'; end if;
  update profiles set status = new_status where id = target;
end $$;

create or replace function public.admin_set_plan(target uuid, new_plan text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if new_plan not in ('free', 'pro') then raise exception 'bad plan' using errcode = '22023'; end if;
  update profiles set plan = new_plan where id = target;
end $$;

create or replace function public.admin_set_video(ex_id text, new_url text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if new_url is null then
    delete from exercise_videos where exercise_id = ex_id;
  else
    insert into exercise_videos (exercise_id, url, updated_at) values (ex_id, new_url, now())
    on conflict (exercise_id) do update set url = excluded.url, updated_at = now();
  end if;
end $$;

-- ============================================================
-- 6) ping(): the free GitHub keep-alive calls this every 4 days
--    so Supabase doesn't pause the project.
-- ============================================================
create or replace function public.ping()
returns text language sql stable as $$ select 'ok'::text $$;

-- ============================================================
-- 7) Who may call what.
-- ============================================================
revoke all on function public.push_records(jsonb), public.touch(),
  public.admin_list_users(text, text), public.admin_stats(),
  public.admin_set_status(uuid, text), public.admin_set_plan(uuid, text),
  public.admin_set_video(text, text), public.is_active(), public.is_admin(),
  public.handle_new_user() from public, anon;
grant execute on function public.push_records(jsonb), public.touch(),
  public.admin_list_users(text, text), public.admin_stats(),
  public.admin_set_status(uuid, text), public.admin_set_plan(uuid, text),
  public.admin_set_video(text, text), public.is_active(), public.is_admin() to authenticated;
grant execute on function public.ping() to anon, authenticated;
grant select on public.records to authenticated;
grant select on public.exercise_videos to anon, authenticated;

-- ============================================================
-- 8) Make yourself admin. Do this ONCE, after you log in to the
--    app for the first time with your own email. Replace the email,
--    then run only this line:
--
--    update public.profiles set is_admin = true where email = 'YOUR-EMAIL@gmail.com';
-- ============================================================

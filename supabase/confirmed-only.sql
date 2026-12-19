-- Iron Log: only confirmed accounts count (Dec 19 2026).
-- Paste this whole file in Supabase > SQL Editor > New query, then press Run. Safe to run again.
--
-- Before: Supabase makes an account the moment someone asks for a sign-in code, so a mistyped
-- email (like @gamil.com) showed in the admin list and the numbers though it never got in.
-- After: a profile is made only once the code is confirmed, and the admin list, the numbers
-- and the new-user notification count confirmed accounts only. Nothing is deleted.

-- 1) Make the profile only after the code is confirmed.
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

-- 2) Admin list and numbers: confirmed accounts only.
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

create or replace function public.admin_push_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'total',       (select count(*) from profiles p join auth.users u on u.id = p.id and u.email_confirmed_at is not null),
    'active_week', (select count(*) from profiles p join auth.users u on u.id = p.id and u.email_confirmed_at is not null
                    where p.last_seen > now() - interval '7 days'),
    'push_users',  (select count(distinct s.user_id) from push_subscriptions s join profiles p on p.id = s.user_id and p.status = 'active'),
    'ios',         (select count(*) from push_subscriptions where endpoint like 'https://web.push.apple.com/%'),
    'android',     (select count(*) from push_subscriptions where endpoint like 'https://fcm.googleapis.com/%'),
    'other',       (select count(*) from push_subscriptions where endpoint not like 'https://web.push.apple.com/%' and endpoint not like 'https://fcm.googleapis.com/%'),
    'log',         coalesce((select jsonb_agg(jsonb_build_object('at', l.at, 'kind', l.kind, 'label', l.label, 'sent', l.sent, 'failed', l.failed, 'gone', l.gone, 'men', l.men, 'women', l.women) order by l.at desc)
                             from (select * from push_log order by at desc limit 20) l), '[]'::jsonb)
  );
end $$;

create or replace function public.admin_user_insights()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare out jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  with pf as (
    select r.data->'profile' p
    from records r join profiles u on u.id = r.user_id
    where r.kind = 'settings' and r.id = 'main' and r.deleted_at is null
      and jsonb_typeof(r.data->'profile') = 'object'
  ), v as (
    select case when p->>'gender' in ('male', 'female') then p->>'gender' end g,
           case when (p->>'age') ~ '^\d{1,3}(\.\d+)?$' and (p->>'age')::numeric between 13 and 90 then (p->>'age')::numeric end age,
           case when (p->>'weight') ~ '^\d{1,3}(\.\d+)?$' and (p->>'weight')::numeric between 30 and 300 then (p->>'weight')::numeric end w,
           case when p->>'goal' in ('cut', 'bulk') then p->>'goal' end goal,
           case when p->>'level' in ('beginner', 'intermediate', 'pro') then p->>'level' end lvl,
           case when (p->>'days') ~ '^[2-6]$' then (p->>'days')::int end days,
           case when p->>'equipment' = 'gym' then 'gym' when p->>'equipment' in ('home_db', 'bodyweight') then 'home' end eq
    from pf
  )
  select jsonb_build_object(
    'total',    (select count(*) from profiles p join auth.users u on u.id = p.id and u.email_confirmed_at is not null),
    'profiles', count(*) filter (where g is not null),
    'male',     count(*) filter (where g = 'male'),
    'female',   count(*) filter (where g = 'female'),
    'age', jsonb_build_object(
      'b', jsonb_build_array(count(*) filter (where age < 18), count(*) filter (where age >= 18 and age < 25),
                             count(*) filter (where age >= 25 and age < 35), count(*) filter (where age >= 35 and age < 45),
                             count(*) filter (where age >= 45)),
      'avg', round(avg(age))),
    'weight', jsonb_build_object(
      'b', jsonb_build_array(count(*) filter (where w < 60), count(*) filter (where w >= 60 and w < 75),
                             count(*) filter (where w >= 75 and w < 90), count(*) filter (where w >= 90 and w < 105),
                             count(*) filter (where w >= 105)),
      'avg_male', round(avg(w) filter (where g = 'male')), 'avg_female', round(avg(w) filter (where g = 'female'))),
    'goal',  jsonb_build_object('bulk', count(*) filter (where goal = 'bulk'), 'cut', count(*) filter (where goal = 'cut')),
    'level', jsonb_build_object('beginner', count(*) filter (where lvl = 'beginner'), 'intermediate', count(*) filter (where lvl = 'intermediate'), 'pro', count(*) filter (where lvl = 'pro')),
    'days',  jsonb_build_array(count(*) filter (where days = 2), count(*) filter (where days = 3), count(*) filter (where days = 4),
                               count(*) filter (where days = 5), count(*) filter (where days = 6)),
    'equipment', jsonb_build_object('gym', count(*) filter (where eq = 'gym'), 'home', count(*) filter (where eq = 'home'))
  ) into out from v;
  return out;
end $$;

revoke all on function public.handle_new_user() from public, anon;
revoke all on function public.admin_list_users(text, text), public.admin_stats(),
  public.admin_push_stats(), public.admin_user_insights() from public, anon;
grant execute on function public.admin_list_users(text, text), public.admin_stats(),
  public.admin_push_stats(), public.admin_user_insights() to authenticated;

-- 3) The "new user" phone notification: count confirmed accounts only.
--    Changes only the count line of that function, if it exists, so its private topic stays out of here.
do $$
declare def text;
begin
  if to_regprocedure('public.notify_new_user()') is not null then
    def := pg_get_functiondef('public.notify_new_user()'::regprocedure);
    if position('select count(*) into total from public.profiles;' in def) > 0 then
      execute replace(def, 'select count(*) into total from public.profiles;',
        'select count(*) into total from public.profiles p join auth.users u on u.id = p.id where u.email_confirmed_at is not null;');
    end if;
  end if;
end $$;

-- 4) How many accounts never confirmed the code (hidden now, not deleted).
select count(*) as unconfirmed_accounts from auth.users where email_confirmed_at is null;

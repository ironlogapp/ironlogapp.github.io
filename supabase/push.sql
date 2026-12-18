-- Iron Log — notifications add-on. Run this ONCE in Supabase (SQL Editor → New query → paste → Run),
-- after schema.sql. It changes none of the existing tables, functions or triggers.
-- Safe to run again.
--
-- A phone that turns notifications on saves its push address here. The hourly sender on GitHub
-- (scripts/send-push.mjs) reads this table with the secret key and sends the reminders.
-- Phones can only add, update or remove their own address, through the functions below.

create table if not exists public.push_subscriptions (
  endpoint    text primary key
              check (char_length(endpoint) <= 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[!-~]{8,}$'),
  user_id     uuid not null references auth.users (id) on delete cascade,
  p256dh      text not null check (p256dh ~ '^[A-Za-z0-9_-]{86,88}$'),
  auth        text not null check (auth ~ '^[A-Za-z0-9_-]{22,24}$'),
  prefs       jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  last_remind date,
  last_weekly date
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
-- No policies on purpose: the table is reached only through the functions below.
revoke all on public.push_subscriptions from anon, authenticated;

-- Keeps only the settings the app knows, with safe values.
create or replace function public.push_clean_prefs(p jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $$
declare
  days jsonb;
  hour int := 17;
  tz text := 'Asia/Riyadh';
  b jsonb := case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end;
begin
  select coalesce(jsonb_agg(distinct d order by d), '[]'::jsonb) into days
  from (select (e #>> '{}')::int as d from jsonb_array_elements(case when jsonb_typeof(b->'days') = 'array' then b->'days' else '[]'::jsonb end) e
        where jsonb_typeof(e) = 'number' and (e #>> '{}') ~ '^[0-6]$') x;
  if jsonb_typeof(b->'hour') = 'number' and (b->>'hour') ~ '^([0-9]|1[0-9]|2[0-3])$' then hour := (b->>'hour')::int; end if;
  if jsonb_typeof(b->'tz') = 'string' and length(b->>'tz') <= 64
     and exists (select 1 from pg_timezone_names where name = b->>'tz') then tz := b->>'tz'; end if;
  return jsonb_build_object(
    'remind', coalesce(case when jsonb_typeof(b->'remind') = 'boolean' then (b->>'remind')::boolean end, true),
    'days',   days,
    'hour',   hour,
    'pr',     coalesce(case when jsonb_typeof(b->'pr') = 'boolean' then (b->>'pr')::boolean end, true),
    'weekly', coalesce(case when jsonb_typeof(b->'weekly') = 'boolean' then (b->>'weekly')::boolean end, true),
    'lang',   case when b->>'lang' = 'en' then 'en' else 'ar' end,
    'fem',    coalesce(case when jsonb_typeof(b->'fem') = 'boolean' then (b->>'fem')::boolean end, false),
    'tz',     tz
  );
end $$;

-- The app calls this when notifications are turned on, and again when a setting changes.
create or replace function public.push_save(ep text, p256dh text, auth text, prefs jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if not public.is_active() then raise exception 'blocked' using errcode = '42501'; end if;
  insert into push_subscriptions as s (endpoint, user_id, p256dh, auth, prefs)
  values (ep, uid, p256dh, auth, public.push_clean_prefs(prefs))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        prefs = excluded.prefs, updated_at = now(),
        -- the same phone moved to another account: start its "already sent today" marks again
        last_remind = case when s.user_id = excluded.user_id then s.last_remind end,
        last_weekly = case when s.user_id = excluded.user_id then s.last_weekly end;
  -- At most 5 phones or browsers per account: the oldest goes.
  delete from push_subscriptions
  where user_id = uid and endpoint in (
    select endpoint from push_subscriptions where user_id = uid order by updated_at desc offset 5);
end $$;

-- The app calls this when notifications are turned off, or on sign-out.
create or replace function public.push_remove(ep text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  delete from push_subscriptions where endpoint = ep and user_id = auth.uid();
end $$;

-- Reads a timestamp that a phone sent, or null when it isn't one.
create or replace function public.push_ts(x text)
returns timestamptz language plpgsql stable as $$
begin
  return x::timestamptz;
exception when others then
  return null;
end $$;

-- ---------- for the sender only (the secret key) ----------
-- Everyone with notifications on, with what the sender needs to decide: the last 9 days of workouts
-- (counts only, no weights), the active program's day names, and when they last trained.
create or replace function public.push_targets()
returns table (endpoint text, p256dh text, auth text, prefs jsonb, last_remind date, last_weekly date,
               is_admin boolean, last_finished_at timestamptz, recent jsonb, program jsonb)
language sql stable security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth, s.prefs, s.last_remind, s.last_weekly, p.is_admin,
    (select max(public.push_ts(r.data->>'finishedAt')) from records r
      where r.user_id = s.user_id and r.kind = 'workout' and r.deleted_at is null),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'started_at', r.data->>'startedAt', 'finished_at', r.data->>'finishedAt',
        'day_id', r.data->>'dayId', 'program_id', r.data->>'programId',
        'sets', (select count(*) from jsonb_array_elements(case when jsonb_typeof(r.data->'items') = 'array' then r.data->'items' else '[]' end) it,
                      jsonb_array_elements(case when jsonb_typeof(it->'logs') = 'array' then it->'logs' else '[]' end) l
                 where coalesce(l->>'type', 'normal') <> 'warmup' and coalesce(l->>'done', 'true') <> 'false'),
        'prs',  (select count(*) from jsonb_array_elements(case when jsonb_typeof(r.data->'items') = 'array' then r.data->'items' else '[]' end) it,
                      jsonb_array_elements(case when jsonb_typeof(it->'logs') = 'array' then it->'logs' else '[]' end) l
                 where coalesce(l->>'pr', '') <> '' and coalesce(l->>'done', 'true') <> 'false')))
      from records r
      where r.user_id = s.user_id and r.kind = 'workout' and r.deleted_at is null and r.data is not null
        and public.push_ts(r.data->>'startedAt') > now() - interval '9 days'), '[]'::jsonb),
    (select jsonb_build_object('id', pr.id, 'days',
        coalesce((select jsonb_agg(jsonb_build_object('id', d->>'id', 'name', left(d->>'name', 40)))
                  from jsonb_array_elements(case when jsonb_typeof(pr.data->'days') = 'array' then pr.data->'days' else '[]' end) d), '[]'))
      from records st
      join records pr on pr.user_id = st.user_id and pr.kind = 'program' and pr.id = st.data->>'activeProgramId' and pr.deleted_at is null
      where st.user_id = s.user_id and st.kind = 'settings' and st.id = 'main' and st.deleted_at is null)
  from push_subscriptions s
  join profiles p on p.id = s.user_id and p.status = 'active';
$$;

-- The sender marks what it sent today, so a second run in the same hour sends nothing.
create or replace function public.push_mark(ep text, kind text, day date)
returns void language plpgsql security definer set search_path = public as $$
begin
  if kind = 'remind' then update push_subscriptions set last_remind = day where endpoint = ep;
  elsif kind = 'weekly' then update push_subscriptions set last_weekly = day where endpoint = ep;
  end if;
end $$;

-- The push service said this phone unsubscribed: forget it.
create or replace function public.push_drop(ep text)
returns void language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = ep;
$$;

-- ---------- who may call what ----------
revoke all on function public.push_clean_prefs(jsonb), public.push_save(text, text, text, jsonb), public.push_remove(text),
  public.push_targets(), public.push_ts(text), public.push_mark(text, text, date), public.push_drop(text) from public, anon, authenticated;
grant execute on function public.push_save(text, text, text, jsonb), public.push_remove(text) to authenticated;
grant execute on function public.push_targets(), public.push_mark(text, text, date), public.push_drop(text) to service_role;

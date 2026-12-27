-- Iron Log — leaderboard add-on. Run this ONCE in Supabase (SQL Editor → New query → paste → Run),
-- after schema.sql. It adds nothing to schema.sql and changes none of its tables.
--
-- The leaderboard is opt-in: nobody appears on it until they join from the app with a display name
-- they choose. It never shows an email. Leaving removes them at once.
-- Scores are counted on the server from each member's own synced workouts:
--   days   = days with at least one finished workout (lb_day)
--   prs    = personal records (at most 20 counted per workout)
--   sets   = working sets logged (at most 60 counted per workout)
-- Profile photos (Dec 23 2026, his rule): a man's small profile photo shows next to his name.
-- A woman's photo never shows, to anyone. No gender set = no photo. Only the tiny copy
-- (avatarSm, a small JPEG) leaves the settings record; nothing else in that record is read out.
-- Safe to run again.

create table if not exists public.leaderboard_members (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 24),
  joined_at    timestamptz not null default now()
);
alter table public.leaderboard_members enable row level security;
-- No policies on purpose: the table is reached only through the functions below.
revoke all on public.leaderboard_members from anon, authenticated;

-- Reads a timestamp that a phone sent, or null when it isn't one.
create or replace function public.lb_ts(x text)
returns timestamptz language plpgsql stable as $$
begin
  return x::timestamptz;
exception when others then
  return null;
end $$;

-- The day a workout counts for: the one the person confirmed in the app (Dec 26 2026), else the day it started
-- on in Riyadh time. It was the UTC day, so 1 PM and 1 AM the next day counted as one day.
create or replace function public.lb_day(d text, at timestamptz)
returns date language plpgsql stable as $$
begin
  if d ~ '^\d{4}-\d{2}-\d{2}$' then return d::date; end if;
  return (at at time zone 'Asia/Riyadh')::date;
exception when others then
  return (at at time zone 'Asia/Riyadh')::date;
end $$;

create or replace function public.lb_arr(x jsonb)
returns jsonb language sql immutable as $$
  select case when jsonb_typeof(x) = 'array' then x else '[]'::jsonb end;
$$;

-- Join, or change the display name.
create or replace function public.lb_join(name text)
returns text language plpgsql security definer set search_path = public as $$
declare clean text;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if not public.is_active() then raise exception 'blocked' using errcode = '42501'; end if;
  clean := btrim(regexp_replace(coalesce(name, ''), '\s+', ' ', 'g'));
  if char_length(clean) not between 2 and 24 then raise exception 'bad name' using errcode = '22023'; end if;
  if clean ~* '(https?:|www\.|\.com|[<>@/\\])' then raise exception 'bad name' using errcode = '22023'; end if;
  insert into leaderboard_members (user_id, display_name) values (auth.uid(), clean)
  on conflict (user_id) do update set display_name = excluded.display_name;
  return clean;
end $$;

create or replace function public.lb_leave()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  delete from leaderboard_members where user_id = auth.uid();
end $$;

-- My display name, or no row when I haven't joined.
create or replace function public.lb_me()
returns table (display_name text)
language sql stable security definer set search_path = public as $$
  select m.display_name from leaderboard_members m where m.user_id = auth.uid();
$$;

-- The small photo shown next to a member's name: men only, a checked small JPEG only, else null.
create or replace function public.lb_photo(uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when s.data->'profile'->>'gender' = 'male'
     and s.data->>'avatar' is not null
     and char_length(s.data->>'avatarSm') <= 9000
     and s.data->>'avatarSm' ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$'
    then s.data->>'avatarSm' end
  from records s
  where s.user_id = uid and s.kind = 'settings' and s.id = 'main' and s.deleted_at is null;
$$;
revoke all on function public.lb_photo(uuid) from public, anon, authenticated;

-- Top 50 for a metric and period, plus my own row when I'm a member outside the top 50.
-- photo: see lb_photo (men only). Adding that column needs the old function dropped first.
begin;
drop function if exists public.lb_top(text, text);
create function public.lb_top(metric text, period text)
returns table (rank int, display_name text, score int, is_me boolean, photo text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare since timestamptz;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if metric not in ('days', 'prs', 'sets') or period not in ('month', 'all') then
    raise exception 'bad request' using errcode = '22023';
  end if;
  since := case when period = 'month' then date_trunc('month', now()) else '-infinity'::timestamptz end;
  return query
  with w as (
    select r.user_id, r.data, public.lb_ts(r.data->>'startedAt') as at
    from records r
    join leaderboard_members m on m.user_id = r.user_id
    join profiles p on p.id = r.user_id and p.status = 'active'
    where r.kind = 'workout' and r.deleted_at is null and r.data is not null
      and public.lb_ts(r.data->>'finishedAt') is not null
  ), ok as (
    select * from w where w.at is not null and w.at >= since and w.at <= now() + interval '1 day'
  ), per as (
    select ok.user_id, ok.at, public.lb_day(ok.data->>'day', ok.at) as day,
      (select count(*) from jsonb_array_elements(public.lb_arr(ok.data->'items')) it,
              jsonb_array_elements(public.lb_arr(it->'logs')) l
        where coalesce(l->>'pr', '') <> '' and coalesce(l->>'done', 'true') <> 'false') as prs,
      (select count(*) from jsonb_array_elements(public.lb_arr(ok.data->'items')) it,
              jsonb_array_elements(public.lb_arr(it->'logs')) l
        where coalesce(l->>'type', 'normal') <> 'warmup' and coalesce(l->>'done', 'true') <> 'false') as sets
    from ok
  ), sc as (
    select m.user_id, m.display_name,
      coalesce(case metric
        when 'days' then (select count(distinct per.day) from per where per.user_id = m.user_id)
        when 'prs'  then (select sum(least(per.prs, 20)) from per where per.user_id = m.user_id)
        else             (select sum(least(per.sets, 60)) from per where per.user_id = m.user_id)
      end, 0)::int as score
    from leaderboard_members m
    join profiles p on p.id = m.user_id and p.status = 'active'
  ), ranked as (
    select (rank() over (order by sc.score desc))::int as rank, sc.display_name, sc.score,
      (sc.user_id = auth.uid()) as is_me,
      row_number() over (order by sc.score desc, sc.display_name) as rn,
      sc.user_id
    from sc
  )
  select ranked.rank, ranked.display_name, ranked.score, ranked.is_me, public.lb_photo(ranked.user_id)
  from ranked where ranked.rn <= 50 or ranked.is_me
  order by ranked.rn;
end $$;
commit;

revoke all on function public.lb_join(text), public.lb_leave(), public.lb_me(), public.lb_top(text, text) from public, anon;
grant execute on function public.lb_join(text), public.lb_leave(), public.lb_me(), public.lb_top(text, text) to authenticated;

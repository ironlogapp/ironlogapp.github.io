-- Iron Log — «استخدام البرنامج» (usage analytics) for the admin panel (Dec 20 2026).
-- Run this ONCE in Supabase (SQL Editor → New query → paste → Run), after schema.sql, push.sql,
-- leaderboard.sql and admin-stats.sql. Safe to run again. It adds two small helpers and one
-- function; it changes no table, trigger or existing function, and records nothing new.
--
-- Everything comes from what the app already syncs: finished workouts, programs, custom exercises,
-- notes, the settings record (onboarding answers, weigh-ins, Pro tools, share name), plus the
-- notifications, leaderboard and feedback tables. Admins only: the function checks is_admin() itself.
--
-- Filters: period '7' | '30' | '90' | 'all'; gender 'all' | 'male' | 'female';
--          level 'all' | 'beginner' | 'intermediate' | 'pro'; age 'all' | 'u18' | '18' | '25' | '35' | '45'.
-- Gender, level and age come from the onboarding answers, so with any of them set, people who
-- never finished onboarding are left out. Times of day are in Egypt time (most users are there).

-- A timestamp that a phone sent, or null when it isn't one.
create or replace function public.us_ts(x text)
returns timestamptz language plpgsql stable as $$
begin
  if x is null or length(x) > 40 then return null; end if;
  return x::timestamptz;
exception when others then
  return null;
end $$;

create or replace function public.us_arr(x jsonb)
returns jsonb language sql immutable as $$
  select case when jsonb_typeof(x) = 'array' then x else '[]'::jsonb end;
$$;

create or replace function public.admin_usage(period text default '30', gender text default 'all',
                                              level text default 'all', age text default 'all')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  since timestamptz;
  ndays int;
  tz constant text := 'Africa/Cairo';
  out jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  period := coalesce(period, '30'); gender := coalesce(gender, 'all');
  level := coalesce(level, 'all'); age := coalesce(age, 'all');
  if period not in ('7', '30', '90', 'all')
     or gender not in ('all', 'male', 'female')
     or level not in ('all', 'beginner', 'intermediate', 'pro')
     or age not in ('all', 'u18', '18', '25', '35', '45') then
    raise exception 'bad filter' using errcode = '22023';
  end if;
  ndays := case period when '7' then 7 when '30' then 30 when '90' then 90 else null end;
  since := case when ndays is null then '-infinity'::timestamptz
                else date_trunc('day', now() at time zone tz) at time zone tz - make_interval(days => ndays - 1) end;

  with s as (   -- the settings record of each confirmed account
    select p.id, lower(u.email) email, p.last_seen, u.created_at, r.data d, u.raw_app_meta_data meta,
           case when jsonb_typeof(r.data->'profile') = 'object' then r.data->'profile' end pf
    from profiles p
    join auth.users u on u.id = p.id and u.email_confirmed_at is not null
    left join records r on r.user_id = p.id and r.kind = 'settings' and r.id = 'main' and r.deleted_at is null
  ), seg as (   -- the people the filters keep
    select s.*,
           case when pf->>'gender' in ('male', 'female') then pf->>'gender' end g,
           left(coalesce(pf->>'name', ''), 40) nm
    from s
    where (gender = 'all' or pf->>'gender' = gender)
      and (level = 'all' or pf->>'level' = level)
      and (age = 'all' or (
            (pf->>'age') ~ '^\d{1,3}$' and case age
              when 'u18' then (pf->>'age')::int < 18
              when '18'  then (pf->>'age')::int between 18 and 24
              when '25'  then (pf->>'age')::int between 25 and 34
              when '35'  then (pf->>'age')::int between 35 and 44
              else (pf->>'age')::int >= 45 end))
  ), wall as (  -- every finished workout of these people, with sane times
    select r.user_id, r.data, us_ts(r.data->>'startedAt') at, us_ts(r.data->>'finishedAt') fin,
           r.data->>'programId' pid
    from records r join seg on seg.id = r.user_id
    where r.kind = 'workout' and r.deleted_at is null and jsonb_typeof(r.data) = 'object'
  ), wok as (
    select * from wall where at is not null and fin is not null and at <= now() + interval '1 day'
  ), w as (     -- …inside the period
    select wok.*,
      (select count(*) from jsonb_array_elements(us_arr(wok.data->'items')) it, jsonb_array_elements(us_arr(it->'logs')) l
        where coalesce(l->>'type', 'normal') <> 'warmup' and coalesce(l->>'done', 'true') <> 'false') sets,
      (select count(*) from jsonb_array_elements(us_arr(wok.data->'items')) it, jsonb_array_elements(us_arr(it->'logs')) l
        where coalesce(l->>'pr', '') <> '' and coalesce(l->>'done', 'true') <> 'false') prs,
      case when extract(epoch from (wok.fin - wok.at)) between 60 and 5 * 3600
           then extract(epoch from (wok.fin - wok.at)) / 60 end mins
    from wok where wok.at >= since
  ), prog as (  -- programs of these people and what kind each is
    select r.user_id, r.id,
           case when r.data->>'suggested' = 'true' then 'plan'
                when coalesce(r.data->>'fromStarter', '') <> '' then 'starter'
                when coalesce(r.data->>'author', '') <> '' then 'friend'
                else 'custom' end k,
           r.data->>'fromStarter' starter
    from records r join seg on seg.id = r.user_id
    where r.kind = 'program' and r.deleted_at is null and jsonb_typeof(r.data) = 'object'
  ), per as (   -- per person, in the period
    select seg.id, count(w.at) n, count(distinct (w.at at time zone tz)::date) days,
           coalesce(sum(w.sets), 0) sets, coalesce(sum(least(w.prs, 20)), 0) prs, max(w.at) last_at
    from seg left join w on w.user_id = seg.id group by seg.id
  ), ex as (    -- working sets per exercise
    select it->>'ex' ex, count(*) sets, count(distinct w.user_id) users
    from w, jsonb_array_elements(us_arr(w.data->'items')) it, jsonb_array_elements(us_arr(it->'logs')) l
    where jsonb_typeof(it) = 'object' and coalesce(it->>'ex', '') <> '' and length(it->>'ex') <= 64
      and coalesce(l->>'type', 'normal') <> 'warmup' and coalesce(l->>'done', 'true') <> 'false'
    group by 1
  ), act as (   -- the program each person has on now
    select seg.id, coalesce(prog.k, 'none') k, prog.starter
    from seg left join prog on prog.user_id = seg.id and prog.id = seg.d->>'activeProgramId'
  ), who as (  -- one line per person for the action lists (all time, not only the period)
    select seg.id, count(wok.at) n, max(wok.at) last_at,
           count(distinct (wok.at at time zone tz)::date) filter (where wok.at >= now() - interval '30 days') d30,
           count(wok.at) filter (where wok.at >= now() - interval '30 days') n30
    from seg left join wok on wok.user_id = seg.id group by seg.id
  ), trend as (
    select case when ndays is not null and ndays <= 30 then
      (select jsonb_agg(jsonb_build_object('d', to_char(dd, 'YYYY-MM-DD'),
                'w', (select count(*) from w where (w.at at time zone tz)::date = dd::date),
                'u', (select count(distinct w.user_id) from w where (w.at at time zone tz)::date = dd::date)) order by dd)
       from generate_series((now() at time zone tz)::date - (ndays - 1), (now() at time zone tz)::date, interval '1 day') dd)
    else
      (select jsonb_agg(jsonb_build_object('d', to_char(wk, 'YYYY-MM-DD'),
                'w', (select count(*) from w where date_trunc('week', w.at at time zone tz) = wk),
                'u', (select count(distinct w.user_id) from w where date_trunc('week', w.at at time zone tz) = wk)) order by wk)
       from generate_series(date_trunc('week', now() at time zone tz) - interval '11 weeks', date_trunc('week', now() at time zone tz), interval '1 week') wk)
    end t
  )
  select jsonb_build_object(
    'period', period, 'since', case when ndays is null then null else since end,
    'people',   (select count(*) from seg),
    'opened',   (select count(*) from seg where seg.last_seen >= since),
    'trained',  (select count(*) from per where per.n > 0),
    'workouts', (select count(*) from w),
    'sets',     (select coalesce(sum(w.sets), 0) from w),
    'prs',      (select coalesce(sum(least(w.prs, 20)), 0) from w),
    'avg_min',  (select round(avg(w.mins)) from w),
    'per_week', (select case when count(distinct w.user_id) = 0 then null
                             else round(count(*)::numeric / count(distinct w.user_id)
                                        / greatest(1, (case when ndays is not null then ndays
                                            else greatest(7, extract(epoch from now() - min(w.at)) / 86400)::int end)) * 7, 1) end from w),
    -- how many workouts each person did in the period: 0, 1, 2-4, 5-9, 10+
    'spread',   (select jsonb_build_array(count(*) filter (where n = 0), count(*) filter (where n = 1),
                   count(*) filter (where n between 2 and 4), count(*) filter (where n between 5 and 9),
                   count(*) filter (where n >= 10)) from per),
    'top',      coalesce((select jsonb_agg(jsonb_build_object('name', seg.nm, 'email', seg.email, 'gender', seg.g,
                   'n', t.n, 'days', t.days, 'sets', t.sets, 'prs', t.prs, 'last', t.last_at) order by t.n desc, t.sets desc)
                 from (select * from per where per.n > 0 order by per.n desc, per.sets desc, per.days desc limit 10) t
                 join seg on seg.id = t.id), '[]'::jsonb),
    'trend',    (select t from trend),
    'dow',      (select jsonb_agg((select count(*) from w where extract(dow from w.at at time zone tz) = k)) from generate_series(0, 6) k),
    'hours',    (select jsonb_agg((select count(*) from w where extract(hour from w.at at time zone tz) = k)) from generate_series(0, 23) k),
    -- where the workouts in the period came from
    'source',   (select jsonb_build_object(
                   'plan',    count(*) filter (where pr.k = 'plan'),
                   'starter', count(*) filter (where pr.k = 'starter'),
                   'friend',  count(*) filter (where pr.k = 'friend'),
                   'custom',  count(*) filter (where pr.k = 'custom' or (w.pid is not null and pr.k is null)),
                   'free',    count(*) filter (where w.pid is null))
                 from w left join prog pr on pr.user_id = w.user_id and pr.id = w.pid),
    'active',   (select jsonb_build_object('plan', count(*) filter (where k = 'plan'), 'starter', count(*) filter (where k = 'starter'),
                   'friend', count(*) filter (where k = 'friend'), 'custom', count(*) filter (where k = 'custom'),
                   'none', count(*) filter (where k = 'none')) from act),
    'starters', coalesce((select jsonb_object_agg(starter, c) from (select starter, count(*) c from act where k = 'starter' and starter is not null group by 1) x), '{}'::jsonb),
    'ex',       coalesce((select jsonb_object_agg(ex, jsonb_build_array(sets, users)) from (select * from ex order by sets desc limit 400) x), '{}'::jsonb),
    -- the action lists: who stopped opening, who stopped training, who never trained, who trains most
    'rows',     coalesce((select jsonb_agg(jsonb_build_array(seg.nm, seg.email, seg.g,
                   case when seg.pf->>'goal' in ('cut', 'bulk') then seg.pf->>'goal' end,
                   seg.last_seen, seg.created_at, who.n, who.last_at, who.d30, who.n30,
                   coalesce(seg.meta, '{}'::jsonb) ?| array['mail_optout', 'followup_bounced']) order by seg.created_at)
                 from seg join who on who.id = seg.id), '[]'::jsonb),
    -- features each person has used at least once (since they joined, not only in the period)
    'features', jsonb_build_object(
      'workout',   (select count(distinct user_id) from wok),
      'program',   (select count(*) from act where k <> 'none'),
      'weigh',     (select count(*) from seg where jsonb_array_length(us_arr(seg.d->'bodyLog')) >= 1),
      'weigh2',    (select count(*) from seg where jsonb_array_length(us_arr(seg.d->'bodyLog')) >= 2),
      'custom_ex', (select count(distinct r.user_id) from records r join seg on seg.id = r.user_id where r.kind = 'exercise' and r.deleted_at is null),
      'notes',     (select count(distinct r.user_id) from records r join seg on seg.id = r.user_id where r.kind = 'note' and r.deleted_at is null),
      'own_prog',  (select count(distinct user_id) from prog where k = 'custom'),
      'shared',    (select count(*) from seg where coalesce(seg.d->>'shareName', '') <> ''),
      'pro_tools', (select count(*) from seg where seg.d->>'proTools' = 'true'),
      'push',      (select count(distinct x.user_id) from push_subscriptions x join seg on seg.id = x.user_id),
      'board',     (select count(*) from leaderboard_members m join seg on seg.id = m.user_id),
      'feedback',  (select count(*) from feedback f join seg on seg.id = f.user_id))
  ) into out;
  return out;
end $$;

revoke all on function public.admin_usage(text, text, text, text), public.us_ts(text), public.us_arr(jsonb) from public, anon;
grant execute on function public.admin_usage(text, text, text, text) to authenticated;

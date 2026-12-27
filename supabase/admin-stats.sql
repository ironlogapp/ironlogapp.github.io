-- Iron Log — admin numbers: notifications and "about the users". Run this ONCE in Supabase
-- (SQL Editor → New query → paste → Run), after push.sql. Safe to run again.
-- It changes none of the existing tables, functions or triggers.
--
-- push_log keeps one row per kind of notification per send: how many went out, failed, or were
-- removed because the phone turned notifications off. Counts only: no emails, names or phones.

create table if not exists public.push_log (
  id     bigint generated always as identity primary key,
  at     timestamptz not null default now(),
  kind   text not null check (kind in ('remind', 'weekly', 'announce', 'test')),
  label  text check (label is null or label ~ '^[a-z0-9-]{1,60}$'),
  sent   int not null default 0 check (sent between 0 and 1000000),
  failed int not null default 0 check (failed between 0 and 1000000),
  gone   int not null default 0 check (gone between 0 and 1000000)
);
-- How many men and how many women each send reached (Dec 19 2026). Empty for sends before that.
alter table public.push_log add column if not exists men   int check (men is null or men between 0 and 1000000);
alter table public.push_log add column if not exists women int check (women is null or women between 0 and 1000000);
create index if not exists push_log_at on public.push_log (at desc);
alter table public.push_log enable row level security;
-- No policies on purpose: reached only through the functions below.
revoke all on public.push_log from anon, authenticated;

-- The GitHub sender adds the counts of one send (at most 10 rows a call). Keeps 90 days.
create or replace function public.push_log_add(items jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 10 then raise exception 'bad items'; end if;
  insert into push_log (kind, label, sent, failed, gone, men, women)
  select x->>'kind', nullif(x->>'label', ''),
         greatest(0, coalesce((x->>'sent')::int, 0)), greatest(0, coalesce((x->>'failed')::int, 0)), greatest(0, coalesce((x->>'gone')::int, 0)),
         greatest(0, (x->>'men')::int), greatest(0, (x->>'women')::int)
  from jsonb_array_elements(items) x;
  delete from push_log where at < now() - interval '90 days';
end $$;

-- What the admin panel shows. Admins only.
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

-- ============================================================
-- About the users: totals only, from what each person entered the first time
-- they opened the app (settings record → profile). No emails, names or single rows
-- ever leave this function. Values outside the app's own limits are not counted.
-- ============================================================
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

-- ============================================================
-- Accounts that asked for a sign-in code and never confirmed it (Dec 19 2026). Hidden from
-- the user list and every number above; the admin opens them with the «ما أكدوش الكود» filter.
-- The app guesses a likely reason from these facts; nothing here is deleted.
--   sent_at    when Supabase last sent the code (empty = it never went out)
--   attempts   how many times a code was asked for (from Supabase's own log, if it has one)
--   mailed     when the one-time "finish signing up" email went out (set by the GitHub sender)
--   bounced    mail came back (full mailbox, no such address): found by the GitHub sender in the app's
--              inbox (bounce_reason: full / not_found / other) or marked by the admin. Never emailed.
--   confirmed  the confirmed emails, so the app can spot the same person signing up again
--              with the email typed right (the admin already sees these in the user list)
-- ============================================================
create or replace function public.admin_unconfirmed_users()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare tries jsonb := '{}'::jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  -- Supabase's own log of code requests, when the project keeps one.
  if to_regclass('auth.audit_log_entries') is not null then
    begin
      execute $q$
        select coalesce(jsonb_object_agg(a.uid, a.c), '{}'::jsonb) from (
          select e.payload->>'actor_id' uid, count(*) c
          from auth.audit_log_entries e
          where e.payload->>'action' in ('user_confirmation_requested', 'user_recovery_requested', 'user_repeated_signup')
            and e.payload->>'actor_id' in (select id::text from auth.users where email_confirmed_at is null)
          group by 1) a $q$ into tries;
    exception when others then tries := '{}'::jsonb;
    end;
  end if;
  return jsonb_build_object(
    'unconfirmed', coalesce((
      select jsonb_agg(jsonb_build_object(
               'email', lower(coalesce(u.email, '')), 'created_at', u.created_at,
               'sent_at', greatest(u.confirmation_sent_at, u.recovery_sent_at),
               'attempts', (tries->>(u.id::text))::int,
               'mailed', u.raw_app_meta_data->>'followup_sent_at',
               'bounced', u.raw_app_meta_data->>'followup_bounced',
               'bounce_reason', u.raw_app_meta_data->>'bounce_reason') order by u.created_at desc)
      from auth.users u where u.email_confirmed_at is null), '[]'::jsonb),
    'confirmed', coalesce((
      select jsonb_agg(lower(u.email) order by u.created_at)
      from auth.users u where u.email_confirmed_at is not null and u.email is not null), '[]'::jsonb));
end $$;

-- The admin marks (or unmarks) an unconfirmed email whose mail came back, e.g. "mailbox full".
-- Only accounts that never confirmed; only this one note on the account changes.
create or replace function public.admin_mark_bounced(target_email text, bounced boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update auth.users u
     set raw_app_meta_data = case when bounced
           then coalesce(u.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('followup_bounced', now(), 'bounce_reason', 'manual')
           else coalesce(u.raw_app_meta_data, '{}'::jsonb) - 'followup_bounced' - 'bounce_reason' end
   where lower(u.email) = lower(target_email) and u.email_confirmed_at is null;
end $$;

-- ============================================================
-- Confirmed users for the «فاضلك خطوة» email (Dec 20 2026): the admin's «ما كمّلوش بياناتهم» filter
-- shows who never finished their details and the next batch; the GitHub sender sends it.
-- name is only used to tell who finished (the name is a required step), and to greet people.
-- Dec 24 2026: also the «غابوا أسبوع» filter and its «بنطمن عليك 🤍» email (last_seen, last_sync, away_mailed).
-- Dec 27 2026: also the «لسه ما بدأوش» filter and its «محتاج مساعدة في أول تمرينة؟» email (never_logged, first_mailed).
-- never_logged is only a yes/no: is there any workout on the account, even one started or deleted. The
-- workouts themselves are never opened here, and nothing about them leaves this function.
-- ============================================================
create or replace function public.admin_users_mail()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'email', lower(u.email), 'created_at', u.created_at,
      'name', left(coalesce(r.data->'profile'->>'name', ''), 60),
      'gender', case when r.data->'profile'->>'gender' in ('male', 'female') then r.data->'profile'->>'gender' end,
      'blocked', p.status = 'blocked', 'admin', p.is_admin,
      -- when they last opened the app, and when their phone last synced anything (never what it synced)
      'last_seen', p.last_seen, 'last_sync', (select max(x.updated_at) from records x where x.user_id = u.id),
      'followup_mailed', u.raw_app_meta_data->>'followup_sent_at',
      'away_mailed', u.raw_app_meta_data->>'away_mail_sent_at',
      'never_logged', not exists (select 1 from records w where w.user_id = u.id and w.kind = 'workout'),
      'first_mailed', u.raw_app_meta_data->>'first_mail_sent_at',
      'mailed', u.raw_app_meta_data->>'users_mail_sent_at',
      'onboard_mailed', u.raw_app_meta_data->>'onboard_mail_sent_at',
      'optout', u.raw_app_meta_data->>'mail_optout',
      'bounced', u.raw_app_meta_data->>'followup_bounced',
      'bounce_reason', u.raw_app_meta_data->>'bounce_reason') order by u.created_at)
    from auth.users u
    join profiles p on p.id = u.id
    left join records r on r.user_id = u.id and r.kind = 'settings' and r.id = 'main' and r.deleted_at is null
    where u.email_confirmed_at is not null and u.email is not null), '[]'::jsonb);
end $$;

-- The same yes/no for the GitHub sender of that email: the ids of accounts with no workout, nothing else.
create or replace function public.users_never_logged()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(p.id), '[]'::jsonb) from profiles p
  where not exists (select 1 from records w where w.user_id = p.id and w.kind = 'workout');
$$;

-- The admin marks (or unmarks) someone who replied «إلغاء» (no more emails) or whose mail came back.
create or replace function public.admin_mark_mail(target_email text, what text, on_ boolean)
returns void language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  k := case what when 'optout' then 'mail_optout' when 'bounced' then 'followup_bounced' end;
  if k is null then raise exception 'bad mark' using errcode = '22023'; end if;
  update auth.users u
     set raw_app_meta_data = case when on_
           then coalesce(u.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object(k, now())
                || case when k = 'followup_bounced' then jsonb_build_object('bounce_reason', 'manual') else '{}'::jsonb end
           else coalesce(u.raw_app_meta_data, '{}'::jsonb) - k - case when k = 'followup_bounced' then 'bounce_reason' else '' end end
   where lower(u.email) = lower(target_email);
end $$;

-- ============================================================
-- «رأيك يهمنا» (Dec 20 2026): one answer per person from the card on the home screen.
-- Only the person can send theirs; only the admin can read them.
-- ============================================================
create table if not exists public.feedback (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  gender     text check (gender is null or gender in ('male', 'female')),
  text       text not null check (char_length(text) between 2 and 2000),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

create or replace function public.feedback_send(txt text, g text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if not public.is_active() then raise exception 'blocked' using errcode = '42501'; end if;
  if txt is null or char_length(btrim(txt)) not between 2 and 2000 then raise exception 'bad text' using errcode = '22023'; end if;
  insert into feedback (user_id, gender, text, created_at)
  values (auth.uid(), case when g in ('male', 'female') then g end, btrim(txt), now())
  on conflict (user_id) do update set gender = excluded.gender, text = excluded.text, created_at = now();
end $$;

create or replace function public.admin_feedback()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('email', lower(u.email), 'name', left(coalesce(r.data->'profile'->>'name', ''), 60),
             'gender', f.gender, 'text', f.text, 'created_at', f.created_at) order by f.created_at desc)
    from feedback f join auth.users u on u.id = f.user_id
    left join records r on r.user_id = f.user_id and r.kind = 'settings' and r.id = 'main' and r.deleted_at is null), '[]'::jsonb);
end $$;

-- The three sends of Friday Dec 18 2026, before this log existed (counts from the GitHub logs).
insert into public.push_log (at, kind, label, sent, failed, gone)
select v.at, 'announce', v.label, v.sent, 0, 0
from (values ('2026-12-18T09:35:15Z'::timestamptz, 'jumuah-kahf-2026-12-18', 4),
             ('2026-12-18T10:57:42Z'::timestamptz, 'jumuah-kahf-2026-12-18', 9),
             ('2026-12-18T11:07:24Z'::timestamptz, 'jumuah-salawat-2026-12-18', 9)) v(at, label, sent)
where not exists (select 1 from public.push_log where at < '2026-12-18T12:00:00Z');

revoke all on function public.push_log_add(jsonb), public.users_never_logged(), public.admin_push_stats(), public.admin_user_insights(),
  public.admin_unconfirmed_users(), public.admin_mark_bounced(text, boolean),
  public.admin_users_mail(), public.admin_mark_mail(text, text, boolean), public.feedback_send(text, text), public.admin_feedback() from public, anon, authenticated;
grant execute on function public.push_log_add(jsonb), public.users_never_logged() to service_role;
grant execute on function public.admin_push_stats(), public.admin_user_insights(), public.admin_unconfirmed_users(),
  public.admin_mark_bounced(text, boolean), public.admin_users_mail(), public.admin_mark_mail(text, text, boolean),
  public.feedback_send(text, text), public.admin_feedback() to authenticated;

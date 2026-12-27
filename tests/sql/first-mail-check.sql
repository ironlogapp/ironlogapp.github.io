-- Check for the never_logged yes/no in supabase/admin-stats.sql on a local Postgres with a stub auth schema
-- (see leaderboard-check.sql), after schema.sql and admin-stats.sql. Fake data only.
\set ON_ERROR_STOP 1
insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data)
select ('00000000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid, 'u' || i || '@x.com', now(),
       case when i = 2 then '{"first_mail_sent_at":"2026-12-27T10:00:00Z"}'::jsonb else '{}'::jsonb end
from generate_series(1, 6) i;
update profiles set is_admin = true where email = 'u1@x.com';
insert into records (user_id, kind, id, data, deleted_at) values
 ('00000000-0000-0000-0000-000000000002', 'program', 'p', '{"id":"p"}', null),                      -- a program is not a workout
 ('00000000-0000-0000-0000-000000000003', 'workout', 'w1', '{"id":"w1","finishedAt":"x"}', null),   -- logged
 ('00000000-0000-0000-0000-000000000004', 'workout', 'w1', '{"id":"w1","finishedAt":null}', null),  -- started, never finished
 ('00000000-0000-0000-0000-000000000005', 'workout', 'w1', null, now());                            -- deleted
-- The admin: a yes/no per person, nothing else about workouts.
set test.uid = '00000000-0000-0000-0000-000000000001';
set role authenticated;
do $$
declare r jsonb; yes text;
begin
  r := public.admin_users_mail();
  select string_agg(x->>'email', ',' order by x->>'email') into yes from jsonb_array_elements(r) x where (x->>'never_logged')::boolean;
  if yes is distinct from 'u1@x.com,u2@x.com,u6@x.com' then raise exception 'never_logged: %', yes; end if;
  if (select count(*) from jsonb_array_elements(r) x where x->>'first_mailed' is not null) <> 1 then raise exception 'first_mailed'; end if;
  if r::text ~ 'finishedAt|w1' then raise exception 'a workout leaked'; end if;
end $$;
-- The id list is not for people, not even the admin…
do $$ begin
  perform public.users_never_logged(); raise exception 'open to authenticated';
exception when insufficient_privilege then null; end $$;
reset role; set role anon;
do $$ begin
  perform public.users_never_logged(); raise exception 'open to anon';
exception when insufficient_privilege then null; end $$;
reset role;
-- …only for the GitHub sender.
set role service_role;
do $$ begin
  if jsonb_array_length(public.users_never_logged()) <> 3 then raise exception 'sender list'; end if;
end $$;
reset role;
-- Someone who is not an admin gets nothing.
set test.uid = '00000000-0000-0000-0000-000000000003';
set role authenticated;
do $$ begin
  perform public.admin_users_mail(); raise exception 'open to users';
exception when insufficient_privilege then null; end $$;
reset role;
select 'first-mail check passed' as result;

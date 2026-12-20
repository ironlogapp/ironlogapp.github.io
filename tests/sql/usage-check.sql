-- Check for supabase/usage.sql on a local Postgres with a stub auth schema (see leaderboard-check.sql). Fake data only.
\set ON_ERROR_STOP 1
-- 12 users; user 1 admin
insert into auth.users (id, email, created_at, raw_app_meta_data)
select ('00000000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid, 'u' || i || '@x.com', now() - (i * 5 || ' days')::interval,
       case when i = 5 then '{"mail_optout":"2026-12-19"}'::jsonb end
from generate_series(1, 12) i;
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-0000-0000-000000000099', 'typo@gamil.com', null);
update profiles set is_admin = true where email = 'u1@x.com';
update profiles set last_seen = now() - ((substr(email, 2, length(email) - 7))::int * 3 || ' days')::interval;
-- settings with onboarding answers (users 1..10), 11-12 never finished
insert into records (user_id, kind, id, data)
select u.id, 'settings', 'main', jsonb_build_object('id', 'main',
  'activeProgramId', case when i % 3 = 0 then 'p_plan' when i % 3 = 1 then 'p_st' else null end,
  'bodyLog', case when i <= 4 then jsonb_build_array(jsonb_build_object('d', '2026-12-01', 'w', 80), jsonb_build_object('d', '2026-12-10', 'w', 79)) else '[]'::jsonb end,
  'proTools', i = 2, 'shareName', case when i = 3 then 'Ahmed' else '' end,
  'profile', jsonb_build_object('name', 'User ' || i, 'gender', case when i % 4 = 0 then 'female' else 'male' end,
     'age', 15 + i * 3, 'level', (array['beginner','intermediate','pro'])[1 + i % 3], 'goal', case when i % 2 = 0 then 'cut' else 'bulk' end))
from (select id, (substr(email, 2, length(email) - 7))::int i from auth.users where email like 'u%') u where i <= 10;
insert into records (user_id, kind, id, data)
select u.id, 'program', p.pid, p.d from (select id, (substr(email, 2, length(email) - 7))::int i from auth.users where email like 'u%') u,
 (values ('p_plan', '{"id":"p_plan","suggested":true,"days":[]}'::jsonb), ('p_st', '{"id":"p_st","fromStarter":"ul4","days":[]}'::jsonb), ('p_f', '{"id":"p_f","author":"Omar","days":[]}'::jsonb)) p(pid, d)
where u.i <= 10;
-- workouts: user i trains (12 - i) times over the last ~60 days
insert into records (user_id, kind, id, data)
select u.id, 'workout', 'w_' || u.i || '_' || k, jsonb_build_object('id', 'w_' || u.i || '_' || k,
  'startedAt', (now() - (k * 3 || ' days')::interval - interval '1 hour')::text, 'finishedAt', (now() - (k * 3 || ' days')::interval)::text,
  'programId', (array['p_plan', 'p_st', null, 'p_f', 'p_gone'])[1 + k % 5],
  'items', jsonb_build_array(
     jsonb_build_object('ex', 'bench', 'logs', jsonb_build_array(jsonb_build_object('type','warmup','w',20,'r',10), jsonb_build_object('w',80,'r',8,'pr','weight'), jsonb_build_object('w',80,'r',8), jsonb_build_object('w',80,'r',8,'done',false))),
     jsonb_build_object('ex', case when k % 2 = 0 then 'squat' else 'c_mine' end, 'logs', jsonb_build_array(jsonb_build_object('w',100,'r',5))),
     '"junk"'::jsonb))
from (select id, (substr(email, 2, length(email) - 7))::int i from auth.users where email like 'u%') u, generate_series(0, 20) k
where k < 12 - u.i;
-- junk workouts
insert into records (user_id, kind, id, data) values
 ('00000000-0000-0000-0000-000000000001', 'workout', 'bad1', '{"id":"bad1","startedAt":"garbage","finishedAt":"x"}'),
 ('00000000-0000-0000-0000-000000000001', 'workout', 'bad2', '{"id":"bad2","startedAt":"2026-12-19T10:00:00Z","finishedAt":null,"items":"no"}'),
 ('00000000-0000-0000-0000-000000000001', 'workout', 'bad3', '"scalar"');
insert into records (user_id, kind, id, data) values ('00000000-0000-0000-0000-000000000002', 'exercise', 'c_mine', '{"id":"c_mine"}'), ('00000000-0000-0000-0000-000000000003', 'note', 'bench', '{"id":"bench","text":"x"}');
insert into leaderboard_members values ('00000000-0000-0000-0000-000000000001', 'Ahmed');
set test.uid = '00000000-0000-0000-0000-000000000001';
select (admin_usage('30') - 'rows' - 'trend' - 'top' - 'ex' - 'dow' - 'hours')::text;
select jsonb_array_length(admin_usage('30')->'trend') d30, jsonb_array_length(admin_usage('all')->'trend') wall, (admin_usage('7')->'trend')::text t7;
select admin_usage('all','female')->'people' f, admin_usage('all','male','pro')->'people' mp, admin_usage('all','all','all','u18')->'people' u18, admin_usage('all','all','all','45')->'people' a45;
select (admin_usage('all')->'rows'->0)::text, (admin_usage('all')->'rows'->4)::text, jsonb_array_length(admin_usage('all')->'rows');
set test.uid = '00000000-0000-0000-0000-000000000002';
\echo not-admin
do $$ begin perform admin_usage(); raise exception 'should fail'; exception when sqlstate '42501' then raise notice 'ok blocked'; end $$;
set test.uid = '00000000-0000-0000-0000-000000000001';
\echo bad filter
do $$ begin perform admin_usage('5'); raise exception 'should fail'; exception when sqlstate '22023' then raise notice 'ok bad'; end $$;

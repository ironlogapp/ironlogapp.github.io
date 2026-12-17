\set ON_ERROR_STOP 1
insert into auth.users (id,email) values ('00000000-0000-0000-0000-000000000001','a@x.com'),('00000000-0000-0000-0000-000000000002','b@x.com'),('00000000-0000-0000-0000-000000000003','c@x.com');
-- user 1 pushes 2 workouts this month (same day) with a PR, user 2 one workout, user 3 not a member
set test.uid = '00000000-0000-0000-0000-000000000001';
select count(*) from push_records(jsonb_build_array(
 jsonb_build_object('kind','workout','id','w1','data', jsonb_build_object('id','w1','startedAt', now()::text,'finishedAt', now()::text,'items', jsonb_build_array(jsonb_build_object('ex','x','logs', jsonb_build_array(jsonb_build_object('type','warmup','w',20,'r',10),jsonb_build_object('type','normal','w',80,'r',8,'pr','weight'),jsonb_build_object('type','normal','w',80,'r',8)))))),
 jsonb_build_object('kind','workout','id','w2','data', jsonb_build_object('id','w2','startedAt', now()::text,'finishedAt', now()::text,'items','"bad"'::jsonb)),
 jsonb_build_object('kind','workout','id','w3','data', jsonb_build_object('id','w3','startedAt','garbage','finishedAt', now()::text))
));
select lb_join('  Ahmed   G  ');
set test.uid = '00000000-0000-0000-0000-000000000002';
select count(*) from push_records(jsonb_build_array(jsonb_build_object('kind','workout','id','w9','data', jsonb_build_object('id','w9','startedAt',(now()-interval '1 day')::text,'finishedAt', now()::text,'items', jsonb_build_array(jsonb_build_object('ex','x','logs', jsonb_build_array(jsonb_build_object('type','normal','w',80,'r',8),jsonb_build_object('type','normal','w',80,'r',8,'done',false))))))));
select lb_join('Sara');
select * from lb_me();
\echo days-month
select * from lb_top('days','month');
\echo prs-all
select * from lb_top('prs','all');
\echo sets-all
select * from lb_top('sets','all');
set test.uid = '00000000-0000-0000-0000-000000000003';
\echo c-not-member
select * from lb_me();
select * from lb_top('sets','all');
\echo bad-name
do $$ begin perform lb_join('www.spam.com'); raise notice 'NOT REJECTED'; exception when others then raise notice 'rejected: %', sqlerrm; end $$;
do $$ begin perform lb_join('x'); raise notice 'NOT REJECTED'; exception when others then raise notice 'rejected: %', sqlerrm; end $$;
do $$ begin perform lb_top('emails','all'); raise notice 'NOT REJECTED'; exception when others then raise notice 'rejected: %', sqlerrm; end $$;
set test.uid = '00000000-0000-0000-0000-000000000002';
select lb_leave();
\echo after-leave
select * from lb_top('sets','all');
-- blocked user hidden
update profiles set status='blocked' where id='00000000-0000-0000-0000-000000000001';
set test.uid = '00000000-0000-0000-0000-000000000003';
\echo after-block
select * from lb_top('sets','all');
\echo anon-direct-table
set role anon; do $$ begin perform * from public.leaderboard_members; raise notice 'READABLE'; exception when others then raise notice 'denied: %', sqlerrm; end $$; reset role;
set role authenticated; do $$ begin perform * from public.leaderboard_members; raise notice 'READABLE'; exception when others then raise notice 'denied: %', sqlerrm; end $$; reset role;
set role anon; do $$ begin perform public.lb_top('days','all'); raise notice 'ANON CAN CALL'; exception when others then raise notice 'denied: %', sqlerrm; end $$; reset role;

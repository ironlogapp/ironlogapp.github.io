\set ON_ERROR_STOP 1
-- Men-only photos on the leaderboard (Dec 23). Expect: only "Man" has a photo; lb_photo denied to users; removed photo = none.
insert into auth.users (id,email) values ('00000000-0000-0000-0000-00000000000a','m@x.com'),('00000000-0000-0000-0000-00000000000b','f@x.com'),('00000000-0000-0000-0000-00000000000c','n@x.com'),('00000000-0000-0000-0000-00000000000d','bad@x.com');
set test.uid = '00000000-0000-0000-0000-00000000000a';
select count(*) from push_records(jsonb_build_array(jsonb_build_object('kind','settings','id','main','data', jsonb_build_object('avatar','data:image/jpeg;base64,AAAA','avatarSm','data:image/jpeg;base64,MMMM','profile', jsonb_build_object('gender','male','name','Man')))));
select lb_join('Man');
set test.uid = '00000000-0000-0000-0000-00000000000b';
select count(*) from push_records(jsonb_build_array(jsonb_build_object('kind','settings','id','main','data', jsonb_build_object('avatar','data:image/jpeg;base64,AAAA','avatarSm','data:image/jpeg;base64,FFFF','profile', jsonb_build_object('gender','female','name','Woman')))));
select lb_join('Woman');
set test.uid = '00000000-0000-0000-0000-00000000000c';
select count(*) from push_records(jsonb_build_array(jsonb_build_object('kind','settings','id','main','data', jsonb_build_object('avatar','data:image/jpeg;base64,AAAA','avatarSm','data:image/jpeg;base64,NNNN'))));
select lb_join('NoGender');
set test.uid = '00000000-0000-0000-0000-00000000000d';
select count(*) from push_records(jsonb_build_array(jsonb_build_object('kind','settings','id','main','data', jsonb_build_object('avatar','x','avatarSm','javascript:alert(1)','profile', jsonb_build_object('gender','male')))));
select lb_join('BadPhoto');
\echo photos-as-woman
set test.uid = '00000000-0000-0000-0000-00000000000b';
select display_name, photo, is_me from lb_top('days','all') order by display_name;
\echo lb_photo-direct
set role authenticated; do $$ begin perform public.lb_photo('00000000-0000-0000-0000-00000000000a'); raise notice 'CALLABLE'; exception when others then raise notice 'denied: %', sqlerrm; end $$; reset role;
\echo man-removes-photo
set test.uid = '00000000-0000-0000-0000-00000000000a';
select count(*) from push_records(jsonb_build_array(jsonb_build_object('kind','settings','id','main','data', jsonb_build_object('avatar',null,'avatarSm',null,'profile', jsonb_build_object('gender','male','name','Man')))));
select display_name, photo from lb_top('days','all') where display_name='Man';

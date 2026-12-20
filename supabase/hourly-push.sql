-- Iron Log: start the notification sender (GitHub "Send notifications") every hour, on time,
-- and let «جرّب إشعار» in the app send a real test notification.
-- GitHub's own hourly schedule only fires every 4 to 7 hours, so most reminders were missed.
-- Before running: add the GitHub token in Supabase Vault with the name ironlog_github_token
-- (fine-grained token, repository ironlogapp.github.io only, permission Actions: Read and write).
-- This file has no secret in it. Run it once; running it again just updates the job.

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'ironlog_github_token') then
    raise exception 'Add the secret ironlog_github_token in Vault first';
  end if;
end $$;

select cron.schedule(
  'ironlog-hourly-push',
  '5 * * * *',
  $job$
  select net.http_post(
    url := 'https://api.github.com/repos/ironlogapp/ironlogapp.github.io/actions/workflows/push.yml/dispatches',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'ironlog_github_token'),
      'Accept', 'application/vnd.github+json',
      'X-GitHub-Api-Version', '2022-11-28',
      'User-Agent', 'ironlog-cron',
      'Content-Type', 'application/json'
    ),
    body := '{"ref":"main","inputs":{"mode":"scheduled"}}'::jsonb
  );
  $job$
);

-- «جرّب إشعار» in the app: the phone asks for a real test notification. It goes the same way as the
-- reminders (this starts the sender right away), only to the phones of the person who asked,
-- at most 3 times an hour.
create table if not exists public.push_test_requests (
  id      bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  at      timestamptz not null default now(),
  done    boolean not null default false
);
create index if not exists push_test_requests_user on public.push_test_requests (user_id, at);
alter table public.push_test_requests enable row level security;
-- No policies on purpose: reached only through the two functions below.

create or replace function public.push_test_request()
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); tok text;
begin
  if uid is null then return 'signed-out'; end if;
  if not exists (select 1 from push_subscriptions where user_id = uid) then return 'no-phone'; end if;
  if (select count(*) from push_test_requests where user_id = uid and at > now() - interval '1 hour') >= 3 then return 'too-many'; end if;
  select decrypted_secret into tok from vault.decrypted_secrets where name = 'ironlog_github_token';
  if tok is null then return 'not-ready'; end if;
  insert into push_test_requests (user_id) values (uid);
  perform net.http_post(
    url := 'https://api.github.com/repos/ironlogapp/ironlogapp.github.io/actions/workflows/push.yml/dispatches',
    headers := jsonb_build_object('Authorization', 'Bearer ' || tok, 'Accept', 'application/vnd.github+json',
      'X-GitHub-Api-Version', '2022-11-28', 'User-Agent', 'ironlog-test', 'Content-Type', 'application/json'),
    body := '{"ref":"main","inputs":{"mode":"scheduled"}}'::jsonb
  );
  return 'ok';
end $$;

-- The sender takes the waiting requests (last 15 minutes) and gets those people's phones.
create or replace function public.push_test_targets()
returns table (endpoint text, p256dh text, auth text, prefs jsonb)
language sql security definer set search_path = public as $$
  with r as (update push_test_requests set done = true where not done and at > now() - interval '15 minutes' returning user_id)
  select s.endpoint, s.p256dh, s.auth, s.prefs from push_subscriptions s where s.user_id in (select user_id from r);
$$;

revoke all on function public.push_test_request(), public.push_test_targets() from public, anon, authenticated;
grant execute on function public.push_test_request() to authenticated;
grant execute on function public.push_test_targets() to service_role;

-- To check: select status_code, created from net._http_response order by created desc limit 5;
-- (204 = GitHub accepted it.) To stop it: select cron.unschedule('ironlog-hourly-push');

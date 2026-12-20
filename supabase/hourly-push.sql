-- Iron Log: start the notification sender (GitHub "Send notifications") every hour, on time.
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

-- To check: select status_code, created from net._http_response order by created desc limit 5;
-- (204 = GitHub accepted it.) To stop it: select cron.unschedule('ironlog-hourly-push');

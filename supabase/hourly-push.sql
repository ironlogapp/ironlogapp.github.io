-- Iron Log: start the notification sender (GitHub "Send notifications") every hour, on time.
-- GitHub's own hourly schedule only fires every 4 to 7 hours, so most reminders were missed.
-- Before running: replace PASTE_YOUR_GITHUB_TOKEN_HERE below with the token you made on GitHub
-- (fine-grained, repository ironlogapp.github.io only, permission Actions: Read and write).
-- The token is kept encrypted in Supabase Vault. Run this once. Running it again updates it.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 1) Keep the token in the Vault (encrypted). Replace the text between the quotes.
do $$
declare tok text := 'PASTE_YOUR_GITHUB_TOKEN_HERE';
begin
  if tok like 'PASTE_%' then raise exception 'Put your GitHub token in place of PASTE_YOUR_GITHUB_TOKEN_HERE first'; end if;
  if exists (select 1 from vault.secrets where name = 'ironlog_github_token') then
    perform vault.update_secret((select id from vault.secrets where name = 'ironlog_github_token'), tok);
  else
    perform vault.create_secret(tok, 'ironlog_github_token', 'Starts the Iron Log notification sender on GitHub');
  end if;
end $$;

-- 2) Every hour at minute 5: ask GitHub to run "Send notifications".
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

-- To check later: select status_code, created from net._http_response order by created desc limit 5;
-- (204 = GitHub accepted it.) To stop it: select cron.unschedule('ironlog-hourly-push');

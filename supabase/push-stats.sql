-- Iron Log — notification numbers for the admin panel. Run this ONCE in Supabase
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
create index if not exists push_log_at on public.push_log (at desc);
alter table public.push_log enable row level security;
-- No policies on purpose: reached only through the functions below.
revoke all on public.push_log from anon, authenticated;

-- The GitHub sender adds the counts of one send (at most 10 rows a call). Keeps 90 days.
create or replace function public.push_log_add(items jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 10 then raise exception 'bad items'; end if;
  insert into push_log (kind, label, sent, failed, gone)
  select x->>'kind', nullif(x->>'label', ''),
         greatest(0, coalesce((x->>'sent')::int, 0)), greatest(0, coalesce((x->>'failed')::int, 0)), greatest(0, coalesce((x->>'gone')::int, 0))
  from jsonb_array_elements(items) x;
  delete from push_log where at < now() - interval '90 days';
end $$;

-- What the admin panel shows. Admins only.
create or replace function public.admin_push_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'total',       (select count(*) from profiles),
    'active_week', (select count(*) from profiles where last_seen > now() - interval '7 days'),
    'push_users',  (select count(distinct s.user_id) from push_subscriptions s join profiles p on p.id = s.user_id and p.status = 'active'),
    'ios',         (select count(*) from push_subscriptions where endpoint like 'https://web.push.apple.com/%'),
    'android',     (select count(*) from push_subscriptions where endpoint like 'https://fcm.googleapis.com/%'),
    'other',       (select count(*) from push_subscriptions where endpoint not like 'https://web.push.apple.com/%' and endpoint not like 'https://fcm.googleapis.com/%'),
    'log',         coalesce((select jsonb_agg(jsonb_build_object('at', l.at, 'kind', l.kind, 'label', l.label, 'sent', l.sent, 'failed', l.failed, 'gone', l.gone) order by l.at desc)
                             from (select * from push_log order by at desc limit 20) l), '[]'::jsonb)
  );
end $$;

-- The three sends of Friday Dec 18 2026, before this log existed (counts from the GitHub logs).
insert into public.push_log (at, kind, label, sent, failed, gone)
select v.at, 'announce', v.label, v.sent, 0, 0
from (values ('2026-12-18T09:35:15Z'::timestamptz, 'jumuah-kahf-2026-12-18', 4),
             ('2026-12-18T10:57:42Z'::timestamptz, 'jumuah-kahf-2026-12-18', 9),
             ('2026-12-18T11:07:24Z'::timestamptz, 'jumuah-salawat-2026-12-18', 9)) v(at, label, sent)
where not exists (select 1 from public.push_log where at < '2026-12-18T12:00:00Z');

revoke all on function public.push_log_add(jsonb), public.admin_push_stats() from public, anon, authenticated;
grant execute on function public.push_log_add(jsonb) to service_role;
grant execute on function public.admin_push_stats() to authenticated;

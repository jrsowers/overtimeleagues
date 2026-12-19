-- pg_cron pings the app every minute; the app decides whether anything is due
-- (src/lib/sync/cadence.ts). URL and token live in Vault, never in this public repo.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create function public.trigger_sync() returns void
language plpgsql security definer set search_path = '' as $$
declare endpoint text; secret text;
begin
  select decrypted_secret into endpoint from vault.decrypted_secrets where name = 'sync_endpoint_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'cron_secret';
  if endpoint is null or secret is null then return; end if;
  perform net.http_get(url := endpoint,
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret), timeout_milliseconds := 55000);
end $$;
revoke all on function public.trigger_sync() from public, anon, authenticated;

select cron.schedule('overtime-sync', '* * * * *', 'select public.trigger_sync()');
-- pg_cron keeps a row per run; a minute cadence would grow without bound.
select cron.schedule('cron-history-cleanup', '17 9 * * *', $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);

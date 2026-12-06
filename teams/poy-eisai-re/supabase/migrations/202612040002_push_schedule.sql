create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists supabase_vault;

create schema if not exists internal;
revoke all on schema internal from public, anon, authenticated;

create function internal.wake_push_worker() returns void language plpgsql security definer set search_path = ''
as $$
declare endpoint text;
declare secret text;
begin
  select decrypted_secret into endpoint from vault.decrypted_secrets where name = 'push_worker_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_worker_secret';
  if endpoint is null or secret is null then return; end if;
  perform net.http_post(
    url := endpoint,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type','application/json','x-worker-secret',secret),
    timeout_milliseconds := 20000
  );
end $$;

create function internal.wake_on_first_arrival() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform internal.wake_push_worker();
  return new;
exception when others then
  raise warning 'Push worker wake failed. Cron can retry.';
  return new;
end $$;

create trigger wake_on_first_arrival after insert on public.reminder_events
for each row when (new.sequence = 0) execute function internal.wake_on_first_arrival();

select cron.schedule('pou-eisai-reminders','15 seconds','select internal.wake_push_worker()');

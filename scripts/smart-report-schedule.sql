-- OPTIONAL. NOT a migration. Requires separately approved Tvx rollout.
-- Preconfigure Supabase Vault key tovarix_dispatch_secret with the same value
-- as the Edge Function's TELEGRAM_DISPATCH_SECRET. Never paste a token here.
-- pg_cron stores the command text. It must contain no literal credential.
do $setup$
begin
 if current_setting('tovarix.scheduler_approved',true) is distinct from 'zocckgjhgzaxzqoggjfe' then
  raise exception 'Explicit Tvx scheduler approval required';
 end if;
 if not (select reports from commerce_private.smart_flags) then
  raise exception 'Reports disabled';
 end if;
 if not exists(select from vault.decrypted_secrets where name='tovarix_dispatch_secret' and length(decrypted_secret)>=32) then
  raise exception 'Dispatch secret not configured';
 end if;
 perform cron.schedule('tovarix-smart-dispatch','* * * * *',$job$
  select net.http_post(
    url:='https://zocckgjhgzaxzqoggjfe.supabase.co/functions/v1/tovarix-telegram/dispatch',
    headers:=jsonb_build_object('Content-Type','application/json','X-Tovarix-Dispatch-Secret',decrypted_secret),
    body:='{}'::jsonb,timeout_milliseconds:=30000)
  from vault.decrypted_secrets
  where name='tovarix_dispatch_secret' and length(decrypted_secret)>=32
    and exists(select from commerce_private.smart_flags where reports)
    and exists(select from commerce_private.telegram_accounts where enabled)
  limit 1
 $job$);
end $setup$;

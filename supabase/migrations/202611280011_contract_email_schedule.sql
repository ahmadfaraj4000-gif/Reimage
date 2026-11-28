-- The bearer credential is provisioned separately in Vault and Edge Function secrets.
select cron.schedule('reimage-contract-emails', '* * * * *', $job$
  select net.http_post(
    url := 'https://uybcjtigyujoyrunecto.supabase.co/functions/v1/dispatch-contract-email',
    headers := jsonb_build_object('Authorization', 'Bearer ' || credential.decrypted_secret),
    body := '{}'::jsonb
  )
  from vault.decrypted_secrets credential
  where credential.name = 'contract_email_worker'
    and exists (
      select 1 from public.contract_email_queue
      where (status = 'pending' and available_at <= now())
         or (status = 'sending' and claimed_at < now() - interval '5 minutes')
    );
$job$);

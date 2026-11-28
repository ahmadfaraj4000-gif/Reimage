begin;

create table public.start_request_push_queue (
  request_id bigint primary key,
  message text,
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  sent_at timestamptz,
  provider_receipt text
);
alter table public.start_request_push_queue enable row level security;
revoke all on public.start_request_push_queue from public, anon, authenticated;
grant select, update on public.start_request_push_queue to service_role;
create index start_request_push_pending on public.start_request_push_queue(available_at) where sent_at is null;

create function public.queue_start_request_push() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.start_request_push_queue(request_id, message)
  values (new.id, left(concat_ws(E'\n',
    'Service: ' || left(new.service_choice, 100),
    'Name: ' || left(concat_ws(' ', new.first_name, new.last_name), 100),
    'Email: ' || left(new.email, 254),
    'Business: ' || left(nullif(new.business_name,''), 120),
    'Phone: ' || left(nullif(new.phone,''), 50),
    'Requested appointment: ' || new.consultation_date::text || ' ' || coalesce(new.consultation_time,''),
    left(nullif(new.message,''), 250)), 1000))
  on conflict do nothing;
  return new;
end $$;
revoke all on function public.queue_start_request_push() from public, anon, authenticated;
create trigger start_requests_queue_push after insert on public.start_requests
for each row execute function public.queue_start_request_push();

create function public.claim_start_request_push() returns table(job text, body text, attempt integer)
language sql set search_path='' as $$
  with candidate as (
    select request_id from public.start_request_push_queue
    where sent_at is null and available_at <= now()
    order by available_at, request_id limit 1 for update skip locked
  )
  update public.start_request_push_queue q
  set attempts = q.attempts + 1, available_at = now() + interval '2 minutes'
  from candidate c where q.request_id = c.request_id
  returning q.request_id::text, q.message, q.attempts
$$;
revoke all on function public.claim_start_request_push() from public, anon, authenticated;
grant execute on function public.claim_start_request_push() to service_role;

select cron.schedule('start-request-pushover','* * * * *',$job$
  select net.http_post(url:='https://uybcjtigyujoyrunecto.supabase.co/functions/v1/start-request-push',
    headers:=jsonb_build_object('Authorization','Bearer '||s.decrypted_secret), body:='{}'::jsonb)
  from vault.decrypted_secrets s where s.name='storefront_email_worker'
    and exists(select from public.start_request_push_queue where sent_at is null and available_at <= now())
$job$);
commit;

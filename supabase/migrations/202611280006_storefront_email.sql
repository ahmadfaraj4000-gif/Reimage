begin;
create extension if not exists pg_cron;
create table public.store_email_queue (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.store_orders on delete cascade,
  event text not null check(event in ('purchase','approval','completion')),
  created_at timestamptz not null default clock_timestamp(),
  available_at timestamptz not null default now(),
  attempts int not null default 0,
  sent_at timestamptz,
  provider_result text,
  unique(order_id,event)
);
create index store_email_pending on public.store_email_queue(available_at) where sent_at is null;
alter table public.store_email_queue enable row level security;
revoke all on public.store_email_queue from public,anon,authenticated;
grant all on public.store_email_queue to service_role;

create function public.store_queue_email() returns trigger language plpgsql security definer set search_path='' as $$
declare milestone text;
begin
  if tg_op='INSERT' then milestone:='purchase';
  elsif new.stages[cardinality(new.stages)]='Delivered' or new.stage<=old.stage then return new;
  elsif new.stage=2 then milestone:='approval';
  elsif new.stage=cardinality(new.stages) then milestone:='completion';
  else return new;
  end if;
  insert into public.store_email_queue(order_id,event) values(new.id,milestone) on conflict do nothing;
  return new;
end $$;
revoke all on function public.store_queue_email() from public,anon,authenticated;
create trigger store_queue_email after insert or update of stage on public.store_orders
for each row execute function public.store_queue_email();

create function public.store_claim_email() returns table(job uuid,attempt int,event text,order_id uuid,email text,title text,offer text,amount_paid int)
language sql set search_path='' as $$
  with candidate as (
    select q.id from public.store_email_queue q
    where q.sent_at is null and q.available_at<=now() and not exists(
      select from public.store_email_queue p where p.order_id=q.order_id and p.sent_at is null and p.created_at<q.created_at)
    order by q.created_at limit 1 for update skip locked
  ), claim as (
    update public.store_email_queue q set available_at=now()+interval '2 minutes',attempts=q.attempts+1
    from candidate where q.id=candidate.id returning q.*
  )
  select c.id,c.attempts,c.event,o.id,o.email,o.title,o.offer,o.amount_paid
  from claim c join public.store_orders o on o.id=c.order_id
$$;
revoke all on function public.store_claim_email() from public,anon,authenticated;
grant execute on function public.store_claim_email() to service_role;

select cron.schedule('storefront-customer-emails','* * * * *',$cron$
  select net.http_post(url:='https://uybcjtigyujoyrunecto.supabase.co/functions/v1/storefront-email',
    headers:=jsonb_build_object('Authorization','Bearer '||s.decrypted_secret),body:='{}'::jsonb)
  from vault.decrypted_secrets s where s.name='storefront_email_worker'
    and exists(select from public.store_email_queue where sent_at is null and available_at<=now())
$cron$);
commit;

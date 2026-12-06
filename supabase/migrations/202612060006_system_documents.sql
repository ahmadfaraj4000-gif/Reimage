begin;
create table public.system_documents(
 id uuid primary key default gen_random_uuid(), order_id uuid references public.store_orders(id), kind text not null check(kind in ('agreement','invoice')),
 reference text unique, title text not null, html text not null, created_at timestamptz not null default now(),
 sent_at timestamptz, retry_at timestamptz not null default now()
);
alter table public.system_documents enable row level security;
revoke all on public.system_documents from public,anon,authenticated;
grant select(id,order_id,kind,title,html,created_at) on public.system_documents to authenticated;
grant all on public.system_documents to service_role;
create policy system_document_reader on public.system_documents for select to authenticated using (
 exists(select 1 from public.store_orders o where o.id=order_id and (public.is_admin() or o.customer_id=auth.uid()))
);
create index system_documents_order on public.system_documents(order_id);
create index system_documents_pending on public.system_documents(retry_at) where kind='invoice' and sent_at is null;
select cron.schedule('system-invoice-emails','* * * * *',$cron$
 select net.http_post(url:='https://uybcjtigyujoyrunecto.supabase.co/functions/v1/storefront-email?invoices=1',
 headers:=jsonb_build_object('Authorization','Bearer '||s.decrypted_secret),body:='{}'::jsonb)
 from vault.decrypted_secrets s where s.name='storefront_email_worker' and exists(select from public.system_documents where kind='invoice' and sent_at is null and retry_at<=now())
$cron$);
commit;

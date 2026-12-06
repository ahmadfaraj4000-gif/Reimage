begin;
alter table public.store_orders add column checkout_authorization jsonb;
create table public.terminal_checkout_contacts (
 id uuid primary key default gen_random_uuid(), recorded_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(), buyer_name text not null check(length(trim(buyer_name)) between 1 and 160),
 email text not null check(email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 phone text not null check(length(regexp_replace(phone,'[^0-9]','','g')) between 7 and 15),
 amount_cents integer not null check(amount_cents>=50), method text not null check(method in ('cash','reader')),
 authorization_version text not null check(authorization_version='customer-approved-total-v1'),order_ref text unique
);
alter table public.terminal_checkout_contacts enable row level security;
revoke all on public.terminal_checkout_contacts from public,anon,authenticated;
grant insert(id,buyer_name,email,phone,amount_cents,method,authorization_version,order_ref),select,update(order_ref) on public.terminal_checkout_contacts to authenticated;
create policy terminal_contact_admin on public.terminal_checkout_contacts to authenticated using(public.is_admin()) with check(public.is_admin() and recorded_by=auth.uid());
grant all on public.terminal_checkout_contacts to service_role;
commit;

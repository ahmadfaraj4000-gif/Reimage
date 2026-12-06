begin;
create table public.system_discount_codes (
  code text primary key default ('RE-' || upper(left(replace(gen_random_uuid()::text,'-',''),16))),
  offer text not null check (offer in ('foundation','business-hub','operations')),
  setup_cents integer not null check (setup_cents >= 167 and setup_cents < case offer
    when 'foundation' then 99900 when 'business-hub' then 189900 when 'operations' then 269900 end),
  expires_on date not null,
  created_at timestamptz not null default now()
);
alter table public.system_discount_codes enable row level security;
revoke all on public.system_discount_codes from public,anon,authenticated;
grant select,insert(offer,setup_cents,expires_on) on public.system_discount_codes to authenticated;
grant select on public.system_discount_codes to service_role;
create policy admin_reads_codes on public.system_discount_codes for select to authenticated using(public.is_admin());
create policy admin_creates_codes on public.system_discount_codes for insert to authenticated
  with check(public.is_admin() and expires_on >= (now() at time zone 'America/New_York')::date);
commit;

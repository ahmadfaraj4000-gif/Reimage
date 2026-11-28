begin;
create or replace function public.store_allow_link(buyer text) returns boolean language sql security definer set search_path='' as $$
 with allowed as (
 insert into public.store_link_requests as r(email,last_sent)
 select buyer,now() where exists(select from auth.users where lower(email)=buyer)
 or exists(select from public.store_orders where email=buyer)
 or exists(select from public.start_requests where lower(email)=buyer)
 or exists(select from public.contract_customers where lower(email)=buyer)
 on conflict(email) do update set last_sent=now() where r.last_sent<now()-interval '2 minutes'
 returning 1)
 select exists(select from allowed)
$$;
create or replace function public.store_guard_feature_slot() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.placement_type='sponsored' and new.status in ('active','scheduled') then
  perform pg_advisory_xact_lock(hashtextextended(new.category_id::text,0));
  if exists(select from public.store_feature_reservations where category_id=new.category_id and expires_at>now())
  and not exists(select from public.store_orders where category_id=new.category_id and subscription_id=new.invoice_reference)
  then raise exception 'This category is reserved by a Discover subscription'; end if;
 end if;
 return new;
end $$;
commit;

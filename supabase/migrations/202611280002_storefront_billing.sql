begin;
create table public.store_subscriptions (
 id text primary key, stripe_time bigint not null, status text not null, until_time timestamptz not null
);
create table public.store_link_requests (email text primary key, last_sent timestamptz not null);
alter table public.store_subscriptions enable row level security;
alter table public.store_link_requests enable row level security;
revoke all on public.store_subscriptions, public.store_link_requests from public,anon,authenticated;

create function public.store_allow_link(buyer text) returns boolean language sql security definer set search_path='' as $$
 with allowed as (
 insert into public.store_link_requests as r values(lower(buyer),now())
 on conflict(email) do update set last_sent=now() where r.last_sent<now()-interval '2 minutes'
 returning 1)
 select exists(select from allowed) and (exists(select from auth.users where lower(email)=buyer)
 or exists(select from public.store_orders where email=buyer)
 or exists(select from public.start_requests where lower(email)=buyer)
 or exists(select from public.contract_customers where lower(email)=buyer))
$$;
create function public.store_available_categories() returns table(id uuid,name text) language sql security definer set search_path='' as $$
 select c.id,c.name from public.marketplace_categories c where c.is_active
 and not exists(select from public.store_feature_reservations r where r.category_id=c.id and r.expires_at>now())
 and not exists(select from public.marketplace_feature_slots f where f.category_id=c.id and f.status in ('scheduled','active') and f.ends_at>now())
 order by c.name
$$;
create function public.store_sync_subscription(sub_id text,event_time bigint,status_value text,until_time timestamptz,reservation uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 insert into public.store_subscriptions as s values(sub_id,event_time,status_value,until_time)
 on conflict(id) do update set stripe_time=excluded.stripe_time,status=excluded.status,until_time=excluded.until_time
 where s.stripe_time<=excluded.stripe_time and s.status<>'canceled';
 if not found then return; end if;
 update public.store_orders set subscription_status=status_value where subscription_id=sub_id;
 if status_value in ('canceled','incomplete_expired') then
   delete from public.store_feature_reservations where token=reservation;
 end if;
 update public.marketplace_feature_slots set
   ends_at=greatest(starts_at+interval '1 second',store_sync_subscription.until_time),
   status=case when status_value='active' then 'active' else 'expired' end
 where invoice_reference=sub_id;
end $$;
create function public.store_initial_subscription() returns trigger language plpgsql security definer set search_path='' as $$
begin
 select status into new.subscription_status from public.store_subscriptions where id=new.subscription_id;
 return new;
end $$;
create trigger store_initial_subscription before insert on public.store_orders for each row execute function public.store_initial_subscription();

create function public.store_publish_feature(order_key uuid,business uuid) returns void language plpgsql security definer set search_path='' as $$
declare o public.store_orders; sub public.store_subscriptions; slug text;
begin
 if public.is_admin() is not true then raise insufficient_privilege; end if;
 select * into strict o from public.store_orders where id=order_key for update;
 select * into strict sub from public.store_subscriptions where id=o.subscription_id;
 if o.offer<>'discover' or o.stage<2 or sub.status<>'active' or sub.until_time<=now() then raise exception 'An approved, paid Discover order is required'; end if;
 select b.slug into strict slug from public.marketplace_businesses b join public.marketplace_business_categories bc on b.id=bc.business_id
 where b.id=business and b.status='published' and bc.category_id=o.category_id;
 if not exists(select from public.marketplace_feature_slots where invoice_reference=sub.id) then
   insert into public.marketplace_feature_slots(category_id,business_id,placement_type,public_label,status,starts_at,ends_at,invoice_reference,created_by)
   values(o.category_id,business,'sponsored','Sponsored','active',now(),sub.until_time,sub.id,auth.uid());
 end if;
 update public.store_orders set stage=4,note='View your listing at https://reimagebs.com/marketplace/businesses/'||slug||'/',updated_at=now() where id=order_key;
end $$;
create function public.store_guard_feature_slot() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status in ('active','scheduled') then
  perform pg_advisory_xact_lock(hashtextextended(new.category_id::text,0));
  if exists(select from public.store_feature_reservations where category_id=new.category_id and expires_at>now())
  and not exists(select from public.store_orders where category_id=new.category_id and subscription_id=new.invoice_reference)
  then raise exception 'This category is reserved by a Discover subscription'; end if;
 end if;
 return new;
end $$;
create trigger store_guard_feature_slot before insert or update on public.marketplace_feature_slots for each row execute function public.store_guard_feature_slot();
revoke all on function public.store_publish_feature(uuid,uuid),public.store_sync_subscription(text,bigint,text,timestamptz,uuid),public.store_available_categories(),public.store_allow_link(text) from public,anon,authenticated;
grant execute on function public.store_publish_feature(uuid,uuid) to authenticated;
grant execute on function public.store_sync_subscription(text,bigint,text,timestamptz,uuid),public.store_available_categories(),public.store_allow_link(text) to service_role;
commit;

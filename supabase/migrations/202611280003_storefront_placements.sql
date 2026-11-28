begin;
alter table public.store_orders add column listing_url text, add column listing_description text, add column business_location text;
create table public.store_history (
 id bigint generated always as identity primary key, order_id uuid not null references public.store_orders on delete cascade,
 stage int not null, note text not null, changed_at timestamptz not null default now(),staff_id uuid
);
alter table public.store_history enable row level security;
revoke all on public.store_history from public,anon,authenticated;
grant select(order_id,stage,note,changed_at) on public.store_history to authenticated;
create policy store_history_owner on public.store_history for select to authenticated using
(exists(select from public.store_orders o where o.id=order_id));
create function public.store_record_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.store_history(order_id,stage,note,staff_id) values(new.id,new.stage,new.note,auth.uid());
 return new;
end $$;
create trigger store_record_change after insert or update of stage,note on public.store_orders for each row execute function public.store_record_change();

create or replace function public.store_available_categories() returns table(id uuid,name text) language sql security definer set search_path='' as $$
 select c.id,c.name from public.marketplace_categories c where c.is_active
 and not exists(select from public.store_feature_reservations r where r.category_id=c.id and r.expires_at>now())
 and not exists(select from public.marketplace_feature_slots f where f.category_id=c.id and f.placement_type='sponsored' and f.status in ('scheduled','active') and f.ends_at>now())
 order by c.name
$$;
create or replace function public.store_reserve_feature(category uuid,reservation uuid) returns boolean language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(category::text,0));
 if not exists(select from public.store_available_categories() c where c.id=category) then return false;end if;
 insert into public.store_feature_reservations as r(category_id,token,expires_at)
 values(category,reservation,now()+interval '40 minutes') on conflict(category_id)
 do update set token=excluded.token,expires_at=excluded.expires_at where r.expires_at<now();
 return found;
end $$;

-- Once a session exists, only a signed expiry or cancellation releases the category.
create function public.store_sponsors() returns table(name text,category text,description text,website text) language sql security definer set search_path='' as $$
 select b.name,c.name,b.short_bio,b.website_url from public.marketplace_feature_slots f
 join public.marketplace_businesses b on b.id=f.business_id
 join public.marketplace_categories c on c.id=f.category_id
 where f.placement_type='sponsored' and f.status in ('scheduled','active') and f.starts_at<=now() and f.ends_at>now()
 and b.status='published' and c.is_active order by c.name
$$;
revoke all on function public.store_sponsors() from public,anon,authenticated;
grant execute on function public.store_sponsors() to service_role;

create function public.store_prepare_listing(order_key uuid,business_key uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare o public.store_orders; business uuid; short_slug text;
begin
 if public.is_admin() is not true then raise insufficient_privilege; end if;
 select * into strict o from public.store_orders where id=order_key for update;
 if o.offer<>'discover' or o.stage<2 then raise exception 'Approve the purchase first'; end if;
 select business_id into business from public.marketplace_feature_slots where invoice_reference=o.subscription_id;
 business:=coalesce(business,business_key);
 if business is null then
   if o.listing_url !~ '^https?://' or coalesce(o.listing_description,'')='' or coalesce(o.business_location,'')='' then raise exception 'Listing details are incomplete'; end if;
   short_slug:=left(trim(both '-' from regexp_replace(lower(o.business_name),'[^a-z0-9]+','-','g')),70);
   insert into public.marketplace_businesses(name,slug,status,location_type,location_label,region_rank,service_area,website_url,
    primary_cta_label,primary_cta_url,short_bio,long_bio,published_at)
   values(o.business_name,coalesce(nullif(short_slug,''),'business')||'-'||left(o.id::text,8),'published','service_area',o.business_location,3,o.business_location,o.listing_url,
    'Visit website',o.listing_url,o.listing_description,o.listing_description,now()) returning id into business;
   insert into public.marketplace_business_categories(business_id,category_id,is_primary) values(business,o.category_id,true);
 end if;
 perform public.store_publish_feature(order_key,business);
 update public.store_orders set note='Your sponsored placement is live on Discover.',updated_at=now() where id=order_key;
end $$;
revoke all on function public.store_prepare_listing(uuid,uuid) from public,anon;
grant execute on function public.store_prepare_listing(uuid,uuid) to authenticated;
commit;

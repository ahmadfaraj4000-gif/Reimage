begin;
create table public.store_first_pick (
 singleton boolean primary key default true check(singleton), token uuid not null, expires_at timestamptz not null
);
alter table public.store_first_pick enable row level security;
revoke all on public.store_first_pick from public,anon,authenticated;
grant all on public.store_first_pick to service_role;
alter table public.store_orders add column linked_business uuid references public.marketplace_businesses;
create function public.store_reserve_first_pick(reservation uuid) returns boolean language sql set search_path='' as $$
 with held as (insert into public.store_first_pick as p(singleton,token,expires_at)
 values(true,reservation,now()+interval '40 minutes')
 on conflict(singleton) do update set token=excluded.token,expires_at=excluded.expires_at where p.expires_at<now() returning 1)
 select exists(select from held)
$$;
create or replace function public.store_prepare_listing(order_key uuid,business_key uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare o public.store_orders;
begin
 if public.is_admin() is not true then raise insufficient_privilege; end if;
 select * into strict o from public.store_orders where id=order_key for update;
 if o.offer not in ('discover','discover-featured','discover-first') or o.stage<2
 or not exists(select from public.store_subscriptions where id=o.subscription_id and status='active' and until_time>now())
 then raise exception 'An approved order and active paid subscription are required'; end if;
 if business_key is not null and not exists(select from public.marketplace_businesses where id=business_key and status='published')
 then raise exception 'Select a published listing'; end if;
 if business_key is null and (coalesce(o.listing_url,'') !~ '^https?://' or coalesce(o.listing_description,'')='' or coalesce(o.business_location,'')='')
 then raise exception 'Business information is incomplete'; end if;
 update public.store_orders set stage=4,linked_business=business_key,note='Your listing is live on Discover.',updated_at=now() where id=order_key;
end $$;
-- Publish only the business fields approved for the directory.
create function public.store_public_listings() returns table(listing_id uuid,tier text,business_name text,category text,category_slug text,location_label text,website text,description text,business_slug text)
language sql security definer set search_path='' as $$
 select o.id,o.offer,coalesce(b.name,o.business_name),c.name,c.slug,coalesce(b.location_label,o.business_location),
 coalesce(b.website_url,o.listing_url),coalesce(b.short_bio,o.listing_description),b.slug
 from public.store_orders o join public.store_subscriptions s on s.id=o.subscription_id
 join public.marketplace_categories c on c.id=o.category_id
 left join public.marketplace_businesses b on b.id=o.linked_business and b.status='published'
 where o.offer in ('discover','discover-featured','discover-first') and o.stage=4 and s.status='active' and s.until_time>now()
 order by case o.offer when 'discover-first' then 1 when 'discover-featured' then 2 else 3 end,o.created_at
$$;
revoke all on function public.store_public_listings(),public.store_reserve_first_pick(uuid) from public,anon,authenticated;
grant execute on function public.store_public_listings(),public.store_reserve_first_pick(uuid) to service_role;
-- All Discover publishing now uses the customer-approved subscription record.
revoke execute on function public.store_publish_feature(uuid,uuid) from authenticated;
commit;

begin;
create table public.store_system_features (
 business_id uuid primary key references public.marketplace_businesses on delete cascade,
 order_id uuid unique references public.store_orders on delete cascade,
 contract_end date,
 check ((order_id is null) <> (contract_end is null))
);
alter table public.store_system_features enable row level security;
revoke all on public.store_system_features from public,anon,authenticated;
grant select,insert,update,delete on public.store_system_features to authenticated;
create policy admin_system_features on public.store_system_features for all to authenticated
 using(public.is_admin()) with check(public.is_admin() and (order_id is null or exists(
 select from public.store_orders o where o.id=order_id and o.offer in ('foundation','business-hub','operations'))));

alter function public.store_public_listings() rename to store_paid_listings;
create function public.store_public_listings() returns table(listing_id uuid,tier text,business_name text,category text,category_slug text,location_label text,website text,description text,business_slug text)
language sql security definer set search_path='' as $$
 select x.* from (
 select * from public.store_paid_listings()
 union all
 select b.id,'system-feature',b.name,c.name,c.slug,b.location_label,b.website_url,b.short_bio,b.slug
 from public.store_system_features f
 join public.marketplace_businesses b on b.id=f.business_id and b.status='published'
 join lateral (select c.name,c.slug from public.marketplace_business_categories bc join public.marketplace_categories c on c.id=bc.category_id
 where bc.business_id=b.id and c.is_active order by bc.is_primary desc,c.slug limit 1) c on true
 left join public.store_orders o on o.id=f.order_id
 left join public.store_subscriptions s on s.id=o.subscription_id
 where (f.contract_end >= (now() at time zone 'America/New_York')::date or
 (o.offer in ('foundation','business-hub','operations') and o.stage>=2 and s.status='active' and s.until_time>now()))
 ) x order by case x.tier when 'discover-first' then 0 when 'discover-featured' then 1 when 'system-feature' then 2 else 3 end,x.business_name,x.listing_id
$$;
revoke all on function public.store_public_listings() from public,anon,authenticated;
grant execute on function public.store_public_listings() to service_role;
commit;

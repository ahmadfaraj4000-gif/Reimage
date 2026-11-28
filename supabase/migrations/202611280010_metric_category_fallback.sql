begin;
create or replace function public.increment_marketplace_metric(
  metric_business_slug text,
  metric_category_slug text,
  metric_event_type text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  metric_business_id uuid;
  metric_category_id uuid;
begin
  if metric_event_type not in ('featured_impression', 'profile_view', 'outbound_click') then
    raise exception 'Invalid marketplace metric';
  end if;
  select id into metric_business_id from public.marketplace_businesses where slug = metric_business_slug and status = 'published';
  -- Old bookmarks can outlive the directory listing.
  if metric_business_id is null then return; end if;
  if metric_category_slug is not null then
    select id into metric_category_id from public.marketplace_categories where slug = metric_category_slug and is_active;
  end if;
  if metric_category_id is null then
    select c.id into metric_category_id
    from public.marketplace_business_categories bc
    join public.marketplace_categories c on c.id = bc.category_id and c.is_active
    where bc.business_id = metric_business_id
    order by bc.is_primary desc, c.slug
    limit 1;
  end if;
  if metric_category_id is null then return; end if;
  insert into public.marketplace_daily_metrics (metric_date, business_id, category_id, event_type, event_count)
  values (current_date, metric_business_id, metric_category_id, metric_event_type, 1)
  on conflict (metric_date, business_id, category_id, event_type)
  do update set event_count = public.marketplace_daily_metrics.event_count + 1;
end;
$$;

revoke all on function public.increment_marketplace_metric(text, text, text) from public, anon, authenticated;
grant execute on function public.increment_marketplace_metric(text, text, text) to service_role;
commit;

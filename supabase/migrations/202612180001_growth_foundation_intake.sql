begin;
create or replace function public.full_scale_brief(order_key uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select i.answers || jsonb_build_object('authorizedAt',o.checkout_authorization->>'accepted_at')
  from public.store_orders o join public.full_scale_intakes i using(checkout_id)
  where (select public.is_admin()) and o.id=order_key and o.offer in ('growth-foundation','full-scale')
$$;
revoke all on function public.full_scale_brief(uuid) from public,anon;
grant execute on function public.full_scale_brief(uuid) to authenticated;
commit;

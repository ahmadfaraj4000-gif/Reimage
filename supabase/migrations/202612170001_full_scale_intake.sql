begin;
-- Written before releasing the Stripe session secret. Only paid orders can be read.
create table public.full_scale_intakes (
  checkout_id text primary key,
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  created_at timestamptz not null default now()
);
alter table public.full_scale_intakes enable row level security;
revoke all on public.full_scale_intakes from public, anon, authenticated;
grant select,insert,delete on public.full_scale_intakes to service_role;

create function public.full_scale_brief(order_key uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select i.answers || jsonb_build_object('authorizedAt',o.checkout_authorization->>'accepted_at')
  from public.store_orders o join public.full_scale_intakes i using(checkout_id)
  where (select public.is_admin()) and o.id=order_key and o.offer='full-scale'
$$;
revoke all on function public.full_scale_brief(uuid) from public,anon;
grant execute on function public.full_scale_brief(uuid) to authenticated;
commit;

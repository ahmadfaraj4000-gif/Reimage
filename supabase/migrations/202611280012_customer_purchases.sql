begin;
alter table public.store_orders
  add column marketing_term text check (marketing_term is null or
    (marketing_term='six-month-v1' and offer in ('growth-foundation','full-scale'))),
  add column contact_phone text,
  add column contract_ends_at timestamptz generated always as (
    case when marketing_term is not null then
      ((created_at at time zone 'America/New_York') + interval '6 months') at time zone 'America/New_York'
    end
  ) stored;

create function public.store_customer_purchases()
returns table (id uuid, buyer_name text, email text, business_name text, contact_phone text,
  shipping jsonb, title text, offer text, amount_paid integer, created_at timestamptz,
  contract_ends_at timestamptz, stage integer, stages text[])
language sql stable security invoker set search_path='' as $$
  select o.id,o.buyer_name,o.email,o.business_name,o.contact_phone,o.shipping,o.title,o.offer,
    o.amount_paid,o.created_at,o.contract_ends_at,o.stage,o.stages from public.store_orders o
  where (select public.is_admin()) order by o.created_at desc,o.id
$$;
revoke all on function public.store_customer_purchases() from public,anon;
grant execute on function public.store_customer_purchases() to authenticated;
commit;

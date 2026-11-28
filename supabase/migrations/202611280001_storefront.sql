begin;
create table public.store_orders (
  id uuid primary key default gen_random_uuid(),
  checkout_id text not null unique,
  stripe_customer text,
  subscription_id text unique,
  customer_id uuid references auth.users on delete set null,
  buyer_name text not null,
  email text not null,
  offer text not null,
  title text not null,
  stages text[] not null,
  stage integer not null default 1 check (stage between 1 and cardinality(stages)),
  amount_paid integer not null,
  shipping jsonb,
  note text not null default '',
  category_id uuid references public.marketplace_categories,
  business_name text,
  subscription_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index store_orders_owner on public.store_orders(customer_id, created_at desc);
alter table public.store_orders enable row level security;
revoke all on public.store_orders from public, anon, authenticated;
grant select on public.store_orders to authenticated;
grant all on public.store_orders to service_role;
create policy read_store_orders on public.store_orders for select to authenticated
using (customer_id=auth.uid() or public.is_admin());

create function public.store_update_progress(order_id uuid, previous_update timestamptz, next_stage int, customer_note text)
returns void language plpgsql security definer set search_path='' as $$
declare o public.store_orders;
begin
  if public.is_admin() is not true then raise insufficient_privilege; end if;
  select * into strict o from public.store_orders where id=order_id for update;
  if o.updated_at<>previous_update then raise exception 'Order changed. Refresh and try again.'; end if;
  if next_stage not between 1 and cardinality(o.stages) or (o.stage=1 and next_stage>2) or length(customer_note)>2000
  then raise exception 'Invalid progress update'; end if;
  update public.store_orders set stage=next_stage,note=customer_note,updated_at=clock_timestamp() where id=order_id;
end $$;
revoke all on function public.store_update_progress(uuid,timestamptz,int,text) from public,anon;
grant execute on function public.store_update_progress(uuid,timestamptz,int,text) to authenticated;

-- A verified buyer receives the same account for subsequent purchases.
create function public.store_link_customer() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.email_confirmed_at is not null then
    update public.store_orders set customer_id=new.id where customer_id is null and email=lower(new.email);
  end if;
  return new;
end $$;
create trigger store_link_customer after insert or update of email_confirmed_at,email on auth.users
for each row execute function public.store_link_customer();
create function public.store_find_owner() returns trigger language plpgsql security definer set search_path='' as $$
begin
  select id into new.customer_id from auth.users where lower(email)=new.email and email_confirmed_at is not null limit 1;
  return new;
end $$;
create trigger store_find_owner before insert on public.store_orders for each row execute function public.store_find_owner();

create table public.store_deliveries (
  order_id uuid references public.store_orders on delete cascade,
  kind text check(kind in ('email','push')),
  sent_at timestamptz,
  lease_until timestamptz,
  primary key(order_id,kind)
);
alter table public.store_deliveries enable row level security;
revoke all on public.store_deliveries from public,anon,authenticated;
grant all on public.store_deliveries to service_role;
create function public.store_claim_delivery(order_key uuid, channel text) returns boolean
language sql set search_path='' as $$
 with claimed as (
 insert into public.store_deliveries as d(order_id,kind,lease_until) values(order_key,channel,now()+interval '90 seconds')
 on conflict(order_id,kind) do update set lease_until=excluded.lease_until
 where d.sent_at is null and d.lease_until<now() returning 1)
 select exists(select from claimed)
$$;
revoke all on function public.store_claim_delivery(uuid,text) from public,anon,authenticated;
grant execute on function public.store_claim_delivery(uuid,text) to service_role;

create table public.store_feature_reservations(
 category_id uuid primary key references public.marketplace_categories,
 token uuid not null unique,
 expires_at timestamptz not null
);
alter table public.store_feature_reservations enable row level security;
revoke all on public.store_feature_reservations from public,anon,authenticated;
grant all on public.store_feature_reservations to service_role;
create function public.store_reserve_feature(category uuid, reservation uuid) returns boolean language sql set search_path='' as $$
 with reserved as (
 insert into public.store_feature_reservations as r(category_id,token,expires_at)
 select category,reservation,'infinity'::timestamptz where exists(select from public.marketplace_categories where id=category and is_active)
 and not exists(select from public.marketplace_feature_slots where category_id=category and status in ('active','scheduled') and ends_at>now())
 on conflict(category_id) do update set token=excluded.token,expires_at=excluded.expires_at where r.expires_at<now()
 returning 1) select exists(select from reserved)
$$;
revoke all on function public.store_reserve_feature(uuid,uuid) from public,anon,authenticated;
grant execute on function public.store_reserve_feature(uuid,uuid) to service_role;
commit;

begin;
-- A single private binding, provisioned separately by the project owner.
-- Normal checkout records and the staff RPCs cannot create this binding.
create table rewards.owner_project (
 singleton boolean primary key default true check(singleton),
 project_id uuid unique not null,
 order_id uuid unique not null references public.store_orders(id) on delete cascade,
 owner_id uuid unique not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 foreign key(project_id) references public.system_projects(id) on delete cascade deferrable initially deferred
);
revoke all on rewards.owner_project from public,anon,authenticated,service_role;
alter table rewards.owner_project enable row level security;

create function rewards.check_owner_project() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.setup_plan='owner' and not exists(
  select from rewards.owner_project a join public.store_orders o on o.id=a.order_id
  join auth.users u on u.id=a.owner_id
  where a.project_id=new.id and a.order_id=new.order_id and o.customer_id=a.owner_id
    and o.email=lower(u.email) and u.email_confirmed_at is not null
    and o.offer='business-hub' and o.amount_paid=0 and o.checkout_id='internal_owner_'||a.project_id::text
    and o.subscription_id is null and o.stripe_customer is null
 ) then raise exception 'Missing internal project authorization.'; end if;
 return new;
end $$;
create trigger verify_owner_project before insert or update on public.system_projects
for each row when(new.setup_plan='owner') execute function rewards.check_owner_project();

-- Preserve the original constraints for every commercial project.
alter table public.system_projects
 drop constraint system_projects_check,
 drop constraint system_projects_setup_cents_check,
 drop constraint system_projects_setup_plan_check,
 add constraint system_project_financial_terms check (
   (setup_plan in ('full','40-60','40-30-30') and setup_cents>0 and balance_cents>=0 and balance_cents<setup_cents)
   or (setup_plan='owner' and setup_cents=0 and balance_cents=0 and not demo and system_offer='business-hub'
       and not charge_authorized and paid_at is null and midpoint_paid_at is null and invoice_id is null
       and midpoint_invoice_id is null and first_monthly_charge_at is null and step<5)
 );

create or replace view rewards.buyers as
select distinct on (lower(o.email)) lower(o.email) as email,o.id,o.customer_id,o.buyer_name,o.business_name,o.title,
 (o.project_deleted_at is null and (
   (o.offer in ('business-hub','operations') and o.amount_paid>0 and left(o.checkout_id,8)='cs_live_')
   or (o.offer='business-hub' and o.amount_paid=0 and exists(
     select from rewards.owner_project a join public.system_projects p on p.id=a.project_id
     join auth.users u on u.id=a.owner_id
     where a.order_id=o.id and a.owner_id=o.customer_id and o.email=lower(u.email)
     and u.email_confirmed_at is not null and o.checkout_id='internal_owner_'||p.id::text
     and p.order_id=o.id and p.setup_plan='owner' and p.system_offer='business-hub' and not p.demo
     and p.archived_at is null and p.project_deleted_at is null
   ))
 )) as eligible
 from public.store_orders o
 order by lower(o.email),eligible desc,(o.offer='operations') desc,o.created_at desc,o.id;

-- Retire test issuance. Already issued test passes cannot grant an entitlement.
revoke execute on function public.reward_test_invite(boolean) from authenticated;
commit;

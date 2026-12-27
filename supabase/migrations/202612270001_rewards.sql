begin;
create schema rewards;
revoke all on schema rewards from public, anon, authenticated;
create view rewards.buyers as
 select distinct on (lower(email)) lower(email) as email,id,customer_id,buyer_name,business_name,title,
   (offer in ('business-hub','operations') and amount_paid>0 and left(checkout_id,8)='cs_live_' and project_deleted_at is null) eligible
 from public.store_orders
 order by lower(email),eligible desc, (offer='operations') desc,created_at desc,id;
create table rewards.invites(
 email text primary key, order_id uuid not null, token uuid unique default gen_random_uuid(),
 expires timestamptz not null, issued_by uuid not null, serial uuid not null default gen_random_uuid(), code uuid not null default gen_random_uuid(), refresh_key uuid not null default gen_random_uuid()
);
-- Owner test passes have no member, referral code, credits, or refresh key.
create table rewards.tests(
 staff uuid primary key, token uuid unique not null default gen_random_uuid(), expires timestamptz not null
);
create function public.reward_test_invite(revoke_invite boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if public.is_admin() is not true or auth.uid() is null then raise insufficient_privilege; end if;
 if revoke_invite then
   delete from rewards.tests where staff=auth.uid();
   return '{}'::jsonb;
 end if;
 insert into rewards.tests(staff,expires) values(auth.uid(),clock_timestamp()+interval '10 minutes')
 on conflict(staff) do update set token=gen_random_uuid(),expires=excluded.expires
 returning jsonb_build_object('token',token,'expires',expires) into result;
 return result;
end $$;
revoke all on function public.reward_test_invite(boolean) from public,anon;
grant execute on function public.reward_test_invite(boolean) to authenticated;

create table rewards.members(
 owner_id uuid primary key,refresh_key uuid unique not null, email text unique not null, code uuid unique not null default gen_random_uuid(),
 enrolled timestamptz not null default now(), invited_by uuid not null
);
create table rewards.leads(
 id uuid primary key default gen_random_uuid(), request_id bigint unique not null,
 owner_id uuid not null references rewards.members, email text not null, business text not null, phone text,
 state text not null default 'pending' check(state in ('pending','confirmed','declined')),
 reviewed_by uuid, reviewed_at timestamptz
);
create index reward_owner on rewards.leads(owner_id,state);
create unique index credit_email on rewards.leads(email) where state='confirmed';
create unique index credit_business on rewards.leads(business) where state='confirmed';
create unique index credit_phone on rewards.leads(phone) where state='confirmed';
create table rewards.prizes(
 owner_id uuid references rewards.members, milestone int check(milestone in (3,5)),
 earned timestamptz not null default now(), fulfilled timestamptz, fulfilled_by uuid,
 primary key(owner_id,milestone)
);
create view rewards.cards as
 select m.*, (select count(*) from rewards.leads l where l.owner_id=m.owner_id and state='confirmed') as credits,
 coalesce((select jsonb_agg(jsonb_build_object('level',milestone,'earned',earned,'fulfilled',fulfilled) order by milestone)
 from rewards.prizes p where p.owner_id=m.owner_id),'[]') as prizes
 from rewards.members m;

-- Staff verify the buyer in person. Only the signing worker may redeem a bearer invitation.
-- Read first, sign, then consume atomically before returning bytes. Never consume on GET.
create function public.reward_pass(secret uuid, operation text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare ticket rewards.invites; result jsonb;
begin
 if operation='refresh' then
   select jsonb_build_object('serial',m.owner_id,'code',m.code,'key',m.refresh_key,'credits',m.credits)
   into result from rewards.cards m join rewards.buyers b using(email) where b.eligible and m.refresh_key=secret;
 elsif operation in ('prepare','consume') then
   if exists(select from rewards.tests where token=secret and expires>clock_timestamp()) then
     if operation='consume' then
       delete from rewards.tests where token=secret and expires>clock_timestamp();
       if not found then return null; end if;
     end if;
     return jsonb_build_object('serial','admin-test','credits',3,'test',true);
   end if;
   select * into ticket from rewards.invites where token=secret;
   if not found then return null; end if;
   perform pg_advisory_xact_lock(hashtextextended(ticket.email,0));
   if not exists(select from rewards.invites i join rewards.buyers b using(email)
     where i.token=secret and i.order_id=b.id and b.eligible and i.expires>clock_timestamp()) then return null; end if;
   if operation='consume' then
     delete from rewards.invites where token=secret;
     insert into rewards.members(owner_id,email,code,refresh_key,invited_by)
     values(ticket.serial,ticket.email,ticket.code,ticket.refresh_key,ticket.issued_by) on conflict(email) do nothing;
   end if;
   select jsonb_build_object('serial',ticket.serial,'code',ticket.code,'key',ticket.refresh_key,'credits',coalesce(
     (select credits from rewards.cards where owner_id=ticket.serial),0)) into result;
 end if;
 return result;
end $$;
revoke all on function public.reward_pass(uuid,text) from public,anon,authenticated;
grant execute on function public.reward_pass(uuid,text) to service_role;

create function public.reward_card() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('code',m.code,'tier',b.title,'credits',m.credits,'prizes',m.prizes,'key',m.refresh_key)
 from rewards.cards m join rewards.buyers b using(email) join auth.users u on u.id=b.customer_id
 where b.eligible and u.id=auth.uid() and u.email_confirmed_at is not null and lower(u.email)=b.email;
$$;

alter table public.start_requests add column referral_code uuid;
create function rewards.capture() returns trigger language plpgsql security definer set search_path='' as $$
declare member rewards.members; contact text:=lower(trim(new.email)); company text:=regexp_replace(lower(new.business_name),'[^[:alnum:]]','','g');
 tel text:=nullif(right(regexp_replace(new.phone,'[^0-9]','','g'),10),'');
begin
 select m.* into member from rewards.members m join rewards.buyers b on b.email=m.email
 where b.eligible and m.code=new.referral_code;
 if found and contact like '_%@_%._%' and company<>'' and contact<>member.email and
 not exists(select from public.store_orders o where lower(o.email)=contact or (lower(o.email)=member.email and
 (regexp_replace(lower(o.business_name),'[^[:alnum:]]','','g')=company or right(regexp_replace(o.contact_phone,'[^0-9]','','g'),10)=tel))) then
   insert into rewards.leads(request_id,owner_id,email,business,phone) values(new.id,member.owner_id,contact,company,tel);
 end if;
 return new;
end $$;
create trigger reward_intake after insert on public.start_requests for each row when(new.referral_code is not null) execute function rewards.capture();

create function public.reward_invite_active(invite uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.is_admin() is true and (exists(select from rewards.invites where token=invite and expires>now()) or exists(select from rewards.tests where staff=auth.uid() and token=invite and expires>now()));
$$;
revoke all on function public.reward_invite_active(uuid) from public,anon;
grant execute on function public.reward_invite_active(uuid) to authenticated;

create function public.reward_clients() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if public.is_admin() is not true then raise insufficient_privilege; end if;
 return (select coalesce(jsonb_agg(to_jsonb(client) order by client.buyer_name),'[]') from (
 select b.*,m.enrolled,m.credits,m.prizes,i.expires,
 (select jsonb_agg(jsonb_build_object('id',l.id,'business',s.business_name,'email',l.email,'request',l.request_id,'state',l.state) order by l.request_id desc)
 from rewards.leads l left join public.start_requests s on s.id=l.request_id where l.owner_id=m.owner_id) leads
 from rewards.buyers b left join rewards.cards m using(email) left join rewards.invites i using(email)
 ) client);
end $$;

create function public.reward_manage(p_order uuid, action text, lead uuid default null, level int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare buyer rewards.buyers; member rewards.members; result jsonb; n int;
begin
 if public.is_admin() is not true then raise insufficient_privilege; end if;
 select * into buyer from rewards.buyers where id=p_order;
 if not found then raise exception 'Refresh the customer list.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(buyer.email,0));
 select * into member from rewards.members where email=buyer.email for update;
 if action='revoke' then
   delete from rewards.invites where email=buyer.email;
 elsif action='invite' and buyer.eligible then
   insert into rewards.invites(email,order_id,expires,issued_by,serial,code,refresh_key)
   values(buyer.email,buyer.id,clock_timestamp()+interval '10 minutes',auth.uid(),coalesce(member.owner_id,gen_random_uuid()),
     coalesce(member.code,gen_random_uuid()),coalesce(member.refresh_key,gen_random_uuid()))
   on conflict(email) do update set serial=excluded.serial,code=excluded.code,refresh_key=excluded.refresh_key,token=gen_random_uuid(),order_id=excluded.order_id,expires=excluded.expires,issued_by=excluded.issued_by
   returning jsonb_build_object('token',token,'expires',expires) into result;
   return result;
 elsif action='fulfill' then
   update rewards.prizes set fulfilled=now(),fulfilled_by=auth.uid() where owner_id=member.owner_id and milestone=level and fulfilled is null;
   if not found then raise exception 'Reward unavailable or already fulfilled.'; end if;
 elsif action in ('confirm','decline') then
   select credits into n from rewards.cards where owner_id=member.owner_id;
   if action='confirm' and (not buyer.eligible or n>=5) then
     raise exception 'Client ineligible or card complete.'; end if;
   update rewards.leads l set state=case when action='confirm' then 'confirmed' else 'declined' end,
     reviewed_at=now(), reviewed_by=auth.uid()
   where l.id=lead and l.owner_id=member.owner_id and l.state='pending' and (action='decline' or exists(
     select from public.start_requests s where s.id=l.request_id and s.status<>'spam' and lower(trim(s.email))=l.email
     and regexp_replace(lower(s.business_name),'[^[:alnum:]]','','g')=l.business));
   if not found then raise exception 'Request changed or already reviewed.'; end if;
   if action='confirm' and n+1 in (3,5) then insert into rewards.prizes(owner_id,milestone) values(member.owner_id,n+1); end if;
 else raise exception 'This action is unavailable.'; end if;
 return '{}'::jsonb;
exception when unique_violation then raise exception 'This email, phone or business already received credit.';
end $$;
revoke all on function public.reward_manage(uuid,text,uuid,int), public.reward_clients(), public.reward_card() from public,anon;
grant execute on function public.reward_manage(uuid,text,uuid,int), public.reward_clients(), public.reward_card() to authenticated;
commit;

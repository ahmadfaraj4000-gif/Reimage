begin;
alter table public.system_projects add column demo_delivery_payment boolean not null default false;
update public.system_projects set demo_delivery_payment=true where demo;
create or replace function public.system_project_set_offer() returns trigger language plpgsql set search_path='' as $$
begin
 if new.order_id is not null then
   select offer, coalesce(checkout_authorization->>'system_terms'='split-v4',false)
   into strict new.system_offer,new.demo_delivery_payment from public.store_orders where id=new.order_id;
 else new.demo_delivery_payment:=new.demo; end if;
 return new;
end $$;
create or replace function public.system_project_action(project uuid, expected int, action text, message text default '', link text default '', delivery text default 'portal', request_id uuid default gen_random_uuid())
returns void language plpgsql security definer set search_path='' as $$
declare p public.system_projects; staff boolean:=coalesce(public.is_admin(),false); buyer boolean; next_step int; description text; phase text; phase_label text;
begin
 select * into strict p from public.system_projects where id=project for update;
 select exists(select from public.store_orders where id=p.order_id and customer_id=auth.uid()) into buyer;
 if not staff and not buyer then raise insufficient_privilege; end if;
 if exists(select from public.system_updates where id=request_id and project_id=project) then return; end if;
 if expected is distinct from p.step then raise exception 'Project changed. Refresh before continuing.'; end if;
 if length(message)>2000 or length(link)>500 then raise exception 'Message or link is too long'; end if;
 phase:=p.review_path[p.approved_reviews+1];
 phase_label:=case phase when 'public' then 'public pages demo' when 'admin' then 'admin portal demo'
   when 'client' then 'client portal demo' when 'midpoint' then 'public pages demo' when 'finished' then 'final review' end;
 if split_part(action,':',1) in ('review','approve','revise') then
   if phase is null or split_part(action,':',2) is distinct from phase then
     raise exception 'The review stage changed. Refresh before continuing.';
   end if;
   action:=split_part(action,':',1);
 end if;
 next_step:=p.step;
 if action='start' and staff and p.step=1 then next_step:=2; description:='Onboarding started.';
 elsif action='build' and staff and p.step=2 then next_step:=3; description:='Build in progress.';
 elsif action='review' and staff and p.step=3 and link ~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]]*)?$' then description:=initcap(phase_label)||' ready for customer review. '||link;
   if p.demo_delivery_payment and p.approved_reviews=0 and p.setup_plan='40-30-30' and p.midpoint_paid_at is null then
     next_step:=5; description:=description||' The second payment of 30% is now due.';
   else next_step:=4; end if;
 elsif action='revise' and (buyer or (staff and p.demo)) and p.step=4 and trim(message)<>'' then next_step:=3; description:='Changes requested: '||trim(message);
 elsif action='approve' and (buyer or (staff and p.demo)) and p.step=4 then
   if p.approved_reviews+1=cardinality(p.review_path) then
     next_step:=5; description:='Customer approved the '||phase_label||'. Final payment is ready.';
   elsif p.approved_reviews=0 and p.setup_plan='40-30-30' then
     next_step:=5; description:='Customer approved the '||phase_label||'. The midpoint installment is ready.';
   else
     next_step:=3; description:='Customer approved the '||phase_label||'. The next project stage can begin.';
   end if;
 elsif action='practice_midpoint' and staff and p.demo and p.step=5 and p.setup_plan='40-30-30' and p.midpoint_paid_at is null then
   next_step:=3; description:='Practice midpoint payment confirmed. Continue the build.';
 elsif action='practice_pay' and staff and p.demo and p.step=5 and (p.setup_plan='40-60' or p.midpoint_paid_at is not null) then next_step:=6; description:='Practice balance payment confirmed.';
 elsif action='practice_launch' and staff and p.demo and p.step=6 then next_step:=7; description:='Practice domain connected and project launched.';
 elsif action='reset' and staff and p.demo then
   delete from public.system_updates where project_id=project;
   update public.system_projects set step=1,approved_reviews=0,first_monthly_charge_at=null,midpoint_paid_at=null,paid_at=null,preview_url=null,launched_at=null where id=project; return;
 elsif action='message' and staff and trim(message)<>'' and delivery in ('portal','email','both') then
   if link<>'' and link !~ '^https://github[.]com/[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+/?$' then raise exception 'Enter a GitHub repository URL'; end if;
   description:=trim(message);
 else raise exception 'Action unavailable at this step'; end if;
 update public.system_projects set step=next_step,
 approved_reviews=approved_reviews+case when action='approve' or (action='review' and next_step=5) then 1 else 0 end,
 preview_url=case when action='review' then link when action='approve' and next_step=3 then null else preview_url end,
 midpoint_paid_at=case when action='practice_midpoint' then now() else midpoint_paid_at end,
 paid_at=case when action='practice_pay' then now() else paid_at end,
 launched_at=case when action='practice_launch' then now() else launched_at end where id=project;
 insert into public.system_updates(id,project_id,body,repo_url,channel)
 values(request_id,project,description,case when action='message' then nullif(link,'') end,
 case when action='message' then delivery when action in ('review','approve') then 'both' else 'portal' end);
end $$;
commit;

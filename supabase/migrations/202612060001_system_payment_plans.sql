begin;
alter table public.system_projects
  add column setup_plan text not null default '40-60' check (setup_plan in ('40-60','40-30-30')),
  add column midpoint_invoice_id text unique,
  add column midpoint_paid_at timestamptz,
  add column first_monthly_charge_at timestamptz,
  add constraint split_setup_requires_midpoint check (
    setup_plan <> '40-30-30' or (paid_at is null or midpoint_paid_at is not null)
  );
insert into public.system_projects(title,demo,setup_cents,balance_cents,setup_plan)
values('Practice project · Foundation · 40 / 30 / 30',true,99900,59940,'40-30-30');

create or replace function public.system_project_action(project uuid, expected int, action text, message text default '', link text default '', delivery text default 'portal', request_id uuid default gen_random_uuid())
returns void language plpgsql security definer set search_path='' as $$
declare p public.system_projects; staff boolean:=coalesce(public.is_admin(),false); buyer boolean; next_step int; description text;
begin
 select * into strict p from public.system_projects where id=project for update;
 select exists(select from public.store_orders where id=p.order_id and customer_id=auth.uid()) into buyer;
 if not staff and not buyer then raise insufficient_privilege; end if;
 if exists(select from public.system_updates where id=request_id and project_id=project) then return; end if;
 if expected is distinct from p.step then raise exception 'Project changed. Refresh before continuing.'; end if;
 if length(message)>2000 or length(link)>500 then raise exception 'Message or link is too long'; end if;
 if action in ('mid_review','mid_approve','mid_revise') then
   if p.setup_plan <> '40-30-30' or p.midpoint_paid_at is not null then raise exception 'Midpoint review unavailable'; end if;
   action:=substr(action,5);
 elsif action in ('review','approve','revise') and p.setup_plan='40-30-30' and p.midpoint_paid_at is null then
   raise exception 'Open the midpoint demo first';
 end if;
 next_step:=p.step;
 if action='start' and staff and p.step=1 then next_step:=2; description:='Onboarding started.';
 elsif action='build' and staff and p.step=2 then next_step:=3; description:='Build in progress.';
 elsif action='review' and staff and p.step=3 and link ~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]]*)?$' then next_step:=4; description:=case when p.setup_plan='40-30-30' and p.midpoint_paid_at is null then 'Midpoint demo ready for customer review.' else 'Completed build ready for final review.' end;
 elsif action='revise' and (buyer or (staff and p.demo)) and p.step=4 and trim(message)<>'' then next_step:=3; description:='Changes requested: '||trim(message);
 elsif action='approve' and (buyer or (staff and p.demo)) and p.step=4 then next_step:=5; description:=case when p.setup_plan='40-30-30' and p.midpoint_paid_at is null then 'Customer approved the midpoint demo. The first 30% installment is ready.' else 'Customer approved the finished build. Final payment is ready.' end;
 elsif action='practice_midpoint' and staff and p.demo and p.step=5 and p.setup_plan='40-30-30' and p.midpoint_paid_at is null then
   next_step:=3; description:='Practice midpoint payment confirmed. Continue the build.';
 elsif action='practice_pay' and staff and p.demo and p.step=5 and (p.setup_plan='40-60' or p.midpoint_paid_at is not null) then next_step:=6; description:='Practice balance payment confirmed.';
 elsif action='practice_launch' and staff and p.demo and p.step=6 then next_step:=7; description:='Practice domain connected and project launched.';
 elsif action='reset' and staff and p.demo then
   delete from public.system_updates where project_id=project;
   update public.system_projects set step=1,midpoint_paid_at=null,paid_at=null,preview_url=null,launched_at=null where id=project; return;
 elsif action='message' and staff and trim(message)<>'' and delivery in ('portal','email','both') then
   if link<>'' and link !~ '^https://github[.]com/[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+/?$' then raise exception 'Enter a GitHub repository URL'; end if;
   description:=trim(message);
 else raise exception 'Action unavailable at this step'; end if;
 update public.system_projects set step=next_step,preview_url=case when action='review' then link else preview_url end,
 midpoint_paid_at=case when action='practice_midpoint' then now() else midpoint_paid_at end,
 paid_at=case when action='practice_pay' then now() else paid_at end,
 launched_at=case when action='practice_launch' then now() else launched_at end where id=project;
 insert into public.system_updates(id,project_id,body,repo_url,channel)
 values(request_id,project,description,case when action='message' then nullif(link,'') end,
 case when action='message' then delivery when action in ('review','approve') then 'both' else 'portal' end);
end $$;
commit;

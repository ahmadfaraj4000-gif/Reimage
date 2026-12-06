begin;
create table public.system_projects (
 id uuid primary key default gen_random_uuid(),
 order_id uuid unique references public.store_orders on delete cascade,
 title text not null, demo boolean not null default false,
 step int not null default 1 check (step between 1 and 7),
 setup_cents int not null check(setup_cents>0),
 balance_cents int not null check(balance_cents>=0 and balance_cents<setup_cents),
 preview_url text, paid_at timestamptz, launched_at timestamptz,
 charge_authorized boolean not null default false, invoice_id text unique,
 check (demo = (order_id is null)),
 check (step < 6 or paid_at is not null)
);
create table public.system_updates (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.system_projects on delete cascade,
 created_at timestamptz not null default clock_timestamp(), body text not null,
 repo_url text, channel text not null default 'portal' check(channel in ('portal','email','both')),
 sent_at timestamptz, retry_at timestamptz not null default now()
);
alter table public.system_projects enable row level security;
alter table public.system_updates enable row level security;
revoke all on public.system_projects,public.system_updates from public,anon,authenticated;
grant select on public.system_projects,public.system_updates to authenticated;
grant all on public.system_projects,public.system_updates to service_role;
create policy project_reader on public.system_projects for select to authenticated using (
 public.is_admin() or exists(select from public.store_orders o where o.id=order_id and o.customer_id=auth.uid())
);
create policy update_reader on public.system_updates for select to authenticated using (
 public.is_admin() or (channel<>'email' and exists(select from public.system_projects p where p.id=project_id))
);
-- Demo lives outside the order ledger and cannot enqueue a real customer receipt.
insert into public.system_projects(id,title,demo,setup_cents,balance_cents)
values('e6d28000-0000-4000-8000-000000000001','Practice project · Foundation',true,99900,59940);
-- Apply one authorized action and its customer-visible history atomically.
create function public.system_project_action(project uuid, expected int, action text, message text default '', link text default '', delivery text default 'portal', request_id uuid default gen_random_uuid())
returns void language plpgsql security definer set search_path='' as $$
declare p public.system_projects; staff boolean:=coalesce(public.is_admin(),false); buyer boolean; next_step int; description text;
begin
 select * into strict p from public.system_projects where id=project for update;
 select exists(select from public.store_orders where id=p.order_id and customer_id=auth.uid()) into buyer;
 if not staff and not buyer then raise insufficient_privilege; end if;
 if exists(select from public.system_updates where id=request_id and project_id=project) then return; end if;
 if expected is distinct from p.step then raise exception 'Project changed. Refresh before continuing.'; end if;
 if length(message)>2000 or length(link)>500 then raise exception 'Message or link is too long'; end if;
 next_step:=p.step;
 if action='start' and staff and p.step=1 then next_step:=2; description:='Onboarding started.';
 elsif action='build' and staff and p.step=2 then next_step:=3; description:='Build in progress.';
 elsif action='review' and staff and p.step=3 and link ~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]]*)?$' then next_step:=4; description:='Preview ready for customer review.';
 elsif action='revise' and (buyer or (staff and p.demo)) and p.step=4 and trim(message)<>'' then next_step:=3; description:='Changes requested: '||trim(message);
 elsif action='approve' and (buyer or (staff and p.demo)) and p.step=4 then next_step:=5; description:='Customer approved the preview. Final payment is ready.';
 elsif action='practice_pay' and staff and p.demo and p.step=5 then next_step:=6; description:='Practice balance payment confirmed.';
 elsif action='practice_launch' and staff and p.demo and p.step=6 then next_step:=7; description:='Practice domain connected and project launched.';
 elsif action='reset' and staff and p.demo then
   delete from public.system_updates where project_id=project;
   update public.system_projects set step=1,paid_at=null,preview_url=null,launched_at=null where id=project; return;
 elsif action='message' and staff and trim(message)<>'' and delivery in ('portal','email','both') then
   if link<>'' and link !~ '^https://github[.]com/[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+/?$' then raise exception 'Enter a GitHub repository URL'; end if;
   description:=trim(message);
 else raise exception 'Action unavailable at this step'; end if;
 update public.system_projects set step=next_step,preview_url=case when action='review' then link else preview_url end,
 paid_at=case when action='practice_pay' then now() else paid_at end,
 launched_at=case when action='practice_launch' then now() else launched_at end where id=project;
 insert into public.system_updates(id,project_id,body,repo_url,channel)
 values(request_id,project,description,case when action='message' then nullif(link,'') end,
 case when action='message' then delivery when action in ('review','approve') then 'both' else 'portal' end);
end $$;
revoke all on function public.system_project_action(uuid,int,text,text,text,text,uuid) from public,anon;
grant execute on function public.system_project_action(uuid,int,text,text,text,text,uuid) to authenticated;
-- Extend the existing branded email worker schedule to cover project messages.
select cron.schedule('system-project-emails','* * * * *',$cron$
 select net.http_post(url:='https://uybcjtigyujoyrunecto.supabase.co/functions/v1/storefront-email?projects=1',
 headers:=jsonb_build_object('Authorization','Bearer '||s.decrypted_secret),body:='{}'::jsonb)
 from vault.decrypted_secrets s where s.name='storefront_email_worker' and exists(
 select from public.system_updates u join public.system_projects p on p.id=u.project_id
 where not p.demo and u.channel in ('both','email') and u.sent_at is null and u.retry_at<=now())
$cron$);
commit;

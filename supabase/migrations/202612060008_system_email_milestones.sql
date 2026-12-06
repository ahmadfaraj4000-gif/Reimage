begin;
alter table public.system_projects add column live_url text,
 add column waiting_since timestamptz, add column follow_up_due boolean not null default false;
alter table public.system_updates add column mail_kind text, add column action_since timestamptz,
 add column mail_key text unique;
-- New systems checkouts deliver their purchase confirmation with the first invoice.
create function public.system_bundle_purchase() returns trigger language plpgsql set search_path='' as $$
begin
 if new.event='purchase' and exists(select from public.store_orders where id=new.order_id and checkout_authorization->>'email_sequence'='milestones-v1') then return null; end if;
 return new;
end $$;
create trigger bundle_system_purchase before insert on public.store_email_queue for each row execute function public.system_bundle_purchase();

create function public.system_waiting_changed() returns trigger language plpgsql set search_path='' as $$
begin
 if new.step<>old.step then
   new.waiting_since:=case when new.step in (4,5) then clock_timestamp() end;
   new.follow_up_due:=false;
 end if;
 return new;
end $$;
create trigger system_wait_changed before update of step on public.system_projects for each row execute function public.system_waiting_changed();

create function public.system_launch_notice() returns trigger language plpgsql set search_path='' as $$
begin
 if not new.demo and new.step=7 and old.step<>7 then
   insert into public.system_updates(project_id,channel,body,mail_kind,mail_key)
   values(new.id,'both','Your domain is live.','launch','launch-'||new.id) on conflict(mail_key) do nothing;
 end if;
 return new;
end $$;
create trigger system_launch_notice after update of step on public.system_projects for each row execute function public.system_launch_notice();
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
     if p.setup_plan='full' then
       next_step:=6; description:='Customer approved the completed project. Setup is paid in full and the domain is ready to connect.';
     else next_step:=5; description:='Customer approved the '||phase_label||'. Final payment is ready.'; end if;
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
 insert into public.system_updates(id,project_id,body,repo_url,channel,mail_kind,action_since)
 values(request_id,project,description,case when action='message' then nullif(link,'') end,
 case when action='message' then delivery when action='review' or (action='approve' and next_step=5) then 'both' else 'portal' end,
 case when action='review' and next_step=5 then 'demo_payment' when action='review' then 'review'
 when action='approve' and next_step=5 then 'payment' end,
 (select waiting_since from public.system_projects where id=project));
end $$;
create function public.system_email_cadence() returns void language plpgsql set search_path='' as $$
declare r record; business_days int;
begin
 for r in select * from public.system_projects where not demo and step in (4,5) and waiting_since is not null loop
   select count(*) into business_days from generate_series((r.waiting_since at time zone 'America/New_York')::date+1,
     (now() at time zone 'America/New_York')::date, interval '1 day') d where extract(isodow from d)<=5;
   if business_days>=7 then
     update public.system_projects set follow_up_due=true where id=r.id and waiting_since=r.waiting_since;
   elsif business_days>=3 and not (r.step=5 and r.charge_authorized) then
     insert into public.system_updates(project_id,channel,body,mail_kind,action_since,mail_key)
     values(r.id,'both',case when r.step=4 then 'Your project is ready for your review.' else 'Your setup installment is ready for payment.' end,
       'reminder',r.waiting_since,'reminder-'||r.id||r.waiting_since) on conflict(mail_key) do nothing;
   end if;
 end loop;
 insert into public.system_updates(project_id,channel,body,mail_kind,mail_key)
 select p.id,'both',string_agg(u.body,E'\n' order by u.created_at),'weekly','weekly-'||p.id||current_date
 from public.system_projects p join public.system_updates u on u.project_id=p.id
 where not p.demo and p.step in (2,3) and u.channel='portal' and u.created_at>now()-interval '7 days'
 and u.body in ('Onboarding started.','Build in progress.')
 and not exists(select from public.system_updates recent where recent.project_id=p.id and recent.channel in ('both','email') and recent.created_at>now()-interval '7 days')
 group by p.id on conflict(mail_key) do nothing;
end $$;
revoke all on function public.system_email_cadence() from public,anon,authenticated;
select cron.schedule('system-customer-followups','0 16 * * 1-5','select public.system_email_cadence()');
alter table public.system_documents add column push_amount_cents integer, add column push_sent_at timestamptz,
 add column push_retry_at timestamptz not null default now();
create index system_payment_push_pending on public.system_documents(push_retry_at) where push_amount_cents is not null and push_sent_at is null;
select cron.schedule('system-payment-push','* * * * *',$job$
 select net.http_post(url:='https://uybcjtigyujoyrunecto.supabase.co/functions/v1/storefront-email?push=1',
 headers:=jsonb_build_object('Authorization','Bearer '||s.decrypted_secret),body:='{}'::jsonb)
 from vault.decrypted_secrets s where s.name='storefront_email_worker' and exists(
 select from public.system_documents where push_amount_cents is not null and push_sent_at is null and push_retry_at<=now())
$job$);
commit;

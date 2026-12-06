begin;
create table public.system_maintenance_requests(
 id uuid primary key, project_id uuid not null references public.system_projects(id),
 category text not null check(category in ('Page or link','Mobile layout','Contact form or notifications','Checkout or payments','Portal or sign-in','Domain or website offline','Content update','Other issue')),
 description text not null check(length(trim(description)) between 1 and 4000),
 status text not null default 'Open' check(status in ('Open','In progress','Resolved')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 push_sent_at timestamptz,push_retry_at timestamptz not null default now()
);
create index maintenance_by_project on public.system_maintenance_requests(project_id,created_at desc);
create index maintenance_push_pending on public.system_maintenance_requests(push_retry_at) where push_sent_at is null;
alter table public.system_maintenance_requests enable row level security;
revoke all on public.system_maintenance_requests from public,anon,authenticated;
grant select(id,project_id,category,description,status,created_at,updated_at) on public.system_maintenance_requests to authenticated;
grant all on public.system_maintenance_requests to service_role;
create policy maintenance_reader on public.system_maintenance_requests for select to authenticated using(exists(select from public.system_projects p where p.id=project_id));
create function public.system_request_maintenance(project uuid,issue text,details text,request_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.system_projects p join public.store_orders o on o.id=p.order_id where p.id=project and o.customer_id=auth.uid()) then raise insufficient_privilege; end if;
 insert into public.system_maintenance_requests(id,project_id,category,description) values(request_id,project,issue,trim(details)) on conflict(id) do nothing;
end $$;
create function public.system_maintenance_status(request_id uuid,previous text,next_status text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if public.is_admin() is not true then raise insufficient_privilege; end if;
 update public.system_maintenance_requests set status=next_status,updated_at=now() where id=request_id and status=previous;
 if not found then raise exception 'Request changed. Refresh the queue.'; end if;
end $$;
revoke all on function public.system_request_maintenance(uuid,text,text,uuid),public.system_maintenance_status(uuid,text,text) from public,anon;
grant execute on function public.system_request_maintenance(uuid,text,text,uuid),public.system_maintenance_status(uuid,text,text) to authenticated;
select cron.schedule('maintenance-request-push','* * * * *',$job$
 select net.http_post(url:='https://uybcjtigyujoyrunecto.supabase.co/functions/v1/storefront-email?maintenance=1',
 headers:=jsonb_build_object('Authorization','Bearer '||s.decrypted_secret),body:='{}'::jsonb)
 from vault.decrypted_secrets s where s.name='storefront_email_worker' and exists(select from public.system_maintenance_requests where push_sent_at is null and push_retry_at<=now())
$job$);
commit;

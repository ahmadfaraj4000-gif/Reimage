begin;
alter table public.system_projects add column archived_at timestamptz, add column project_deleted_at timestamptz;
alter table public.store_orders add column project_deleted_at timestamptz;
create index system_project_archive_page on public.system_projects(archived_at desc,id) where archived_at is not null and project_deleted_at is null;
create policy hide_removed_trackers on public.system_projects as restrictive for select to authenticated using(project_deleted_at is null);
create function public.system_manage_project(project uuid,operation text,expected_archive timestamptz) returns void
language plpgsql security definer set search_path='' as $$
declare item public.system_projects;
begin
 if public.is_admin() is not true then raise insufficient_privilege; end if;
 select * into strict item from public.system_projects where id=project and project_deleted_at is null for update;
 if item.archived_at is distinct from expected_archive then raise exception 'Project changed. Refresh and try again.'; end if;
 if operation='archive' and item.archived_at is null then update public.system_projects set archived_at=now() where id=project;
 elsif operation='restore' and item.archived_at is not null then update public.system_projects set archived_at=null where id=project;
 elsif operation='delete' then
   delete from public.system_maintenance_requests where project_id=project;
   delete from public.system_updates where project_id=project;
   if item.order_id is null then delete from public.system_projects where id=project;
   else
     -- Stripe webhook retries and recurring invoices still resolve the original financial identifiers.
     update public.store_orders set project_deleted_at=now() where id=item.order_id;
     update public.system_projects set project_deleted_at=now(),archived_at=null,title='Billing record',
       preview_url=null,live_url=null,waiting_since=null,follow_up_due=false where id=project;
   end if;
 else raise exception 'Invalid project action'; end if;
end $$;
revoke all on function public.system_manage_project(uuid,text,timestamptz) from public,anon;
grant execute on function public.system_manage_project(uuid,text,timestamptz) to authenticated;
alter function public.system_project_action(uuid,int,text,text,text,text,uuid) rename to system_project_action_internal;
revoke all on function public.system_project_action_internal(uuid,int,text,text,text,text,uuid) from public,anon,authenticated;
create function public.system_project_action(project uuid,expected int,action text,message text default '',link text default '',delivery text default 'portal',request_id uuid default gen_random_uuid())
returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.system_projects where id=project and project_deleted_at is null for update;
 if not found then raise exception 'Project unavailable'; end if;
 perform public.system_project_action_internal(project,expected,action,message,link,delivery,request_id);
end $$;
revoke all on function public.system_project_action(uuid,int,text,text,text,text,uuid) from public,anon;
grant execute on function public.system_project_action(uuid,int,text,text,text,text,uuid) to authenticated;
create function public.system_require_active_request_project() returns trigger language plpgsql set search_path='' as $$
begin
 perform 1 from public.system_projects where id=new.project_id and project_deleted_at is null for share;
 if not found then raise exception 'Project unavailable'; end if;
 return new;
end $$;
create trigger maintenance_available_project before insert on public.system_maintenance_requests for each row execute function public.system_require_active_request_project();
commit;

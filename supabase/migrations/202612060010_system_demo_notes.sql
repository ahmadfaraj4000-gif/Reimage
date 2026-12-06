begin;
alter table public.system_documents add column delivery_id uuid;
create table public.system_demo_notes(
 id uuid primary key, demo_id uuid not null references public.system_updates(id) on delete cascade,
 project_id uuid not null references public.system_projects(id) on delete cascade,
 author_id uuid not null, body text not null check(length(trim(body)) between 1 and 2000),
 created_at timestamptz not null default now()
);
create index system_demo_notes_project on public.system_demo_notes(project_id,demo_id,created_at);
alter table public.system_demo_notes enable row level security;
grant select on public.system_demo_notes to authenticated;
revoke insert,update,delete on public.system_demo_notes from authenticated,anon;
create policy read_demo_notes on public.system_demo_notes for select to authenticated using(exists(select from public.system_projects p where p.id=project_id));
create function public.system_leave_demo_note(project uuid,demo_event uuid,note text,request_id uuid,request_changes boolean default false) returns void
language plpgsql security definer set search_path='' as $$
declare p public.system_projects;
begin
 select * into strict p from public.system_projects where id=project for update;
 if not exists(select from public.system_projects p join public.store_orders o on o.id=p.order_id
 join public.system_updates u on u.project_id=p.id where p.id=project and u.id=demo_event and o.customer_id=auth.uid()
 and (u.mail_kind in ('review','demo_payment') or u.body ~ ' ready for customer review[.] https://'))
 then raise insufficient_privilege; end if;
 if exists(select from public.system_demo_notes where id=request_id and author_id=auth.uid()) then return; end if;
 if request_changes then
   if p.step<>4 or demo_event is distinct from (select id from public.system_updates where project_id=project and (mail_kind in ('review','demo_payment') or body ~ ' ready for customer review[.] https://') order by created_at desc limit 1) then raise exception 'The current review changed. Refresh the project.'; end if;
   perform public.system_project_action(project,4,'revise:'||p.review_path[p.approved_reviews+1],note);
 end if;
 insert into public.system_demo_notes(id,project_id,demo_id,author_id,body) values(request_id,project,demo_event,auth.uid(),trim(note)) on conflict(id) do nothing;
end $$;
revoke all on function public.system_leave_demo_note(uuid,uuid,text,uuid,boolean) from public,anon;
grant execute on function public.system_leave_demo_note(uuid,uuid,text,uuid,boolean) to authenticated;
create function public.system_send_demo(project uuid,expected int,phase text,link text,note text,request_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if public.is_admin() is not true then raise insufficient_privilege; end if;
 perform 1 from public.system_projects where id=project for update;
 if exists(select from public.system_updates where id=request_id and project_id=project) then return; end if;
 perform public.system_project_action(project,expected,'review:'||phase,note,link,'both',request_id);
 update public.system_updates set body=body||case when trim(note)='' then '' else E'\n'||trim(note) end,
 repo_url=case when link ~ '^https://github[.]com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/?$' then link end
 where id=request_id and project_id=project;
end $$;
revoke all on function public.system_send_demo(uuid,int,text,text,text,uuid) from public,anon;
grant execute on function public.system_send_demo(uuid,int,text,text,text,uuid) to authenticated;
commit;

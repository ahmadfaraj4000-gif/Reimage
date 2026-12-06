create or replace function public.system_leave_demo_note(project uuid,demo_event uuid,note text,request_id uuid,request_changes boolean default false) returns void
language plpgsql security definer set search_path='' as $$
declare current_project public.system_projects;
begin
 select * into strict current_project from public.system_projects where id=project for update;
 if not exists(select from public.system_projects p join public.store_orders o on o.id=p.order_id
 join public.system_updates u on u.project_id=p.id where p.id=project and u.id=demo_event and o.customer_id=auth.uid()
 and (u.mail_kind in ('review','demo_payment') or u.body ~ ' ready for customer review[.] https://'))
 then raise insufficient_privilege; end if;
 if exists(select from public.system_demo_notes where id=request_id and author_id=auth.uid()) then return; end if;
 if request_changes then
   if current_project.step<>4 or demo_event is distinct from (select id from public.system_updates where project_id=project and (mail_kind in ('review','demo_payment') or body ~ ' ready for customer review[.] https://') order by created_at desc limit 1) then raise exception 'The current review changed. Refresh the project.'; end if;
   perform public.system_project_action(project,4,'revise:'||current_project.review_path[current_project.approved_reviews+1],note);
 end if;
 insert into public.system_demo_notes(id,project_id,demo_id,author_id,body) values(request_id,project,demo_event,auth.uid(),trim(note)) on conflict(id) do nothing;
end $$;

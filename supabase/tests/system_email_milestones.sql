-- Exercise the production tracker RPC without dispatching email or recording any sales.
begin;
do $$
declare tier text; plan text; oid uuid; pid uuid; buyer uuid; p public.system_projects; phase text;
 blocked boolean; request uuid;
begin
 buyer:=gen_random_uuid();
 insert into auth.users(id,email,email_confirmed_at) values(buyer,'system-qa@example.invalid',now());
 foreach tier in array array['foundation','business-hub','operations'] loop
  foreach plan in array array['40-60','40-30-30','full'] loop
   insert into public.store_orders(checkout_id,buyer_name,email,offer,title,stages,amount_paid,checkout_authorization)
   values(gen_random_uuid()::text,'Fixture','system-qa@example.invalid',tier,tier,array['System project tracker'],0,
     jsonb_build_object('system_terms','split-v4','setup_plan',plan,'email_sequence','milestones-v1')) returning id into oid;
   if exists(select from public.store_email_queue where order_id=oid) then raise exception 'Duplicate purchase email'; end if;
   insert into public.system_projects(order_id,title,setup_cents,balance_cents,setup_plan,paid_at)
   values(oid,tier,10000,case when plan='full' then 0 else 6000 end,plan,case when plan='full' then now() end) returning id into pid;
   perform set_config('request.jwt.claims','{"email":"reimagebs@gmail.com"}',true);
   perform public.system_project_action(pid,1,'start');
   perform public.system_project_action(pid,2,'build');
   loop
    select * into strict p from public.system_projects where id=pid;
    exit when p.step=6;
    phase:=p.review_path[p.approved_reviews+1];
    if p.step=3 then
     perform set_config('request.jwt.claims','{"email":"reimagebs@gmail.com"}',true);
     request:=gen_random_uuid();
     perform public.system_send_demo(pid,3,phase,'https://github.com/example/project','Please review the public-facing copy.',request);
     perform public.system_send_demo(pid,3,phase,'https://github.com/example/project','Please review the public-facing copy.',request);
     if (select count(*) from public.system_updates where id=request and channel='both' and repo_url='https://github.com/example/project')<>1 then raise exception 'Demo email missing'; end if;
     perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer,'email','system-qa@example.invalid')::text,true);
     perform public.system_leave_demo_note(pid,request,'Please check the hours on this demo.',gen_random_uuid(),false);
     if not exists(select from public.system_demo_notes where demo_id=request and author_id=buyer) then raise exception 'Missing demo note'; end if;
    elsif p.step=4 then
     perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer,'email','system-qa@example.invalid')::text,true);
     perform public.system_project_action(pid,4,'approve:'||phase);
    elsif p.step=5 then
     perform set_config('request.jwt.claims','{"email":"reimagebs@gmail.com"}',true);
     blocked:=false;
     begin
      perform public.system_project_action(pid,5,'practice_pay');
     exception when raise_exception then blocked:=true; end;
     if not blocked then raise exception 'Admin bypassed payment gate'; end if;
     blocked:=false;
     begin
       update public.system_projects set step=6,paid_at=now() where id=pid;
     exception when raise_exception then blocked:=true; end;
     if not blocked then raise exception 'Unverified transition accepted'; end if;
     if plan='full' then raise exception 'Prepaid order received payment request'; end if;
     if plan='40-30-30' and p.midpoint_paid_at is null then
      if not exists(select from public.system_updates where project_id=pid and mail_kind='demo_payment') then raise exception 'Midpoint email missing'; end if;
      request:=gen_random_uuid();
      update public.system_projects set midpoint_invoice_id=request::text where id=pid;
      insert into public.system_documents(order_id,kind,title,reference,html) values(oid,'invoice','Second payment invoice',request::text,'Fixture');
      update public.system_projects set midpoint_paid_at=now(),step=3 where id=pid;
     else
      if not exists(select from public.system_updates where project_id=pid and mail_kind='payment') then raise exception 'Final payment email missing'; end if;
      request:=gen_random_uuid();
      update public.system_projects set invoice_id=request::text where id=pid;
      insert into public.system_documents(order_id,kind,title,reference,html) values(oid,'invoice','Final payment invoice',request::text,'Fixture');
      update public.system_projects set paid_at=now(),step=6 where id=pid;
     end if;
    else raise exception 'Unexpected step'; end if;
   end loop;
   update public.system_projects set step=7,launched_at=now() where id=pid;
   if (select count(*) from public.system_updates where project_id=pid and mail_kind='launch')<>1 then raise exception 'Launch notification missing'; end if;
  end loop;
 end loop;
end $$;
rollback;

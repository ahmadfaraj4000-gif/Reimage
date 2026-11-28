-- Rolled back, so fixtures never reach the mail worker.
begin;
do $$
declare id_ uuid; item text; steps text[]; expected int;
begin
  foreach item in array array['foundation','qr-stand','discover','discover-featured','discover-first'] loop
    steps:=case item when 'qr-stand' then array['Pending approval','Approved','Delivered'] else array['Pending approval','Approved','Complete'] end;
    insert into public.store_orders(checkout_id,buyer_name,email,offer,title,stages,amount_paid)
      values(gen_random_uuid()::text,'Fixture','test@example.invalid',item,item,steps,499) returning id into id_;
    update public.store_orders set stage=2 where id=id_;
    update public.store_orders set stage=3 where id=id_;
    update public.store_orders set stage=1 where id=id_;
    update public.store_orders set stage=2 where id=id_;
    expected:=case item when 'qr-stand' then 1 else 3 end;
    if (select count(*) from public.store_email_queue where order_id=id_)<>expected then raise exception 'Unexpected email count for %',item; end if;
  end loop;
end $$;
rollback;

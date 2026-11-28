-- Roll back every fixture. Exercise the same policies and RPCs as the two portals.
begin;
do $$
declare
  buyer uuid:=gen_random_uuid(); other_buyer uuid:=gen_random_uuid(); test_email text:=buyer::text||'@example.invalid';
  category uuid; order_key uuid; snapshot timestamptz; sub text:='verification-'||buyer::text;
begin
  if has_table_privilege('anon','public.store_orders','SELECT') or has_table_privilege('authenticated','public.store_orders','UPDATE')
  then raise exception 'Unexpected order privileges'; end if;
  select id into strict category from public.marketplace_categories where is_active limit 1;
  insert into auth.users(id,email,email_confirmed_at) values(buyer,test_email,now());
  perform public.store_sync_subscription(sub,2,'active',now()+interval '1 month',null);
  insert into public.store_orders(checkout_id,subscription_id,email,buyer_name,offer,title,stages,amount_paid,category_id,business_name,listing_url,listing_description,business_location)
  values(sub,sub,test_email,'Verification','discover-first','Discover First Pick',array['Pending approval','Approved','Listing preparation','First pick on Discover'],2999,category,'Verification','https://example.invalid','Verification only','Hartford')
  returning id,updated_at into order_key,snapshot;
  if not exists(select from public.store_orders where id=order_key and stage=1 and customer_id=buyer and subscription_status='active') then raise exception 'Initial account or order state incorrect'; end if;
  if exists(select from public.store_public_listings() where listing_id=order_key) then raise exception 'Premature listing'; end if;
  perform set_config('request.jwt.claims',json_build_object('sub',buyer,'email',test_email)::text,true);
  execute 'set local role authenticated';
  if not exists(select from public.store_orders where id=order_key) then raise exception 'Buyer cannot see own order'; end if;
  begin
    perform public.store_update_progress(order_key,snapshot,2,'');
    raise exception 'Buyer approved an order';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims',json_build_object('sub',other_buyer,'email','unrelated@example.invalid')::text,true);
  if exists(select from public.store_orders where id=order_key) then raise exception 'Another buyer can see order'; end if;
  perform set_config('request.jwt.claims',json_build_object('sub',buyer,'email','reimagebs@gmail.com')::text,true);
  perform public.store_update_progress(order_key,snapshot,2,'Approved');
  perform public.store_prepare_listing(order_key,null);
  execute 'reset role';
  if not exists(select from public.store_public_listings() where listing_id=order_key and tier='discover-first') then raise exception 'Approved listing missing'; end if;
  perform public.store_sync_subscription(sub,3,'canceled',now(),null);
  perform public.store_sync_subscription(sub,2,'active',now()+interval '1 month',null);
  if exists(select from public.store_public_listings() where listing_id=order_key) then raise exception 'Canceled listing was republished'; end if;
  if (select count(*) from public.store_history where order_id=order_key)<3 then raise exception 'Missing timeline'; end if;
end $$;
rollback;

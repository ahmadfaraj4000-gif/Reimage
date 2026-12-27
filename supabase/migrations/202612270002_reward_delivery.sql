begin;
-- Only a short-lived receipt survives an invitation. No contact data or Wallet keys.
create table rewards.deliveries(
  receipt uuid primary key,
  member_id uuid references rewards.members(owner_id) on delete cascade,
  expires timestamptz not null
);
create index reward_delivery_expiry on rewards.deliveries(expires);
create function public.reward_delivery(secret uuid,operation text,receipt_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare card jsonb; delivery rewards.deliveries;
begin
  if operation='pickup' then
    select * into delivery from rewards.deliveries where receipt=secret and expires>clock_timestamp();
    if not found then return null; end if;
    if delivery.member_id is null then
      return jsonb_build_object('serial','admin-test','credits',3,'test',true);
    end if;
    return public.reward_pass((select refresh_key from rewards.members where owner_id=delivery.member_id),'refresh');
  elsif operation='reserve' and receipt_id is not null then
    card:=public.reward_pass(secret,'consume');
    if card is null then return null; end if;
    delete from rewards.deliveries where expires<=now();
    insert into rewards.deliveries(receipt,member_id,expires)
      values(receipt_id,case when card->>'test'='true' then null else (card->>'serial')::uuid end,clock_timestamp()+interval '10 minutes');
    return card;
  end if;
  return null;
end $$;
revoke all on function public.reward_delivery(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.reward_delivery(uuid,text,uuid) to service_role;
commit;

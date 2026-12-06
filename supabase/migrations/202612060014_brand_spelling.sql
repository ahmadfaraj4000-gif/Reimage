begin;
-- Use the current installed definitions to preserve all later agreement and marketplace changes.
do $$
declare fn regprocedure; definition text;
begin
  for fn in select p.oid::regprocedure from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('issue_project_agreement','schedule_marketplace_feature')
  loop
    definition := pg_get_functiondef(fn);
    if definition like '%RE IMAGE%' then execute replace(definition,'RE IMAGE','Reimage'); end if;
  end loop;
end $$;
alter table public.marketplace_feature_slots alter column public_label set default 'Reimage Pick';
update public.marketplace_feature_slots set public_label='Reimage Pick' where public_label='RE IMAGE Pick';
commit;

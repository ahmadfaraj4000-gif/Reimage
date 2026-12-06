begin;
alter table public.system_discount_codes
  alter column offer drop not null,
  alter column setup_cents drop not null,
  add column discount_kind text,
  add column discount_units integer,
  add constraint valid_system_discount_rule check (
    (discount_kind is null and discount_units is null and offer is not null and setup_cents is not null)
    or (discount_kind is not null and discount_units is not null and offer is null and setup_cents is null and
      case discount_kind
        when 'dollars' then discount_units between 1 and 99900-167
        when 'percent' then discount_units between 1 and 9983
        when 'final' then discount_units between 167 and 99900-1
        else false end)
  );
grant insert(discount_kind,discount_units) on public.system_discount_codes to authenticated;
commit;

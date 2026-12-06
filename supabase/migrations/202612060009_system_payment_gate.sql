begin;
-- Only the verified Stripe settlement path creates a matching installment document.
create function public.system_require_collected_installment() returns trigger
language plpgsql set search_path='' as $$
declare midpoint boolean; expected_ref text; expected_title text;
begin
 if old.demo or old.step<>5 or old.step=new.step then return new; end if;
 midpoint:=old.setup_plan='40-30-30' and old.midpoint_paid_at is null;
 expected_ref:=case when midpoint then old.midpoint_invoice_id else old.invoice_id end;
 expected_title:=case when midpoint then 'Second payment invoice' else 'Final payment invoice' end;
 if (midpoint and (new.step<>3 or new.midpoint_paid_at is null)) or
    (not midpoint and (new.step<>6 or new.paid_at is null)) or
    not exists(select from public.system_documents where order_id=old.order_id and kind='invoice' and reference=expected_ref and title=expected_title)
 then raise exception 'Waiting for Stripe to verify this installment.'; end if;
 return new;
end $$;
create trigger system_require_collected_installment before update of step on public.system_projects for each row execute function public.system_require_collected_installment();
commit;

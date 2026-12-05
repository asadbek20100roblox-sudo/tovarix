-- The legacy repayment RPC has no branch argument. Reject ambiguous cash drawer
-- attribution; callers with multiple open shifts must use repay_debt_at_store.
create or replace function public.record_debt_payment(
  p_business uuid,p_request uuid,p_debt uuid,p_amount bigint,p_note text,p_method text
)
returns uuid language plpgsql security invoker set search_path='' as $$
begin
  if p_method='cash' and (
    select count(*) from public.shifts
    where business_id=p_business and operator_id=auth.uid() and closed_at is null
      and commerce_private.in_store(business_id,store_id)
  )>1 then
    raise exception 'branch required for cash repayment; use repay_debt_at_store';
  end if;
  return commerce_private.record_debt_payment(p_business,p_request,p_debt,p_amount,p_note,p_method);
end
$$;
revoke all on function public.record_debt_payment(uuid,uuid,uuid,bigint,text,text) from public,anon;
grant execute on function public.record_debt_payment(uuid,uuid,uuid,bigint,text,text) to authenticated;

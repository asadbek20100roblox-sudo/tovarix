-- A plan is scheduling metadata, never a ledger posting. A due-date change
-- invalidates the displayed schedule until the operator agrees on a new one.
alter table commerce_private.customer_debts add column instalments jsonb;

create function commerce_private.instalment_plan(p_business uuid,p_debt uuid,p_plan jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  account commerce_private.customer_debts;
  balance bigint;
  parts int;
  today date := (now() at time zone 'Asia/Tashkent')::date;
  result jsonb;
begin
  if auth.uid() is null or not commerce_private.debt_allowed(p_business)
     or not commerce_private.has_feature(p_business,'smart_qarz') then
    raise exception 'permission denied' using errcode='42501';
  end if;
  select d.* into account from commerce_private.customer_debts d
    join public.contacts c on c.business_id=d.business_id and c.id=d.customer_id and c.kind='customer'
    where d.business_id=p_business and d.id=p_debt and d.cancelled_at is null for update of d;
  if not found then raise exception 'permission denied' using errcode='42501'; end if;
  if p_plan is null then return account.instalments; end if;
  parts:=(p_plan->>'count')::int;
  select sum(case kind when 'opening' then amount when 'refund' then 0 else -amount end)
    into balance from commerce_private.debt_entries where business_id=p_business and debt_id=p_debt;
  if parts is null or parts not between 2 and 12 or balance is null or balance<parts
    or account.due_on-today<parts-1 or balance is distinct from (p_plan->>'balance')::bigint
    or today is distinct from (p_plan->>'start')::date or account.due_on is distinct from (p_plan->>'due')::date then
    raise exception 'schedule changed' using errcode='22023';
  end if;
  result:=jsonb_build_object('start',today,'due',account.due_on,'balance',balance,'count',parts);
  if result=account.instalments then return result; end if;
  if account.instalments is distinct from nullif(p_plan->'previous','null'::jsonb) then
    raise exception 'schedule changed' using errcode='22023';
  end if;
  update commerce_private.customer_debts set instalments=result where id=p_debt and business_id=p_business;
  insert into public.audit_log(business_id,actor_id,action,detail)
    values(p_business,auth.uid(),'debt.schedule',jsonb_build_object('debt',p_debt,'schedule',result));
  return result;
end $$;

create function public.instalment_plan(p_business uuid,p_debt uuid,p_plan jsonb)
returns jsonb language sql security invoker set search_path=''
return commerce_private.instalment_plan(p_business,p_debt,p_plan);
revoke all on function public.instalment_plan(uuid,uuid,jsonb),commerce_private.instalment_plan(uuid,uuid,jsonb) from public,anon;
grant execute on function public.instalment_plan(uuid,uuid,jsonb),commerce_private.instalment_plan(uuid,uuid,jsonb) to authenticated;

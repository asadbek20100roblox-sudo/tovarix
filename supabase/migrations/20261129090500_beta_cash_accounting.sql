-- Cash expenses and settled purchases share the existing accounting tables and debt ledger.
alter table public.expenses add column payment_method text check(payment_method in ('cash','card','transfer')),
 add column shift_id uuid references public.shifts(id);
create index expense_shift on public.expenses(shift_id) where shift_id is not null;
-- Historical expenses remain unattributed: never guess which drawer funded them.
create table commerce_private.beta_operation_requests (
 business_id uuid not null references public.businesses(id),request_id uuid not null,
 actor_id uuid not null references auth.users(id),payload jsonb not null,result uuid not null,
 primary key(business_id,request_id)
);
alter table commerce_private.beta_operation_requests enable row level security;
revoke all on commerce_private.beta_operation_requests from public,anon,authenticated;

create function commerce_private.purchase_settled(p_business uuid,p_store uuid,p_request uuid,p_supplier uuid,p_reference text,p_lines jsonb,p_due date,p_paid bigint,p_method text)
returns uuid language plpgsql security definer set search_path='' as $$
declare prior commerce_private.beta_operation_requests; payload jsonb; debt uuid; amount bigint; payment uuid; shift uuid;
begin
 if not commerce_private.can_access(p_business,'inventory') or not commerce_private.can_access(p_business,'supplier')
   or not commerce_private.debt_allowed(p_business) or not commerce_private.in_store(p_business,p_store)
   or not commerce_private.has_feature(p_business,'purchases') then raise exception 'permission denied' using errcode='42501'; end if;
 if p_request is null or p_paid is null or p_paid<0 or p_method is null or p_method not in ('cash','card','transfer')
   or jsonb_typeof(p_lines) is distinct from 'array' then raise exception 'invalid payment'; end if;
 select sum(total) into amount from jsonb_to_recordset(p_lines) as line(total bigint);
 if amount is null or p_paid>amount then raise exception 'payment exceeds purchase'; end if;
 payload:=jsonb_build_array('purchase',p_store,p_supplier,p_reference,p_lines,p_due,p_paid,p_method);
 perform pg_advisory_xact_lock(hashtextextended('beta:'||p_business::text||p_request::text,0));
 select * into prior from commerce_private.beta_operation_requests where business_id=p_business and request_id=p_request;
 if found then
   if prior.actor_id<>auth.uid() or prior.payload<>payload then raise exception 'request mismatch'; end if;
   return prior.result;
 end if;
 debt:=commerce_private.purchase_on_account(p_business,p_store,p_request,p_supplier,p_reference,p_lines,p_due);
 if p_paid>0 then
   -- Payment and receipt commit or roll back together. Replays return above before generating an ID.
   select id into shift from public.shifts where business_id=p_business and store_id=p_store
     and operator_id=auth.uid() and closed_at is null for share;
   if p_method='cash' and shift is null then raise exception 'open shift required for cash purchase'; end if;
   payment:=gen_random_uuid();
   perform commerce_private.record_debt_payment(p_business,payment,debt,p_paid,'Purchase payment',p_method);
   update commerce_private.debt_entries set shift_id=shift where business_id=p_business and request_id=payment;
 end if;
 insert into commerce_private.beta_operation_requests values(p_business,p_request,auth.uid(),payload,debt);
 return debt;
end
$$;
create function public.purchase_settled(p_business uuid,p_store uuid,p_request uuid,p_supplier uuid,p_reference text,p_lines jsonb,p_due date,p_paid bigint,p_method text)
returns uuid language sql security invoker set search_path=''
return commerce_private.purchase_settled(p_business,p_store,p_request,p_supplier,p_reference,p_lines,p_due,p_paid,p_method);
revoke all on function public.purchase_settled(uuid,uuid,uuid,uuid,text,jsonb,date,bigint,text),
 commerce_private.purchase_settled(uuid,uuid,uuid,uuid,text,jsonb,date,bigint,text) from public,anon;
grant execute on function public.purchase_settled(uuid,uuid,uuid,uuid,text,jsonb,date,bigint,text),
 commerce_private.purchase_settled(uuid,uuid,uuid,uuid,text,jsonb,date,bigint,text) to authenticated;

create function commerce_private.expense_paid(p_business uuid,p_store uuid,p_request uuid,p_amount bigint,p_description text,p_method text)
returns uuid language plpgsql security definer set search_path='' as $$
declare prior commerce_private.beta_operation_requests; payload jsonb; result uuid; shift uuid;
begin
 if not commerce_private.can_access(p_business,'read')
   or not exists(select 1 from public.businesses where id=p_business and owner_id=auth.uid())
   or not commerce_private.in_store(p_business,p_store) then raise exception 'permission denied' using errcode='42501'; end if;
 if not commerce_private.has_feature(p_business,'expenses') then raise exception 'plan feature unavailable'; end if;
 if p_request is null or p_method is null or p_method not in ('cash','card','transfer') then raise exception 'invalid payment'; end if;
 payload:=jsonb_build_array('expense',p_store,p_amount,p_description,p_method);
 perform pg_advisory_xact_lock(hashtextextended('beta:'||p_business::text||p_request::text,0));
 select * into prior from commerce_private.beta_operation_requests where business_id=p_business and request_id=p_request;
 if found then
   if prior.actor_id<>auth.uid() or prior.payload<>payload then raise exception 'request mismatch'; end if;
   return prior.result;
 end if;
 select id into shift from public.shifts where business_id=p_business and store_id=p_store
   and operator_id=auth.uid() and closed_at is null for share;
 if p_method='cash' and shift is null then raise exception 'open shift required for cash expense'; end if;
 result:=commerce_private.record_expense(p_business,p_store,p_amount,p_description);
 update public.expenses set payment_method=p_method,shift_id=shift where id=result;
 insert into public.audit_log(business_id,actor_id,action,detail) values(p_business,auth.uid(),'expense.paid',
   jsonb_build_object('expense',result,'request',p_request,'method',p_method,'shift',shift));
 insert into commerce_private.beta_operation_requests values(p_business,p_request,auth.uid(),payload,result);
 return result;
end
$$;
create function public.expense_paid(p_business uuid,p_store uuid,p_request uuid,p_amount bigint,p_description text,p_method text)
returns uuid language sql security invoker set search_path=''
return commerce_private.expense_paid(p_business,p_store,p_request,p_amount,p_description,p_method);
revoke all on function public.expense_paid(uuid,uuid,uuid,bigint,text,text),
 commerce_private.expense_paid(uuid,uuid,uuid,bigint,text,text) from public,anon;
grant execute on function public.expense_paid(uuid,uuid,uuid,bigint,text,text),
 commerce_private.expense_paid(uuid,uuid,uuid,bigint,text,text) to authenticated;

-- Lock the shift until the repayment commits, so closing cannot omit an in-flight payment.
create or replace function commerce_private.record_debt_payment(p_business uuid,p_request uuid,p_debt uuid,p_amount bigint,p_note text,p_method text)
returns uuid language plpgsql security definer set search_path='' as $$
declare account uuid; prev text; v_shift uuid;
begin
 if p_method is null or p_method not in ('cash','card','transfer') or p_debt is null then raise exception 'invalid payment method'; end if;
 account:=commerce_private.write_debt(p_business,p_request,p_amount,p_note,null,null,p_debt);
 select payment_method into prev from commerce_private.debt_entries where business_id=p_business and request_id=p_request for update;
 if prev is not null and prev<>p_method then raise exception 'request mismatch'; end if;
 if prev is null then
   select id into v_shift from public.shifts where business_id=p_business and operator_id=auth.uid() and closed_at is null
     and commerce_private.in_store(business_id,store_id) order by opened_at desc,id limit 1 for share;
   if v_shift is null and p_method='cash' then raise exception 'open shift required for cash repayment'; end if;
   update commerce_private.debt_entries set payment_method=p_method,shift_id=v_shift where business_id=p_business and request_id=p_request;
 end if;
 return account;
end
$$;

create or replace function commerce_private.shift_debt_cash(p_shift uuid)
returns bigint language sql stable security definer set search_path='' as $$
 select coalesce((select sum(case when c.kind='supplier' then -e.amount
   when e.kind='repayment' then e.amount else -e.amount end)
 from commerce_private.debt_entries e join commerce_private.customer_debts d on d.id=e.debt_id and d.business_id=e.business_id
 join public.contacts c on c.id=d.customer_id and c.business_id=d.business_id
 where e.shift_id=p_shift and e.payment_method='cash' and e.kind in ('repayment','refund')),0)::bigint
 - coalesce((select sum(amount) from public.expenses where shift_id=p_shift and payment_method='cash'),0)::bigint
$$;

-- Keep the legacy RPC compatible while enforcing account/session revocation too.
create or replace function commerce_private.record_expense(p_business uuid,p_store uuid,p_amount bigint,p_description text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  if not commerce_private.can_access(p_business,'read') or not commerce_private.in_store(p_business,p_store)
    or not exists(select 1 from public.businesses where id=p_business and owner_id=auth.uid()) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if not commerce_private.has_feature(p_business,'expenses') then raise exception 'plan feature unavailable'; end if;
  insert into public.expenses(business_id,store_id,author_id,amount,description)
    values(p_business,p_store,auth.uid(),p_amount,trim(p_description)) returning id into v_id;
  insert into public.audit_log(business_id,actor_id,action,detail)
    values(p_business,auth.uid(),'expense.record',jsonb_build_object('expense',v_id,'amount',p_amount,'store',p_store));
  return v_id;
end
$$;


-- The selected branch, not the operator's most recently opened drawer, owns a repayment.
create function commerce_private.repay_debt_at_store(p_business uuid,p_store uuid,p_request uuid,p_debt uuid,p_amount bigint,p_note text,p_method text)
returns uuid language plpgsql security definer set search_path='' as $$
declare prior commerce_private.beta_operation_requests; payload jsonb; shift uuid; result uuid;
begin
 if not commerce_private.debt_allowed(p_business) or not commerce_private.in_store(p_business,p_store)
   or not exists(select 1 from public.stores where business_id=p_business and id=p_store) then
   raise exception 'permission denied' using errcode='42501'; end if;
 if p_request is null or p_method is null or p_method not in ('cash','card','transfer') then raise exception 'invalid payment'; end if;
 payload:=jsonb_build_array('debtpayment',p_store,p_debt,p_amount,p_note,p_method);
 perform pg_advisory_xact_lock(hashtextextended('beta:'||p_business::text||p_request::text,0));
 select * into prior from commerce_private.beta_operation_requests where business_id=p_business and request_id=p_request;
 if found then
   if prior.actor_id<>auth.uid() or prior.payload<>payload then raise exception 'request mismatch'; end if;
   -- Revalidate supplier authority on replay as well.
   if not exists(select 1 from commerce_private.customer_debts d join public.contacts c on c.id=d.customer_id
     where d.id=p_debt and d.business_id=p_business and (c.kind='customer' or commerce_private.can_access(p_business,'supplier')))
     then raise exception 'permission denied' using errcode='42501'; end if;
   return prior.result;
 end if;
 if exists(select 1 from commerce_private.debt_entries where business_id=p_business and request_id=p_request)
   then raise exception 'request already used'; end if;
 select id into shift from public.shifts where business_id=p_business and store_id=p_store and operator_id=auth.uid()
   and closed_at is null for share;
 if p_method='cash' and shift is null then raise exception 'open shift required for cash repayment'; end if;
 result:=commerce_private.record_debt_payment(p_business,p_request,p_debt,p_amount,p_note,p_method);
 update commerce_private.debt_entries set shift_id=shift where business_id=p_business and request_id=p_request;
 insert into commerce_private.beta_operation_requests values(p_business,p_request,auth.uid(),payload,result);
 return result;
end
$$;
create function public.repay_debt_at_store(p_business uuid,p_store uuid,p_request uuid,p_debt uuid,p_amount bigint,p_note text,p_method text)
returns uuid language sql security invoker set search_path=''
return commerce_private.repay_debt_at_store(p_business,p_store,p_request,p_debt,p_amount,p_note,p_method);
revoke all on function public.repay_debt_at_store(uuid,uuid,uuid,uuid,bigint,text,text),
 commerce_private.repay_debt_at_store(uuid,uuid,uuid,uuid,bigint,text,text) from public,anon;
grant execute on function public.repay_debt_at_store(uuid,uuid,uuid,uuid,bigint,text,text),
 commerce_private.repay_debt_at_store(uuid,uuid,uuid,uuid,bigint,text,text) to authenticated;

alter table commerce_private.customer_debts add column purchase_ids uuid[];
create table commerce_private.purchase_requests (
 business_id uuid not null references public.businesses(id),request_id uuid not null,
 actor_id uuid not null references auth.users(id),payload jsonb not null,debt_id uuid,
 primary key(business_id,request_id)
);
alter table commerce_private.purchase_requests enable row level security;
revoke all on commerce_private.purchase_requests from public,anon,authenticated;
create function commerce_private.purchase_on_account(p_business uuid,p_store uuid,p_request uuid,p_supplier uuid,p_reference text,p_lines jsonb,p_due date)
returns uuid language plpgsql security definer set search_path='' as $$
declare prior commerce_private.purchase_requests; ids uuid[]; debt uuid; amount bigint; payload jsonb;
begin
 if not commerce_private.can_access(p_business,'inventory') or not commerce_private.can_access(p_business,'supplier')
   or not commerce_private.debt_allowed(p_business) or not commerce_private.in_store(p_business,p_store)
   or not commerce_private.has_feature(p_business,'purchases') then raise exception 'permission denied' using errcode='42501'; end if;
 if p_request is null or p_supplier is null or p_due is null or not isfinite(p_due) then raise exception 'invalid payable'; end if;
 if jsonb_typeof(p_lines) is distinct from 'array' then raise exception 'invalid lines'; end if;
 if jsonb_array_length(p_lines) not between 1 and 100 then raise exception 'invalid lines'; end if;
 if not exists(select 1 from public.contacts where id=p_supplier and business_id=p_business and kind='supplier') then raise exception 'supplier unavailable'; end if;
 payload:=jsonb_build_array(p_store,p_supplier,p_reference,p_lines,p_due);
 perform pg_advisory_xact_lock(hashtextextended('purchase:'||p_business::text||p_request::text,0));
 select * into prior from commerce_private.purchase_requests where business_id=p_business and request_id=p_request;
 if found then
   if prior.actor_id<>auth.uid() or prior.payload<>payload then raise exception 'request mismatch'; end if;
   return prior.debt_id;
 end if;
 select sum(total) into amount from jsonb_to_recordset(p_lines) as line(total bigint);
 if amount is null or amount not between 1 and 1000000000000 then raise exception 'invalid total'; end if;
 ids:=public.receive_purchase_batch(p_business,p_store,p_supplier,p_reference,p_lines);
 debt:=commerce_private.write_debt(p_business,p_request,amount,'Purchase: '||left(p_reference,120),p_supplier,p_due,null);
 update commerce_private.customer_debts set purchase_ids=ids where id=debt;
 insert into commerce_private.purchase_requests values(p_business,p_request,auth.uid(),payload,debt);
 return debt;
end
$$;
create function public.purchase_on_account(p_business uuid,p_store uuid,p_request uuid,p_supplier uuid,p_reference text,p_lines jsonb,p_due date)
returns uuid language sql security invoker set search_path=''
return commerce_private.purchase_on_account(p_business,p_store,p_request,p_supplier,p_reference,p_lines,p_due);
revoke all on function public.purchase_on_account(uuid,uuid,uuid,uuid,text,jsonb,date),
 commerce_private.purchase_on_account(uuid,uuid,uuid,uuid,text,jsonb,date) from public,anon;
grant execute on function public.purchase_on_account(uuid,uuid,uuid,uuid,text,jsonb,date),
 commerce_private.purchase_on_account(uuid,uuid,uuid,uuid,text,jsonb,date) to authenticated;

-- Supplier repayments are cash outflows. Customer repayments are inflows.
create or replace function commerce_private.shift_debt_cash(p_shift uuid)
returns bigint language sql stable security definer set search_path='' as $$
 select coalesce(sum(case when c.kind='supplier' then -e.amount
   when e.kind='repayment' then e.amount else -e.amount end),0)::bigint
 from commerce_private.debt_entries e join commerce_private.customer_debts d on d.id=e.debt_id and d.business_id=e.business_id
 join public.contacts c on c.id=d.customer_id and c.business_id=d.business_id
 where e.shift_id=p_shift and e.payment_method='cash' and e.kind in ('repayment','refund')
$$;

create or replace function commerce_private.debt_book(p_business uuid,p_kind text,p_search text,p_status text,p_sort text,p_offset int,
 p_from date,p_until date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; today date := (now() at time zone 'Asia/Tashkent')::date;
  term text:=lower(left(trim(coalesce(p_search,'')),100));
  smart boolean;
begin
  if not commerce_private.debt_allowed(p_business) or (p_kind='supplier' and not commerce_private.can_access(p_business,'supplier')) then
    raise exception 'permission denied' using errcode='42501'; end if;
  if p_kind is null or p_kind not in ('customer','supplier') or p_status is null or p_status not in ('all','overdue','today','active','paid','partial','cancelled')
    or p_sort is null or p_offset is null or p_sort not in ('due','balance','newest') or p_offset not between 0 and 100000
    or p_from is null or p_until is null or p_until-p_from not between 0 and 366 then raise exception 'invalid filters'; end if;
  smart:=commerce_private.has_feature(p_business,'smart_qarz');
  with records as (
    select d.id,d.due_on,d.original_due_on,d.created_at,d.cancelled_at,d.sale_id,c.id contact_id,c.name,c.phone,
      sum(e.amount) filter(where e.kind='opening') opened,
      coalesce(sum(e.amount) filter(where e.kind='repayment'),0) repaid,
      coalesce(sum(e.amount) filter(where e.kind='reversal'),0) reversed,
      (max(e.created_at) filter(where e.kind='repayment') at time zone 'Asia/Tashkent')::date settled_on,
      coalesce(sum(e.amount) filter(where e.kind='repayment' and
        e.created_at>=p_from::timestamp at time zone 'Asia/Tashkent' and e.created_at<(p_until+1)::timestamp at time zone 'Asia/Tashkent'),0) period_repaid
    from commerce_private.customer_debts d join public.contacts c on c.id=d.customer_id and c.business_id=d.business_id
    join commerce_private.debt_entries e on e.business_id=d.business_id and e.debt_id=d.id
    where d.business_id=p_business and c.kind=p_kind group by d.id,c.id
  ), balances as materialized (
    select *, (case when cancelled_at is null then opened-repaid-reversed else 0 end)::bigint balance, due_on-today days from records
  ), risk_history as (
    select contact_id,count(*) samples,count(*) filter(where settled_on>original_due_on) late
    from balances where smart and p_kind='customer' and cancelled_at is null and balance=0 and reversed=0 and settled_on>=today-365
    group by contact_id having count(*)>=3
  ), page as (
    select id,due_on,created_at,cancelled_at,sale_id,name,phone,opened,repaid,reversed,balance,days,
      (select string_agg(distinct p.reference,', ' order by p.reference) from public.purchases p
       where p.business_id=p_business and p.id in (select unnest(d.purchase_ids) from commerce_private.customer_debts d where d.id=balances.id)) purchase_reference,
      risk_history.samples,risk_history.late,row_number() over (
      order by case when p_sort='balance' then balance end desc,case when p_sort='newest' then created_at end desc,
        due_on,id) as seq
    from balances left join risk_history using(contact_id) where (term='' or strpos(lower(name),term)>0 or strpos(lower(coalesce(phone,'')),term)>0)
     and (p_status='all' or (p_status='cancelled' and cancelled_at is not null) or (p_status='paid' and balance=0 and cancelled_at is null) or (balance>0 and
       (p_status='active' or (p_status='overdue' and days<0) or (p_status='today' and days=0) or (p_status='partial' and repaid>0))))
    order by seq limit 21 offset p_offset
  )
  select jsonb_build_object('total',coalesce(sum(balance),0)::text,'count',count(distinct contact_id) filter(where balance>0),
    'overdue',coalesce(sum(balance) filter(where days<0),0)::text,'due_today',coalesce(sum(balance) filter(where days=0),0)::text,
    'repaid',coalesce(sum(period_repaid),0)::text,'smart',smart,
    'rows',coalesce((select jsonb_agg(to_jsonb(page)-'seq' order by seq) from page),'[]')) into result from balances;
  return result;
end
$$;


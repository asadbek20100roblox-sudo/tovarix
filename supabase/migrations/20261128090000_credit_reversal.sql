-- v0.6.0: reversal of credit sales (full and partial), refunds of amounts already repaid, and cash repayments attributed to shifts.
-- Receivable balance = opening - repayment - reversal. 'refund' entries pay money back to a customer and never change the balance.
alter table commerce_private.debt_entries drop constraint debt_entries_kind_check;
alter table commerce_private.debt_entries add constraint debt_entries_kind_check check(kind in ('opening','repayment','reversal','refund'));
alter table commerce_private.debt_entries add column shift_id uuid references public.shifts(id);
create index debt_entry_shift on commerce_private.debt_entries(shift_id) where shift_id is not null;
alter table public.partial_returns add column credit bigint not null default 0 check(credit between 0 and total);
grant select(credit) on public.partial_returns to authenticated;

create or replace function commerce_private.write_debt(
  p_business uuid,p_request uuid,p_amount bigint,p_note text,
  p_customer uuid,p_due date,p_debt uuid
)
returns uuid language plpgsql security definer set search_path='' as $$
declare entry commerce_private.debt_entries; account commerce_private.customer_debts; balance bigint; note text:=trim(coalesce(p_note,'')); id_new uuid;
begin
  if not commerce_private.debt_allowed(p_business) then raise exception 'permission denied' using errcode='42501'; end if;
  if p_request is null or p_amount is null or p_amount not between 1 and 1000000000000 or char_length(note)>300
    or (p_debt is null and (p_customer is null or p_due is null or not isfinite(p_due)))
    or (p_debt is not null and (p_customer is not null or p_due is not null)) then raise exception 'invalid debt operation'; end if;
  perform pg_advisory_xact_lock(hashtextextended('debt:'||p_business||':'||p_request,0));
  select * into entry from commerce_private.debt_entries where business_id=p_business and request_id=p_request;
  if found then
    if entry.actor_id<>auth.uid() or entry.amount<>p_amount or entry.note<>note then raise exception 'request mismatch'; end if;
    if p_debt is not null then
      if entry.kind<>'repayment' or entry.debt_id<>p_debt then raise exception 'request mismatch'; end if;
    else
      select * into account from commerce_private.customer_debts where business_id=p_business and id=entry.debt_id;
      if entry.kind<>'opening' or account.customer_id<>p_customer or account.original_due_on<>p_due then raise exception 'request mismatch'; end if;
    end if;
    return entry.debt_id;
  end if;
  if p_debt is null then
    if not commerce_private.has_feature(p_business,'debts') then raise exception 'plan feature unavailable'; end if;
    if not exists(select 1 from public.contacts c where c.id=p_customer and c.business_id=p_business and (c.kind='customer' or commerce_private.can_access(p_business,'supplier'))) then
      raise exception 'customer unavailable';
    end if;
    insert into commerce_private.customer_debts(business_id,customer_id,due_on,original_due_on) values(p_business,p_customer,p_due,p_due) returning id into id_new;
  else
    select id into id_new from commerce_private.customer_debts where business_id=p_business and id=p_debt and cancelled_at is null and exists (select 1 from public.contacts c where c.id=customer_id and (c.kind='customer' or commerce_private.can_access(p_business,'supplier'))) for update;
    if not found then raise exception 'debt unavailable'; end if;
    select sum(case kind when 'opening' then amount when 'refund' then 0 else -amount end) into balance
      from commerce_private.debt_entries where business_id=p_business and debt_id=p_debt;
    if balance is null or p_amount>balance then raise exception 'repayment exceeds balance'; end if;
  end if;
  insert into commerce_private.debt_entries(business_id,debt_id,request_id,actor_id,kind,amount,note,created_at) values(p_business,id_new,p_request,auth.uid(),
    case when p_debt is null then 'opening' else 'repayment' end,p_amount,note,now());
  insert into public.audit_log(business_id,actor_id,action,detail) values(p_business,auth.uid(),
    case when p_debt is null then 'debt.open' else 'debt.repay' end,jsonb_build_object('debt',id_new,'request',p_request));
  return id_new;
end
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

create or replace function public.sales_report(p_business uuid,p_from date,p_until date)
returns jsonb language plpgsql stable set search_path=''
as $$
declare result jsonb;
begin
  if not commerce_private.can_access(p_business,'analytics') then raise exception 'permission denied' using errcode='42501'; end if;
  if p_from is null or p_until is null or p_until-p_from not between 1 and 93 then raise exception 'invalid report period'; end if;
  with posted as materialized (
    select s.id,s.store_id,s.operator_id,s.created_at,s.receipt_items as items,
      s.total-coalesce(r.total,0) as total,
      s.cash-coalesce(r.cash,0) as cash,s.card-coalesce(r.card,0) as card
    from public.sales s left join lateral (select sum(total) as total,
      sum(cash) as cash,sum(total-cash-credit) as card from public.partial_returns where sale_id=s.id) r on true
    where s.business_id=p_business
      and s.created_at>=p_from::timestamp at time zone 'Asia/Tashkent'
      and s.created_at<p_until::timestamp at time zone 'Asia/Tashkent'
      and not exists(select 1 from public.sale_returns r where r.sale_id=s.id)
  ), totals as (
    select count(*) as sales,coalesce(sum(total),0) as revenue,commerce_private.visible_period_profit(p_business,p_from,p_until) as profit,
      coalesce(sum(cash),0) as cash,coalesce(sum(card),0) as card from posted
  ), branches as (
    select l.id,l.name,count(p.id) as sales,coalesce(sum(p.total),0) as revenue
      from public.stores l left join posted p on p.store_id=l.id
      where l.business_id=p_business group by l.id,l.name order by revenue desc,l.id limit 100
  ), operators as (
    select operator_id,count(*) as sales,sum(total) as revenue from posted group by operator_id order by revenue desc,operator_id limit 100
  ), sold as (
    select i.product_id,sum(i.quantity-coalesce(r.quantity,0)) as units from posted p
      cross join lateral jsonb_to_recordset(p.items) as i(product_id uuid,quantity numeric)
      left join lateral (select sum(quantity) as quantity from public.partial_returns
        where sale_id=p.id and product_id=i.product_id) r on true
      group by i.product_id
  ), catalog as (
    select p.id,p.name,coalesce(s.units,0) as units from public.products p left join sold s on s.product_id=p.id
      where p.business_id=p_business
  ), popular as (select * from catalog order by units desc,id limit 10),
  slow as (select * from catalog order by units,id limit 10),
  days as (
    select (created_at at time zone 'Asia/Tashkent')::date as day,sum(total) as revenue
      from posted group by 1 order by 1
  )
  select jsonb_build_object(
    'totals',(select to_jsonb(t) from totals t),
    'branches',coalesce((select jsonb_agg(to_jsonb(b) order by b.revenue desc,b.id) from branches b),'[]'),
    'operators',coalesce((select jsonb_agg(to_jsonb(o) order by o.revenue desc,o.operator_id) from operators o),'[]'),
    'popular',coalesce((select jsonb_agg(to_jsonb(p) order by p.units desc,p.id) from popular p),'[]'),
    'slow',coalesce((select jsonb_agg(to_jsonb(s) order by s.units,s.id) from slow s),'[]'),
    'days',coalesce((select jsonb_agg(to_jsonb(d) order by d.day) from days d),'[]')
  ) into result;
  return result;
end
$$;


-- Plain cash/card return routines stay blocked for credit sales, except inside the wrappers below (transaction-local flag).
create or replace function commerce_private.prevent_credit_sale_cash_refund()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if coalesce(current_setting('tovarix.credit_return',true),'')='on' then return new; end if;
  if exists(select 1 from commerce_private.customer_debts where sale_id=new.sale_id) then
    raise exception 'credit sale requires a receivable reversal' using errcode='P0001';
  end if;
  return new;
end
$$;

-- Cash collected from (or paid back to) customers through the debt ledger, per shift.
create function commerce_private.shift_debt_cash(p_shift uuid)
returns bigint language sql stable security definer set search_path='' as $$
  select coalesce(sum(case kind when 'repayment' then amount else -amount end),0)::bigint
  from commerce_private.debt_entries where shift_id=p_shift and payment_method='cash' and kind in ('repayment','refund')
$$;
revoke all on function commerce_private.shift_debt_cash(uuid) from public,anon,authenticated;
create function commerce_private.shift_debt_cash_guarded(p_shift uuid)
returns bigint language sql stable security definer set search_path='' as $$
  select case when exists(select 1 from public.shifts sh where sh.id=p_shift
    and commerce_private.can_access(sh.business_id,'analytics') and commerce_private.in_store(sh.business_id,sh.store_id))
    then commerce_private.shift_debt_cash(p_shift) else 0 end
$$;
revoke all on function commerce_private.shift_debt_cash_guarded(uuid) from public,anon;
grant execute on function commerce_private.shift_debt_cash_guarded(uuid) to authenticated;

create or replace function commerce_private.reconcile_shift()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  new.expected_cash:=old.opening_cash
    + coalesce((select sum(cash) from public.sales where shift_id=old.id),0)
    - coalesce((select sum(s.cash) from public.sale_returns r join public.sales s on s.id=r.sale_id where r.shift_id=old.id),0)
    - coalesce((select sum(cash) from public.partial_returns where shift_id=old.id),0)
    + commerce_private.shift_debt_cash(old.id);
  return new;
end
$$;

create or replace function public.dashboard_cash(p_business uuid,p_store uuid,p_from timestamptz,p_until timestamptz)
returns jsonb language plpgsql stable set search_path='' as $$
declare result jsonb;
begin
  if not commerce_private.can_access(p_business,'analytics') or not commerce_private.in_store(p_business,p_store) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if p_from is null or p_until is null or p_until<=p_from or p_until-p_from>interval '32 days' then
    raise exception 'invalid dashboard period';
  end if;
  select jsonb_build_object(
    'expenses',coalesce((select sum(e.amount) from public.expenses e
      where e.business_id=p_business and e.store_id=p_store and e.created_at>=p_from and e.created_at<p_until),0),
    'cash',(select sum(sh.opening_cash
      + coalesce((select sum(s.cash) from public.sales s where s.shift_id=sh.id),0)
      - coalesce((select sum(s.cash) from public.sale_returns r join public.sales s on s.id=r.sale_id where r.shift_id=sh.id),0)
      - coalesce((select sum(r.cash) from public.partial_returns r where r.shift_id=sh.id),0)
      + commerce_private.shift_debt_cash_guarded(sh.id))
      from public.shifts sh where sh.business_id=p_business and sh.store_id=p_store and sh.closed_at is null)
  ) into result;
  return result;
end
$$;

-- Cash repayments must belong to the collecting cashier's open shift so the drawer reconciles.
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
      and commerce_private.in_store(business_id,store_id) order by opened_at desc,id limit 1;
    if v_shift is null and p_method='cash' then raise exception 'open shift required for cash repayment'; end if;
    update commerce_private.debt_entries set payment_method=p_method,shift_id=v_shift where business_id=p_business and request_id=p_request;
  end if;
  return account;
end
$$;

-- Books the receivable side of a return of p_value UZS: reduce the open balance first, pay back only what was already repaid.
create function commerce_private.settle_credit_return(p_business uuid,p_sale uuid,p_request uuid,p_value bigint,p_method text,p_shift uuid,p_reason text)
returns void language plpgsql security definer set search_path='' as $$
declare v_debt commerce_private.customer_debts; v_balance bigint; v_reverse bigint; v_refund bigint; v_note text:='Return: '||left(trim(p_reason),200);
begin
  select * into v_debt from commerce_private.customer_debts where business_id=p_business and sale_id=p_sale for update;
  if not found then raise exception 'not a credit sale'; end if;
  select coalesce(sum(case kind when 'opening' then amount when 'refund' then 0 else -amount end),0) into v_balance
    from commerce_private.debt_entries where business_id=p_business and debt_id=v_debt.id;
  v_reverse:=least(p_value,v_balance); v_refund:=p_value-v_reverse;
  if v_reverse>0 then
    insert into commerce_private.debt_entries(business_id,debt_id,request_id,actor_id,kind,amount,note,shift_id)
      values(p_business,v_debt.id,md5(p_sale::text||p_request::text||':reversal')::uuid,auth.uid(),'reversal',v_reverse,v_note,p_shift);
  end if;
  if v_refund>0 then
    insert into commerce_private.debt_entries(business_id,debt_id,request_id,actor_id,kind,amount,note,payment_method,shift_id)
      values(p_business,v_debt.id,md5(p_sale::text||p_request::text||':refund')::uuid,auth.uid(),'refund',v_refund,v_note,p_method,p_shift);
  end if;
  insert into public.audit_log(business_id,actor_id,action,detail) values(p_business,auth.uid(),'debt.return',
    jsonb_build_object('sale',p_sale,'debt',v_debt.id,'reversed',v_reverse,'refunded',v_refund,'method',p_method));
end
$$;
revoke all on function commerce_private.settle_credit_return(uuid,uuid,uuid,bigint,text,uuid,text) from public,anon,authenticated;

create function commerce_private.partial_credit_return(p_business uuid,p_sale uuid,p_request uuid,p_product uuid,p_quantity numeric,p_reason text,p_method text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_row public.partial_returns;
begin
  if p_method is null or p_method not in ('cash','card','transfer') then raise exception 'invalid refund method'; end if;
  if not commerce_private.debt_allowed(p_business) then raise exception 'permission denied' using errcode='42501'; end if;
  if not exists(select 1 from commerce_private.customer_debts where business_id=p_business and sale_id=p_sale) then raise exception 'not a credit sale'; end if;
  perform set_config('tovarix.credit_return','on',true);
  v_id:=commerce_private.partial_return(p_business,p_sale,p_request,p_product,p_quantity,p_reason);
  perform set_config('tovarix.credit_return','off',true);
  select * into v_row from public.partial_returns where id=v_id;
  if v_row.credit=0 and v_row.total>0 then
    update public.partial_returns set credit=total where id=v_id;
    perform commerce_private.settle_credit_return(p_business,p_sale,p_request,v_row.total,p_method,v_row.shift_id,p_reason);
  end if;
  return v_id;
end
$$;
create function public.partial_credit_return(p_business uuid,p_sale uuid,p_request uuid,p_product uuid,p_quantity numeric,p_reason text,p_method text)
returns uuid language sql set search_path='' as $$
  select commerce_private.partial_credit_return(p_business,p_sale,p_request,p_product,p_quantity,p_reason,p_method)
$$;

create function commerce_private.return_credit_sale(p_business uuid,p_sale uuid,p_request uuid,p_reason text,p_method text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_total bigint; v_shift uuid;
begin
  if p_request is null or p_method is null or p_method not in ('cash','card','transfer') then raise exception 'invalid refund method'; end if;
  if not commerce_private.debt_allowed(p_business) then raise exception 'permission denied' using errcode='42501'; end if;
  if not exists(select 1 from commerce_private.customer_debts where business_id=p_business and sale_id=p_sale) then raise exception 'not a credit sale'; end if;
  perform set_config('tovarix.credit_return','on',true);
  perform commerce_private.return_sale(p_business,p_sale,p_reason);
  perform set_config('tovarix.credit_return','off',true);
  select s.total,r.shift_id into v_total,v_shift from public.sales s join public.sale_returns r on r.sale_id=s.id where s.id=p_sale and s.business_id=p_business;
  perform commerce_private.settle_credit_return(p_business,p_sale,p_request,v_total,p_method,v_shift,p_reason);
  return p_sale;
end
$$;
create function public.return_credit_sale(p_business uuid,p_sale uuid,p_request uuid,p_reason text,p_method text)
returns uuid language sql set search_path='' as $$
  select commerce_private.return_credit_sale(p_business,p_sale,p_request,p_reason,p_method)
$$;
revoke all on function commerce_private.partial_credit_return(uuid,uuid,uuid,uuid,numeric,text,text),public.partial_credit_return(uuid,uuid,uuid,uuid,numeric,text,text),
  commerce_private.return_credit_sale(uuid,uuid,uuid,text,text),public.return_credit_sale(uuid,uuid,uuid,text,text) from public,anon;
grant execute on function commerce_private.partial_credit_return(uuid,uuid,uuid,uuid,numeric,text,text),public.partial_credit_return(uuid,uuid,uuid,uuid,numeric,text,text),
  commerce_private.return_credit_sale(uuid,uuid,uuid,text,text),public.return_credit_sale(uuid,uuid,uuid,text,text) to authenticated;

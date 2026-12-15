create table commerce_private.customer_profiles(
  customer_id uuid primary key references public.contacts(id),
  credit_limit bigint check(credit_limit between 0 and 1000000000000),
  group_name text check(char_length(group_name)<=80),
  note text check(char_length(note)<=500)
);
alter table commerce_private.customer_profiles enable row level security;
revoke all on commerce_private.customer_profiles from public,anon,authenticated;

create function commerce_private.guard_customer_credit()
returns trigger language plpgsql security definer set search_path='' as $$
declare customer uuid; ceiling bigint; used numeric;
begin
  if new.kind<>'opening' then return new; end if;
  select d.customer_id into customer
    from commerce_private.customer_debts d join public.contacts c on c.id=d.customer_id and c.business_id=d.business_id
    where d.business_id=new.business_id and d.id=new.debt_id and c.kind='customer';
  if not found then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('customer-credit:'||customer::text,0));
  select p.credit_limit into ceiling from commerce_private.customer_profiles p where p.customer_id=customer;
  if ceiling is null then return new; end if;
  select coalesce(sum(case e.kind when 'opening' then e.amount when 'refund' then 0 else -e.amount end),0) into used
    from commerce_private.customer_debts d join commerce_private.debt_entries e on e.business_id=d.business_id and e.debt_id=d.id
    where d.business_id=new.business_id and d.customer_id=customer and d.cancelled_at is null;
  if used+new.amount>ceiling then raise exception 'customer credit limit exceeded'; end if;
  return new;
end
$$;
revoke all on function commerce_private.guard_customer_credit() from public,anon,authenticated;
create trigger guard_customer_credit before insert on commerce_private.debt_entries
  for each row execute function commerce_private.guard_customer_credit();

create function commerce_private.customer_profile(p_business uuid,p_customer uuid,p_action text,p_limit bigint,p_group text,p_note text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare profile commerce_private.customer_profiles; balance numeric; sales_count bigint;
begin
  if not commerce_private.can_access(p_business,'customer') or not commerce_private.in_store(p_business,null)
     or not exists(select 1 from public.contacts c where c.id=p_customer and c.business_id=p_business and c.kind='customer')
    then raise exception 'permission denied' using errcode='42501'; end if;
  if p_action='save' then
    if not exists(select 1 from public.businesses b where b.id=p_business and b.owner_id=auth.uid()) then
      raise exception 'permission denied' using errcode='42501';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('customer-credit:'||p_customer::text,0));
    insert into commerce_private.customer_profiles values(p_customer,p_limit,nullif(btrim(p_group),''),nullif(btrim(p_note),''))
      on conflict(customer_id) do update set credit_limit=excluded.credit_limit,group_name=excluded.group_name,note=excluded.note;
    insert into public.audit_log(business_id,actor_id,action,detail)
      values(p_business,auth.uid(),'customer.profile',jsonb_build_object('customer',p_customer,'credit_limit',p_limit));
  elsif p_action is distinct from 'get' then raise exception 'invalid action' using errcode='22023';
  end if;
  select * into profile from commerce_private.customer_profiles where customer_id=p_customer;
  select coalesce(sum(case e.kind when 'opening' then e.amount when 'refund' then 0 else -e.amount end),0),
      count(distinct d.sale_id) into balance,sales_count
    from commerce_private.customer_debts d join commerce_private.debt_entries e on e.business_id=d.business_id and e.debt_id=d.id
    where d.business_id=p_business and d.customer_id=p_customer and d.cancelled_at is null;
  return jsonb_build_object('credit_limit',profile.credit_limit,'group',profile.group_name,'note',profile.note,
    'balance',balance::text,'credit_sales',sales_count);
end
$$;
create function public.customer_profile(p_business uuid,p_customer uuid,p_action text default 'get',p_limit bigint default null,
  p_group text default null,p_note text default null)
returns jsonb language sql security invoker set search_path='' as $$
  select commerce_private.customer_profile(p_business,p_customer,p_action,p_limit,p_group,p_note)
$$;
revoke all on function public.customer_profile(uuid,uuid,text,bigint,text,text),
  commerce_private.customer_profile(uuid,uuid,text,bigint,text,text) from public,anon;
grant execute on function public.customer_profile(uuid,uuid,text,bigint,text,text),
  commerce_private.customer_profile(uuid,uuid,text,bigint,text,text) to authenticated;

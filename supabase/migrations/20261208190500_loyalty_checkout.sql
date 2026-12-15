create table commerce_private.loyalty_plans(
  business_id uuid primary key references public.businesses(id),
  enabled boolean not null default false,
  spend_per_point bigint not null check(spend_per_point between 1 and 1000000000),
  uzs_per_point bigint not null check(uzs_per_point between 1 and 1000000000),
  max_percent smallint not null check(max_percent between 0 and 50)
);
create table commerce_private.loyalty_balances(
  business_id uuid not null references public.businesses(id),
  customer_id uuid not null references public.contacts(id),
  points numeric(24,0) not null default 0,
  primary key(business_id,customer_id)
);
create table commerce_private.loyalty_sales(
  sale_id uuid primary key references public.sales(id),
  business_id uuid not null references public.businesses(id),
  actor_id uuid not null references auth.users(id),
  customer_id uuid not null references public.contacts(id),
  request_id uuid not null,
  payload jsonb not null,
  earned bigint not null check(earned>=0),
  spent bigint not null check(spent>=0),
  earned_reversed bigint not null default 0 check(earned_reversed between 0 and earned),
  spent_returned bigint not null default 0 check(spent_returned between 0 and spent),
  unique(business_id,actor_id,request_id)
);
alter table commerce_private.loyalty_plans enable row level security;
alter table commerce_private.loyalty_balances enable row level security;
alter table commerce_private.loyalty_sales enable row level security;
revoke all on commerce_private.loyalty_plans,commerce_private.loyalty_balances,commerce_private.loyalty_sales from public,anon,authenticated;

create function commerce_private.loyalty_profile(p_business uuid,p_customer uuid,p_action text,p_enabled boolean,
  p_spend bigint,p_value bigint,p_max smallint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cfg commerce_private.loyalty_plans; balance numeric;
begin
  if not commerce_private.can_access(p_business,'customer') or not commerce_private.in_store(p_business,null)
    or (p_customer is not null and not exists(select 1 from public.contacts where id=p_customer and business_id=p_business and kind='customer')) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if p_action='save' then
    if not exists(select 1 from public.businesses where id=p_business and owner_id=auth.uid()) then
      raise exception 'permission denied' using errcode='42501';
    end if;
    insert into commerce_private.loyalty_plans values(p_business,p_enabled,p_spend,p_value,p_max)
      on conflict(business_id) do update set enabled=excluded.enabled,spend_per_point=excluded.spend_per_point,
        uzs_per_point=excluded.uzs_per_point,max_percent=excluded.max_percent;
    insert into public.audit_log(business_id,actor_id,action,detail) values
      (p_business,auth.uid(),'loyalty.configure',jsonb_build_object('enabled',p_enabled,'spend',p_spend,'value',p_value,'limit',p_max));
  elsif p_action is distinct from 'get' then raise exception 'invalid action' using errcode='22023';
  end if;
  select * into cfg from commerce_private.loyalty_plans where business_id=p_business;
  select points into balance from commerce_private.loyalty_balances where business_id=p_business and customer_id=p_customer;
  return jsonb_build_object('enabled',coalesce(cfg.enabled,false),'spend',coalesce(cfg.spend_per_point,10000),
    'value',coalesce(cfg.uzs_per_point,100),'max',coalesce(cfg.max_percent,10),'points',coalesce(balance,0)::text);
end
$$;
create function public.loyalty_profile(p_business uuid,p_customer uuid default null,p_action text default 'get',
  p_enabled boolean default null,p_spend bigint default null,p_value bigint default null,p_max smallint default null)
returns jsonb language sql security invoker set search_path='' as $$
  select commerce_private.loyalty_profile(p_business,p_customer,p_action,p_enabled,p_spend,p_value,p_max)
$$;

create function commerce_private.checkout_loyalty(p_business uuid,p_store uuid,p_request uuid,p_lines jsonb,
  p_cash bigint,p_card bigint,p_discount bigint,p_expected bigint,p_loyalty_customer uuid,p_points bigint)
returns uuid language plpgsql security definer set search_path='' as $$
declare cfg commerce_private.loyalty_plans; prior commerce_private.loyalty_sales; balance numeric; reward numeric;
  earned bigint; sale uuid; intent jsonb:=jsonb_build_array(p_store,p_lines,p_cash,p_card,p_discount,p_expected,p_loyalty_customer,p_points);
begin
  if not commerce_private.can_access(p_business,'sell') or not commerce_private.can_access(p_business,'customer')
    or not commerce_private.in_store(p_business,p_store) or not exists(select 1 from public.contacts
      where id=p_loyalty_customer and business_id=p_business and kind='customer') then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if p_request is null or p_points is null or p_points not between 0 and 1000000000000 or p_expected is null
     or p_expected not between 1 and 9007199254740991 then raise exception 'invalid loyalty checkout' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_business::text||auth.uid()::text||p_request::text,0));
  select * into prior from commerce_private.loyalty_sales where business_id=p_business and actor_id=auth.uid() and request_id=p_request;
  if found then
    if prior.payload is distinct from intent then raise exception 'different payload for request'; end if;
    return prior.sale_id;
  end if;
  if exists(select 1 from public.sales where business_id=p_business and operator_id=auth.uid() and request_id=p_request) then
    raise exception 'different payload for request';
  end if;
  select * into cfg from commerce_private.loyalty_plans where business_id=p_business for share;
  if not coalesce(cfg.enabled,false) then raise exception 'loyalty unavailable'; end if;
  reward:=p_points::numeric*cfg.uzs_per_point;
  if reward>floor((p_expected::numeric+reward)*cfg.max_percent/100) or reward+p_discount>9007199254740991 then
    raise exception 'loyalty redemption exceeds limit';
  end if;
  sale:=public.checkout(p_business,p_store,p_request,p_lines,p_cash,p_card,(p_discount+reward)::bigint,p_expected);
  insert into commerce_private.loyalty_balances(business_id,customer_id) values(p_business,p_loyalty_customer)
    on conflict(business_id,customer_id) do nothing;
  select points into balance from commerce_private.loyalty_balances where business_id=p_business and customer_id=p_loyalty_customer for update;
  if p_points>0 and balance<p_points then raise exception 'insufficient loyalty points'; end if;
  earned:=p_expected/cfg.spend_per_point;
  update commerce_private.loyalty_balances set points=points-p_points+earned where business_id=p_business and customer_id=p_loyalty_customer;
  insert into commerce_private.loyalty_sales(sale_id,business_id,actor_id,customer_id,request_id,payload,earned,spent)
    values(sale,p_business,auth.uid(),p_loyalty_customer,p_request,intent,earned,p_points);
  insert into public.audit_log(business_id,actor_id,action,detail)
    values(p_business,auth.uid(),'loyalty.checkout',jsonb_build_object('sale',sale,'spent',p_points,'earned',earned));
  return sale;
end
$$;

create function commerce_private.reverse_loyalty()
returns trigger language plpgsql security definer set search_path='' as $$
declare orig commerce_private.loyalty_sales; net bigint; refunded numeric; reclaim bigint; restore bigint;
begin
  select * into orig from commerce_private.loyalty_sales where sale_id=new.sale_id for update;
  if not found then return new; end if;
  select total into net from public.sales where id=new.sale_id;
  if tg_table_name='sale_returns' then refunded:=net;
  else select coalesce(sum(r.total),0) into refunded from public.partial_returns r where r.sale_id=new.sale_id; end if;
  reclaim:=floor(orig.earned::numeric*least(refunded,net)/net);
  restore:=floor(orig.spent::numeric*least(refunded,net)/net);
  update commerce_private.loyalty_balances set points=points-(reclaim-orig.earned_reversed)+(restore-orig.spent_returned)
    where business_id=orig.business_id and customer_id=orig.customer_id;
  update commerce_private.loyalty_sales set earned_reversed=reclaim,spent_returned=restore where sale_id=new.sale_id;
  return new;
end
$$;
create trigger reverse_loyalty_full after insert on public.sale_returns for each row execute function commerce_private.reverse_loyalty();
create trigger reverse_loyalty_partial after insert on public.partial_returns for each row execute function commerce_private.reverse_loyalty();
revoke all on function commerce_private.reverse_loyalty() from public,anon,authenticated;

create function public.checkout_loyalty(p_business uuid,p_store uuid,p_request uuid,p_lines jsonb,
  p_cash bigint,p_card bigint,p_discount bigint,p_expected bigint,p_loyalty_customer uuid,p_points bigint)
returns uuid language sql security invoker set search_path='' as $$
  select commerce_private.checkout_loyalty(p_business,p_store,p_request,p_lines,p_cash,p_card,p_discount,p_expected,p_loyalty_customer,p_points)
$$;
revoke all on function public.loyalty_profile(uuid,uuid,text,boolean,bigint,bigint,smallint),
 commerce_private.loyalty_profile(uuid,uuid,text,boolean,bigint,bigint,smallint),
 public.checkout_loyalty(uuid,uuid,uuid,jsonb,bigint,bigint,bigint,bigint,uuid,bigint),
 commerce_private.checkout_loyalty(uuid,uuid,uuid,jsonb,bigint,bigint,bigint,bigint,uuid,bigint) from public,anon;
grant execute on function public.loyalty_profile(uuid,uuid,text,boolean,bigint,bigint,smallint),
 commerce_private.loyalty_profile(uuid,uuid,text,boolean,bigint,bigint,smallint),
 public.checkout_loyalty(uuid,uuid,uuid,jsonb,bigint,bigint,bigint,bigint,uuid,bigint),
 commerce_private.checkout_loyalty(uuid,uuid,uuid,jsonb,bigint,bigint,bigint,bigint,uuid,bigint) to authenticated;

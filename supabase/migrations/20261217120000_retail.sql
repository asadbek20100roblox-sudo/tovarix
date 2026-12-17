-- Optional retail rules. No direct API writes. Quantity is always base stock.
create table commerce_private.retail_rules (
 product_id uuid primary key references public.products(id) on delete cascade,
 minimum bigint not null default 0 check(minimum between 0 and 1000000000000),
 pack_size integer check(pack_size between 2 and 1000000),
 pack_price bigint check(pack_price between 1 and 1000000000000),
 pack_name text check(length(trim(pack_name)) between 1 and 64),
 promo tstzrange check(not isempty(promo) and not upper_inf(promo) and not lower_inf(promo)),
 check(num_nonnulls(pack_size,pack_price,pack_name) in (0,3))
);
-- Thresholds define adjacent half-open intervals.
create table commerce_private.retail_tiers (
 product_id uuid references commerce_private.retail_rules on delete cascade,
 threshold numeric not null check(threshold between .001 and 1000000 and threshold=round(threshold,3)),
 price bigint not null check(price between 1 and 1000000000000),
 primary key(product_id,threshold)
);
alter table commerce_private.retail_rules enable row level security;
alter table commerce_private.retail_tiers enable row level security;
revoke all on commerce_private.retail_rules,commerce_private.retail_tiers from public,anon,authenticated;

create function commerce_private.lock_unit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if lower(trim(coalesce(old.attributes->>'unit','')))<>lower(trim(coalesce(new.attributes->>'unit',''))) then
   raise exception 'base unit locked';
 end if;
 if new.price is distinct from old.price then
   insert into public.audit_log(business_id,actor_id,action,detail) values
   (old.business_id,auth.uid(),'product.price',jsonb_build_object('product',old.id,'before',old.price,'after',new.price,'reason','catalog edit'));
 end if;
 return new;
end $$;
revoke all on function commerce_private.lock_unit() from public,anon,authenticated;
create trigger retail_unit before update of attributes,price on public.products
 for each row execute function commerce_private.lock_unit();

create function commerce_private.retail_quote(p_product uuid,p_price bigint,q numeric,packs integer)
returns jsonb language plpgsql set search_path='' as $$
declare
 rule commerce_private.retail_rules;
 tier bigint;
 subtotal numeric := round(q*p_price);
 method text := 'base';
begin
 select * into rule from commerce_private.retail_rules where product_id=p_product for share;
 if not found then
   if packs<>0 then raise exception 'unknown pack'; end if;
   return null;
 end if;
 if packs<>0 then
   if packs<0 or rule.pack_size is null or packs::numeric*rule.pack_size>q then raise exception 'invalid pack'; end if;
   subtotal:=packs::numeric*rule.pack_price+round((q-packs::numeric*rule.pack_size)*p_price);
   method:='pack';
 else
   select price into tier from commerce_private.retail_tiers where product_id=p_product and threshold<=q order by threshold desc limit 1 for share;
   if tier is not null then
     subtotal:=round(q*tier);
     method:='tier';
   elsif rule.promo @> now() and q=trunc(q) and q>=3 then
     subtotal:=(q-floor(q/3))*p_price;
     method:='2+1';
   end if;
 end if;
 if subtotal<round(q*rule.minimum) or subtotal>round(q*p_price) then raise exception 'invalid price policy'; end if;
 return jsonb_strip_nulls(jsonb_build_object('method',method,'amount',subtotal,'packs',packs,
 'factor',case when packs>0 then rule.pack_size end,'label',case when packs>0 then rule.pack_name end,
 'pack_price',case when packs>0 then rule.pack_price end,'tier',tier));
end $$;
revoke all on function commerce_private.retail_quote(uuid,bigint,numeric,integer) from public,anon,authenticated;

create or replace function commerce_private.checkout_with_debt(p_business uuid,p_store uuid,p_request uuid,p_lines jsonb,
  p_cash bigint,p_card bigint,p_discount bigint,p_expected bigint,p_customer uuid,p_due date)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_payload jsonb;
  v_existing public.sales;
  v_pricing jsonb;
  v_items jsonb := '[]';
  v_line record;
  v_product public.products;
  v_subtotal bigint := 0;
  v_cost bigint := 0;
  v_sale uuid;
  v_debt uuid;
begin
  if not commerce_private.in_store(p_business,p_store) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if not commerce_private.can_access(p_business,'sell') then raise exception 'permission denied' using errcode='42501'; end if;
  if p_request is null or p_store is null or p_cash is null or p_card is null or p_discount is null
    or p_expected is null or least(p_cash,p_card,p_discount,p_expected)<0
    or greatest(p_cash,p_card,p_discount,p_expected)>9007199254740991
    or jsonb_typeof(p_lines) is distinct from 'array' then raise exception 'invalid sale'; end if;
  if jsonb_array_length(p_lines) not between 1 and 100 then raise exception 'invalid cart size'; end if;
  if exists (select 1 from jsonb_to_recordset(p_lines) as t(operator_id uuid)
    where operator_id is not null and operator_id<>auth.uid()) then
    raise exception 'incorrect sale operator' using errcode='42501';
  end if;
  if p_customer is not null then
    if not commerce_private.debt_allowed(p_business) or not exists(select 1 from public.contacts
      where id=p_customer and business_id=p_business and kind='customer') then raise exception 'permission denied' using errcode='42501'; end if;
    if p_due is null or not isfinite(p_due) or p_cash::numeric+p_card>=p_expected or p_expected not between 1 and 1000000000000 then
      raise exception 'invalid credit sale';
    end if;
  elsif p_due is not null then raise exception 'invalid credit sale'; end if;
  v_payload := jsonb_build_array(p_store,p_lines,p_cash,p_card,p_discount,p_expected);
  if p_customer is not null then v_payload:=v_payload||jsonb_build_array(p_customer,p_due); end if;
  perform pg_advisory_xact_lock(hashtextextended(p_business::text || auth.uid()::text || p_request::text,0));
  select * into v_existing from public.sales where business_id=p_business and operator_id=auth.uid() and request_id=p_request;
  if found then
    if v_existing.payload <> v_payload then raise exception 'different payload for request'; end if;
    return v_existing.id;
  end if;
  if not commerce_private.branch_enabled(p_business,p_store) then raise exception 'branch unavailable on current plan'; end if;
  if p_discount>0 and not commerce_private.can_access(p_business,'discount') then
    raise exception 'discount permission denied' using errcode='42501';
  end if;
  if (select count(distinct product_id) from jsonb_to_recordset(p_lines) as t(product_id uuid)) <> jsonb_array_length(p_lines)
    then raise exception 'duplicate or missing product'; end if;
  for v_line in select * from jsonb_to_recordset(p_lines) as t(product_id uuid,quantity numeric,expected_price bigint,operator_id uuid,packs integer) order by product_id loop
    if v_line.quantity is null or v_line.quantity not between 0.001 and 1000000
      or v_line.quantity<>round(v_line.quantity,3) then raise exception 'invalid quantity'; end if;
    select * into v_product from public.products where business_id=p_business and id=v_line.product_id for share;
    if not found then raise exception 'product unavailable'; end if;
    if v_line.quantity<>trunc(v_line.quantity) and lower(trim(coalesce(v_product.attributes->>'unit',''))) not in ('kg','g','t','l','litr','ml','m','mm','cm','m²','m³') then
      raise exception 'fractional quantity requires a weight product';
    end if;
    if v_line.expected_price is not null and v_line.expected_price<>v_product.price then
      raise exception 'product price changed';
    end if;
    v_pricing:=commerce_private.retail_quote(v_product.id,v_product.price,v_line.quantity,coalesce(v_line.packs,0));
    -- Sale-wide discount allocation supports a single priced product only.
    if v_pricing is not null and (p_discount>0 or v_pricing->>'method'<>'base') and
      (jsonb_array_length(p_lines)<>1 or (v_pricing->>'amount')::numeric<>p_expected) then
      raise exception 'retail quote mismatch';
    end if;
    update public.stock set quantity=quantity-v_line.quantity
      where business_id=p_business and store_id=p_store and product_id=v_product.id and quantity>=v_line.quantity;
    if not found then raise exception 'insufficient stock'; end if;
    v_subtotal := v_subtotal+round(v_product.price::numeric*v_line.quantity);
    v_cost := v_cost+round(v_product.cost::numeric*v_line.quantity);
    v_items := v_items || jsonb_build_array(jsonb_build_object('product_id',v_product.id,
      'name',v_product.name,'quantity',v_line.quantity,'price',v_product.price,'unit_cost',v_product.cost,'weighted',lower(trim(coalesce(v_product.attributes->>'unit',''))) in ('kg','g','t','l','litr','ml','m','mm','cm','m²','m³'),'unit',coalesce(nullif(trim(v_product.attributes->>'unit'),''),'dona'),'pricing',v_pricing));
  end loop;
  if greatest(v_subtotal,v_cost)>9007199254740991 then raise exception 'sale amount too large'; end if;
  if v_subtotal-p_discount<>p_expected or (p_customer is null and p_cash+p_card<>p_expected) then
    raise exception 'sale total or tender changed';
  end if;
  insert into public.sales(business_id,store_id,operator_id,request_id,payload,items,total,cost,cash,card,credit)
    values(p_business,p_store,auth.uid(),p_request,v_payload,v_items,p_expected,v_cost,p_cash,p_card,p_customer is not null)
    returning id into v_sale;
  if p_customer is not null then
    v_debt:=commerce_private.write_debt(p_business,v_sale,p_expected-p_cash-p_card,'POS',p_customer,p_due,null);
    update commerce_private.customer_debts set sale_id=v_sale where id=v_debt and business_id=p_business;
  end if;
  insert into public.audit_log(business_id,actor_id,action,detail)
    values(p_business,auth.uid(),'sale.checkout',jsonb_build_object('sale',v_sale));
  return v_sale;
end
$$;

create function commerce_private.telegram_allowed(p_id uuid,p_chat bigint) returns boolean
language sql security definer set search_path='' as $$
 select exists(select from commerce_private.telegram_outbox o
 join commerce_private.telegram_accounts a using(business_id)
 join public.businesses b on b.id=a.business_id and b.owner_id=a.owner_id
 where o.id=p_id and o.status='sending' and a.enabled and a.chat_id=p_chat
 and case when o.event in ('daily','weekly') then a.summaries else a.alerts end)
$$;
create function public.telegram_allowed(p_id uuid,p_chat bigint) returns boolean
language sql security invoker set search_path='' as $$ select commerce_private.telegram_allowed(p_id,p_chat) $$;
revoke all on function public.telegram_allowed(uuid,bigint),commerce_private.telegram_allowed(uuid,bigint) from public,anon,authenticated;
grant execute on function public.telegram_allowed(uuid,bigint),commerce_private.telegram_allowed(uuid,bigint) to service_role;

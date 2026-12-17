-- No rule is created unless an authenticated owner saves it.
alter table commerce_private.retail_rules add column revision bigint not null default 1;
create function public.retail_policy(p_business uuid,p_store uuid,p_product uuid,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' set timezone='Asia/Tashkent' as $$
declare
 p public.products; r commerce_private.retail_rules;
 buying boolean:=p_data?'quantity'; saving boolean:=p_data?'tiers';
 q numeric; packs int; tier record; floor_price bigint; pack int; cost bigint;
 start_at date; end_at date; price jsonb; result jsonb; weighted boolean;
begin
 if not coalesce(commerce_private.in_store(p_business,p_store),false) then raise exception 'permission denied' using errcode='42501';end if;
 if buying and not saving then
   if not coalesce(commerce_private.can_access(p_business,'sell'),false) then raise exception 'permission denied' using errcode='42501';end if;
 else
   if not exists(select from public.businesses where id=p_business and owner_id=auth.uid()) then raise exception 'permission denied' using errcode='42501';end if;
 end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>4000 then raise exception 'invalid rule';end if;
 if saving then
   select * into p from public.products where business_id=p_business and id=p_product for update;
 else
   select * into p from public.products where business_id=p_business and id=p_product for share;
 end if;
 if p.id is null then raise exception 'unknown product';end if;
 weighted:=lower(trim(coalesce(p.attributes->>'unit',''))) in ('kg','g','t','l','litr','ml','m','mm','cm','m²','m³');
 select * into r from commerce_private.retail_rules where product_id=p.id;
 if saving then
   if (p_data->>'version')::bigint is distinct from coalesce(r.revision,0)
     or (p_data->>'price')::bigint is distinct from p.price then raise exception 'stale rule';end if;
   if jsonb_typeof(p_data->'tiers')<>'array' or jsonb_array_length(p_data->'tiers')>20 or
     length(btrim(coalesce(p_data->>'reason',''))) not between 4 and 120 then raise exception 'invalid tiers or reason';end if;
   delete from commerce_private.retail_rules where product_id=p.id;
   if p_data->'disable' is distinct from 'true'::jsonb then
     floor_price:=coalesce((p_data->>'minimum')::bigint,0);
     pack:=(p_data->>'size')::int;cost:=(p_data->>'packPrice')::bigint;
     start_at:=(p_data->>'start')::date;end_at:=(p_data->>'end')::date;
     if floor_price>p.price or cost not between pack::numeric*floor_price and pack::numeric*p.price
      or num_nonnulls(start_at,end_at)=1 or (start_at is not null and
      (weighted or not isfinite(start_at) or not isfinite(end_at) or end_at<start_at or 2*p.price<3*floor_price))
      then raise exception 'invalid price or dates';end if;
     insert into commerce_private.retail_rules(product_id,minimum,pack_size,pack_price,pack_name,promo,revision)
       values(p.id,floor_price,pack,cost,p_data->>'label',
         case when start_at is not null then tstzrange(start_at::timestamptz,(end_at+1)::timestamptz,'[)') end,coalesce(r.revision,0)+1);
     for tier in select * from jsonb_to_recordset(p_data->'tiers') as t(threshold numeric,price bigint) loop
       if tier.price not between floor_price and p.price or (not weighted and tier.threshold<>trunc(tier.threshold))
         then raise exception 'invalid tier';end if;
       insert into commerce_private.retail_tiers values(p.id,tier.threshold,tier.price);
     end loop;
   end if;
   insert into public.audit_log(business_id,actor_id,action,detail)
     values(p_business,auth.uid(),'retail.policy',jsonb_build_object('product',p.id,'before',to_jsonb(r),'settings',p_data));
   select * into r from commerce_private.retail_rules where product_id=p.id;
 elsif buying then
   q:=(p_data->>'quantity')::numeric;packs:=coalesce((p_data->>'packs')::integer,0);
   if q is null or q not between .001 and 1000000 or q<>round(q,3) or (not weighted and q<>trunc(q))
     or (p_data->>'price')::bigint is distinct from p.price then raise exception 'quantity or price changed';end if;
   price:=commerce_private.retail_quote(p.id,p.price,q,packs);
   if round(q*p.price)>9007199254740991 then raise exception 'amount exceeds limit';end if;
   return jsonb_build_object('pricing',price,'size',r.pack_size,'label',r.pack_name,'packPrice',r.pack_price,
     'canDiscount',commerce_private.can_access(p_business,'discount'),
     'saving',coalesce(round(q*p.price)-(price->>'amount')::numeric,0),
     'next',(select min(threshold) from commerce_private.retail_tiers where product_id=p.id and threshold>q));
 end if;
 select jsonb_build_object('price',p.price,'minimum',r.minimum,'version',coalesce(r.revision,0),
   'size',r.pack_size,'label',r.pack_name,'packPrice',r.pack_price,'start',lower(r.promo)::date,'end',upper(r.promo)::date-1,
   'tiers',coalesce((select jsonb_agg(jsonb_build_object('threshold',threshold,'price',price_row.price) order by threshold)
      from commerce_private.retail_tiers price_row where product_id=p.id),'[]'),
   'history',coalesce((select jsonb_agg(to_jsonb(h) order by h.id desc) from (
      select id,actor_id,action,created_at,detail from public.audit_log where business_id=p_business and
       detail->>'product'=p.id::text and action in ('product.price','retail.policy') order by id desc limit 30) h),'[]')) into result;
 return result;
end $$;
revoke all on function public.retail_policy(uuid,uuid,uuid,jsonb) from public,anon;
grant execute on function public.retail_policy(uuid,uuid,uuid,jsonb) to authenticated;

-- A changed promotion must not turn into a manual discount on replay.
create function commerce_private.verify_retail_snapshot() returns trigger language plpgsql set search_path='' as $$
declare submitted jsonb;actual jsonb;
begin
 for submitted in select value from jsonb_array_elements(new.payload->1) where value?'expected_pricing' loop
   select value->'pricing' into actual from jsonb_array_elements(new.items)
     where value->>'product_id'=submitted->>'product_id';
   if coalesce(actual,'null'::jsonb) is distinct from submitted->'expected_pricing' then raise exception 'product price changed';end if;
 end loop;
 return new;
end $$;
revoke all on function commerce_private.verify_retail_snapshot() from public,anon,authenticated;
create trigger verify_retail_snapshot before insert on public.sales for each row execute function commerce_private.verify_retail_snapshot();

-- Generated receipt projection for future inserts only. Do not expose unit_cost.
create or replace function commerce_private.receipt_items(items jsonb)
returns jsonb language sql immutable strict set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
   'product_id',value->'product_id','name',value->'name','quantity',value->'quantity',
   'price',value->'price','weighted',value->'weighted','partial_returnable',value->>'unit_cost' is not null)
   ||case when value?'unit' then jsonb_build_object('unit',value->'unit','pricing',value->'pricing') else '{}'::jsonb end
   order by position),'[]'::jsonb)
 from jsonb_array_elements(items) with ordinality i(value,position)
$$;

-- All plans use the existing owner editor, quote and immutable sale snapshot.
alter table commerce_private.retail_rules
 add column offer text not null default '2+1' check(offer in ('2+1','percent','fixed')),
 add column reduction bigint check(reduction between 1 and 1000000000000);
create or replace function public.retail_policy(p_business uuid,p_store uuid,p_product uuid,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' set timezone='Asia/Tashkent' as $$
declare
 p public.products; r commerce_private.retail_rules;
 buying boolean:=p_data?'quantity'; saving boolean:=p_data?'tiers';
 q numeric; packs int; tier record; floor_price bigint; pack int; cost bigint;
 mode text:=coalesce(p_data->>'offer','2+1'); cut bigint; start_at date; end_at date; price jsonb; result jsonb; weighted boolean;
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
     if mode in ('percent','fixed') then
       cut:=(p_data->>'reduction')::bigint;
       if start_at is null or cut is null or cut<1 or
         (mode='percent' and (cut>100 or p.price::numeric*(100-cut)<floor_price::numeric*100)) or
         (mode='fixed' and cut>p.price-floor_price)
       then raise exception 'invalid promotion'; end if;
     end if;
     if floor_price>p.price or cost not between pack::numeric*floor_price and pack::numeric*p.price
      or num_nonnulls(start_at,end_at)=1 or (start_at is not null and
      (not isfinite(start_at) or not isfinite(end_at) or end_at<start_at or (mode='2+1' and (weighted or 2*p.price<3*floor_price))))
      then raise exception 'invalid price or dates';end if;
     insert into commerce_private.retail_rules(product_id,minimum,pack_size,pack_price,pack_name,promo,revision,offer,reduction)
       values(p.id,floor_price,pack,cost,p_data->>'label',
         case when start_at is not null then tstzrange(start_at::timestamptz,(end_at+1)::timestamptz,'[)') end,coalesce(r.revision,0)+1,mode,cut);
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
 select jsonb_build_object('offer',r.offer,'reduction',r.reduction,'price',p.price,'minimum',r.minimum,'version',coalesce(r.revision,0),
   'size',r.pack_size,'label',r.pack_name,'packPrice',r.pack_price,'start',lower(r.promo)::date,'end',upper(r.promo)::date-1,
   'tiers',coalesce((select jsonb_agg(jsonb_build_object('threshold',threshold,'price',price_row.price) order by threshold)
      from commerce_private.retail_tiers price_row where product_id=p.id),'[]'),
   'history',coalesce((select jsonb_agg(to_jsonb(h) order by h.id desc) from (
      select id,actor_id,action,created_at,detail from public.audit_log where business_id=p_business and
       detail->>'product'=p.id::text and action in ('product.price','retail.policy') order by id desc limit 30) h),'[]')) into result;
 return result;
end $$;

create or replace function commerce_private.retail_quote(p_product uuid,p_price bigint,q numeric,packs integer)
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
   elsif rule.promo @> statement_timestamp() and rule.offer='percent' then
     subtotal:=round(q*p_price*(100-rule.reduction)/100);
     method:='percent';
   elsif rule.promo @> statement_timestamp() and rule.offer='fixed' then
     subtotal:=round(q*(p_price-rule.reduction));
     method:='fixed';
   elsif rule.promo @> statement_timestamp() and q=trunc(q) and q>=3 then
     subtotal:=(q-floor(q/3))*p_price;
     method:='2+1';
   end if;
 end if;
 if subtotal<round(q*rule.minimum) or subtotal>round(q*p_price) then raise exception 'invalid price policy'; end if;
 return jsonb_strip_nulls(jsonb_build_object('method',method,'amount',subtotal,'packs',packs,
 'factor',case when packs>0 then rule.pack_size end,'label',case when packs>0 then rule.pack_name end,
 'pack_price',case when packs>0 then rule.pack_price end,'tier',tier));
end $$;

-- Opening balances are allowed only on brand new products. Share the existing
-- import lock and replay record, including the branch in the canonical payload.
create function commerce_private.import_opening(p_business uuid,p_store uuid,p_request uuid,p_rows jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  payload_rows jsonb;
  result jsonb;
  product record;
  replay boolean;
begin
  if auth.uid() is null or not commerce_private.can_access(p_business,'inventory')
    or not commerce_private.can_access(p_business,'catalog') or not commerce_private.can_access(p_business,'cost')
    or not commerce_private.in_store(p_business,null)
    or not exists(select 1 from public.stores where id=p_store and business_id=p_business) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if p_request is null or jsonb_typeof(p_rows) is distinct from 'array'
     or octet_length(p_rows::text)>500000 or jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'invalid import' using errcode='22023';
  end if;
  select jsonb_agg(value || jsonb_build_object('opening_store',p_store) order by ord)
    into payload_rows from jsonb_array_elements(p_rows) with ordinality as r(value,ord);
  perform pg_advisory_xact_lock(hashtextextended('products:'||p_business::text,0));
  select exists(select 1 from commerce_private.catalog_import_requests where business_id=p_business
    and actor_id=auth.uid() and request_id=p_request) into replay;
  result:=commerce_private.import_catalog(p_business,p_request,payload_rows,'reject');
  if replay then return result; end if;
  for product in
    select p.id,r.category,r.stock from jsonb_to_recordset(p_rows) as r(barcode text,category text,stock numeric)
      join public.products p on p.business_id=p_business and p.barcode=btrim(r.barcode)
      order by p.id
  loop
    if char_length(product.category)>120 or product.stock<0 or product.stock>1000000000
      or product.stock<>round(product.stock,3) then
      raise exception 'invalid opening row' using errcode='22023';
    end if;
    if nullif(btrim(product.category),'') is not null then
      update public.products set attributes=attributes||jsonb_build_object('category',btrim(product.category))
        where business_id=p_business and id=product.id;
    end if;
    if product.stock>0 then
      perform commerce_private.adjust_stock(p_business,p_store,product.id,product.stock,'Opening import '||p_request::text);
    end if;
  end loop;
  return result;
end $$;

create function public.import_opening(p_business uuid,p_store uuid,p_request uuid,p_rows jsonb)
returns jsonb language sql security invoker set search_path=''
return commerce_private.import_opening(p_business,p_store,p_request,p_rows);
revoke all on function public.import_opening(uuid,uuid,uuid,jsonb),
 commerce_private.import_opening(uuid,uuid,uuid,jsonb) from public,anon;
grant execute on function public.import_opening(uuid,uuid,uuid,jsonb),
 commerce_private.import_opening(uuid,uuid,uuid,jsonb) to authenticated;

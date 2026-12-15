create function commerce_private.count_stock_once(
  p_business uuid, p_store uuid, p_product uuid, p_expected numeric, p_count numeric, p_reason text, p_request uuid)
returns numeric language plpgsql security definer set search_path='' as $$
declare
  intent jsonb := jsonb_build_array('count', p_store, p_product, p_expected, p_count, trim(p_reason));
  prior jsonb;
  result numeric;
begin
  if auth.uid() is null or not commerce_private.can_access(p_business,'inventory')
    or not commerce_private.in_store(p_business,p_store)
    or not exists(select 1 from public.products where business_id=p_business and id=p_product) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if p_request is null then raise exception 'request required' using errcode='22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended('stock-adjust:'||p_business::text||auth.uid()::text||p_request::text,0));
  select payload,quantity into prior,result from commerce_private.stock_adjustment_requests
    where business_id=p_business and actor_id=auth.uid() and request_id=p_request;
  if found then
    if prior is distinct from intent then raise exception 'different payload for request' using errcode='22023'; end if;
    return result;
  end if;

  result := commerce_private.count_stock(p_business,p_store,p_product,p_expected,p_count,p_reason);
  insert into commerce_private.stock_adjustment_requests (business_id,actor_id,request_id,payload,quantity)
    values (p_business,auth.uid(),p_request,intent,result);
  return result;
end
$$;

create function public.count_stock_once(
  p_business uuid, p_store uuid, p_product uuid, p_expected numeric, p_count numeric, p_reason text, p_request uuid)
returns numeric language sql security invoker set search_path=''
return commerce_private.count_stock_once(p_business,p_store,p_product,p_expected,p_count,p_reason,p_request);

revoke all on function public.count_stock_once(uuid,uuid,uuid,numeric,numeric,text,uuid),
  commerce_private.count_stock_once(uuid,uuid,uuid,numeric,numeric,text,uuid) from public,anon;
grant execute on function public.count_stock_once(uuid,uuid,uuid,numeric,numeric,text,uuid),
  commerce_private.count_stock_once(uuid,uuid,uuid,numeric,numeric,text,uuid) to authenticated;

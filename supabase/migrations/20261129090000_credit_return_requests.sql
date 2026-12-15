-- Persist exact operation identity so full and partial retries have the same semantics.
create table commerce_private.credit_return_requests (
 business_id uuid not null references public.businesses(id),
 request_id uuid not null,
 actor_id uuid not null references auth.users(id),
 payload jsonb not null,
 result_id uuid,
 primary key(business_id,request_id)
);
alter table commerce_private.credit_return_requests enable row level security;
revoke all on commerce_private.credit_return_requests from public,anon,authenticated;
alter function commerce_private.return_credit_sale(uuid,uuid,uuid,text,text) rename to return_credit_sale_v060;
alter function commerce_private.partial_credit_return(uuid,uuid,uuid,uuid,numeric,text,text) rename to partial_credit_return_v060;
revoke all on function commerce_private.return_credit_sale_v060(uuid,uuid,uuid,text,text),
 commerce_private.partial_credit_return_v060(uuid,uuid,uuid,uuid,numeric,text,text) from public,anon,authenticated;

create function commerce_private.credit_return(p_business uuid,p_sale uuid,p_request uuid,p_product uuid,p_quantity numeric,p_reason text,p_method text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_payload jsonb; previous commerce_private.credit_return_requests; result uuid;
begin
 if not commerce_private.debt_allowed(p_business) or not commerce_private.can_access(p_business,'returns') then
   raise exception 'permission denied' using errcode='42501'; end if;
 if p_request is null or p_reason is null or length(trim(p_reason)) not between 1 and 300
   or p_method is null or p_method not in ('cash','card','transfer')
   or (p_product is null and p_quantity is not null) then raise exception 'invalid refund method or return'; end if;
 v_payload:=jsonb_build_array(p_sale,p_product,p_quantity,trim(p_reason),p_method);
 perform pg_advisory_xact_lock(hashtextextended('credit-return:'||p_business::text||p_request::text,0));
 select * into previous from commerce_private.credit_return_requests where business_id=p_business and request_id=p_request;
 if found then
   if previous.actor_id<>auth.uid() or previous.payload<>v_payload then raise exception 'request mismatch'; end if;
   return previous.result_id;
 end if;
 insert into commerce_private.credit_return_requests(business_id,request_id,actor_id,payload)
   values(p_business,p_request,auth.uid(),v_payload);
 if p_product is null then result:=commerce_private.return_credit_sale_v060(p_business,p_sale,p_request,trim(p_reason),p_method);
 else result:=commerce_private.partial_credit_return_v060(p_business,p_sale,p_request,p_product,p_quantity,trim(p_reason),p_method); end if;
 update commerce_private.credit_return_requests set result_id=result where business_id=p_business and request_id=p_request;
 return result;
end
$$;
revoke all on function commerce_private.credit_return(uuid,uuid,uuid,uuid,numeric,text,text) from public,anon,authenticated;
create function commerce_private.return_credit_sale(p_business uuid,p_sale uuid,p_request uuid,p_reason text,p_method text)
returns uuid language sql security definer set search_path=''
return commerce_private.credit_return(p_business,p_sale,p_request,null,null,p_reason,p_method);
create function commerce_private.partial_credit_return(p_business uuid,p_sale uuid,p_request uuid,p_product uuid,p_quantity numeric,p_reason text,p_method text)
returns uuid language sql security definer set search_path=''
return commerce_private.credit_return(p_business,p_sale,p_request,p_product,p_quantity,p_reason,p_method);
grant execute on function commerce_private.return_credit_sale(uuid,uuid,uuid,text,text),
 commerce_private.partial_credit_return(uuid,uuid,uuid,uuid,numeric,text,text) to authenticated;
revoke all on function commerce_private.return_credit_sale(uuid,uuid,uuid,text,text),
 commerce_private.partial_credit_return(uuid,uuid,uuid,uuid,numeric,text,text) from public,anon;
-- Rebind existing SQL wrappers to the validated functions.
create or replace function public.return_credit_sale(p_business uuid,p_sale uuid,p_request uuid,p_reason text,p_method text)
returns uuid language sql security invoker set search_path=''
return commerce_private.return_credit_sale(p_business,p_sale,p_request,p_reason,p_method);
create or replace function public.partial_credit_return(p_business uuid,p_sale uuid,p_request uuid,p_product uuid,p_quantity numeric,p_reason text,p_method text)
returns uuid language sql security invoker set search_path=''
return commerce_private.partial_credit_return(p_business,p_sale,p_request,p_product,p_quantity,p_reason,p_method);

create function commerce_private.credit_return_result(p_business uuid,p_request uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare operation commerce_private.credit_return_requests;
begin
 if not commerce_private.debt_allowed(p_business) or not commerce_private.can_access(p_business,'returns') then
   raise exception 'permission denied' using errcode='42501'; end if;
 select * into operation from commerce_private.credit_return_requests
 where business_id=p_business and request_id=p_request and actor_id=auth.uid();
 if not found then raise exception 'return unavailable'; end if;
 return (select jsonb_build_object('result',operation.result_id,
   'reversed',coalesce(sum(amount) filter(where kind='reversal'),0)::text,
   'refunded',coalesce(sum(amount) filter(where kind='refund'),0)::text)
 from commerce_private.debt_entries where business_id=p_business
 and request_id in (md5((operation.payload->>0)||p_request::text||':reversal')::uuid,
                   md5((operation.payload->>0)||p_request::text||':refund')::uuid));
end
$$;
create function public.credit_return_result(p_business uuid,p_request uuid)
returns jsonb language sql security invoker set search_path=''
return commerce_private.credit_return_result(p_business,p_request);
revoke all on function public.credit_return_result(uuid,uuid),commerce_private.credit_return_result(uuid,uuid) from public,anon;
grant execute on function public.credit_return_result(uuid,uuid),commerce_private.credit_return_result(uuid,uuid) to authenticated;

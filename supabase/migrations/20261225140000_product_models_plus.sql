-- Additive policy revision: PLUS 5, PRO/PREMIUM 20 shared business slots,
-- unchanged 5 MiB private bucket and 100-slot global pilot. Existing records are
-- grandfathered: no deletion at downgrade; eligible plans can read/replace
-- already-reserved slots and the owner can remove them on any plan.
create function commerce_private.product_model_plan_limit(p_plan text)
returns integer language sql immutable set search_path='' as $$
 select case p_plan when 'PLUS' then 5 when 'PRO' then 20 when 'PREMIUM' then 20 else 0 end
$$;
revoke all on function commerce_private.product_model_plan_limit(text) from public,anon,authenticated,service_role;

create or replace function public.product_model_access(p_business uuid,p_product uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare access_ok boolean; eligible boolean; manager boolean; model_present boolean; plan_cap integer:=0;
begin
 access_ok:=auth.uid() is not null and commerce_private.can_access(p_business,'read') and exists(select 1 from public.products where id=p_product and business_id=p_business);
 manager:=access_ok and exists(select 1 from public.businesses where id=p_business and owner_id=auth.uid());
 if access_ok then plan_cap:=commerce_private.product_model_plan_limit(commerce_private.effective_plan(p_business)); end if;
 eligible:=access_ok and plan_cap>0;
 select coalesce((select present from commerce_private.product_model_slots where business_id=p_business and product_id=p_product),false) into model_present;
 -- Only static policy version and the caller's own authorized business cap;
 -- never expose counts from other businesses or global occupancy.
 return jsonb_build_object('view',coalesce(eligible,false),'manage',coalesce(manager,false),
  'present',coalesce((eligible or manager) and model_present,false),
  'reserved',coalesce(manager and exists(select 1 from commerce_private.product_model_slots where business_id=p_business and product_id=p_product),false),
  'session',case when manager then auth.jwt()->>'session_id' end,'limits_version',2,'plan_cap',plan_cap);
end $$;
revoke all on function public.product_model_access(uuid,uuid) from public,anon,service_role;
grant execute on function public.product_model_access(uuid,uuid) to authenticated;

create or replace function public.product_model_reserve(p_business uuid,p_product uuid,p_actor uuid,p_session uuid,p_operation text)
returns uuid language plpgsql security definer set search_path='' as $$
declare slot commerce_private.product_model_slots; token uuid:=gen_random_uuid(); plan_cap integer;
begin
 if p_operation not in ('upload','remove') or p_operation is null then raise exception 'invalid operation' using errcode='22023'; end if;
 -- Acquire the existing pilot-wide reservation guard before evaluating slots
 -- and effective plan. Keep the exact owner, live session, confirmed-user,
 -- and product checks from policy 84.
 perform 1 from commerce_private.product_model_limit where singleton for update;
 if not exists(select 1 from public.businesses where id=p_business and owner_id=p_actor)
 or not exists(select 1 from public.products where id=p_product and business_id=p_business)
 or not exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=p_session and s.user_id=p_actor and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()))
 then raise exception 'permission denied' using errcode='42501'; end if;
 if p_operation='upload' then
   plan_cap:=commerce_private.product_model_plan_limit(commerce_private.effective_plan(p_business));
   if plan_cap=0 then raise exception 'plan PLUS or higher required' using errcode='42501'; end if;
 end if;
 select * into slot from commerce_private.product_model_slots where business_id=p_business and product_id=p_product for update;
 if not found then
   if p_operation='remove' then return null; end if;
   -- A downgrade may leave more occupied slots than the new tier admits.
   -- In that case only existing-slot replacement or removal can proceed.
   if (select count(*) from commerce_private.product_model_slots where business_id=p_business)>=plan_cap
      or (select count(*) from commerce_private.product_model_slots)>=100 then
     raise exception 'model capacity reached' using errcode='P0001';
   end if;
   insert into commerce_private.product_model_slots(business_id,product_id) values(p_business,p_product);
 elsif slot.lease is not null and slot.lease_until>clock_timestamp() then raise exception 'model is busy' using errcode='55P03'; end if;
 update commerce_private.product_model_slots set lease=token,lease_until=clock_timestamp()+interval '3 minutes',operation=p_operation where business_id=p_business and product_id=p_product;
 return token;
end $$;
revoke all on function public.product_model_reserve(uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.product_model_reserve(uuid,uuid,uuid,uuid,text) to service_role;
-- The existing finish routine and private bucket policy are not modified.

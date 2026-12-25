-- Private pilot for product GLB files. No existing product/customer data is altered.
create table commerce_private.product_model_limit(singleton boolean primary key default true check(singleton));
insert into commerce_private.product_model_limit default values;
-- Retain a slot after product deletion until cleanup, rather than orphaning an object
-- and allowing quota bypass. Serving always requires the product still exists.
create table commerce_private.product_model_slots(
 business_id uuid not null, product_id uuid not null, present boolean not null default false,
 lease uuid, lease_until timestamptz, operation text check(operation in ('upload','remove')),
 primary key(business_id,product_id)
);
alter table commerce_private.product_model_limit enable row level security;
alter table commerce_private.product_model_slots enable row level security;
revoke all on commerce_private.product_model_limit,commerce_private.product_model_slots from public,anon,authenticated,service_role;

-- A store owner can always remove an existing model; viewing/uploading requires PRO+.
create function public.product_model_access(p_business uuid,p_product uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare access_ok boolean; eligible boolean; manager boolean; model_present boolean;
begin
 access_ok:=auth.uid() is not null and commerce_private.can_access(p_business,'read') and exists(select 1 from public.products where id=p_product and business_id=p_business);
 manager:=access_ok and exists(select 1 from public.businesses where id=p_business and owner_id=auth.uid());
 eligible:=access_ok and commerce_private.effective_plan(p_business) in ('PRO','PREMIUM');
 select coalesce((select present from commerce_private.product_model_slots where business_id=p_business and product_id=p_product),false) into model_present;
 return jsonb_build_object('view',coalesce(eligible,false),'manage',coalesce(manager,false),'present',coalesce((eligible or manager) and model_present,false),'reserved',coalesce(manager and exists(select 1 from commerce_private.product_model_slots where business_id=p_business and product_id=p_product),false),'session',case when manager then auth.jwt()->>'session_id' end);
end $$;
revoke all on function public.product_model_access(uuid,uuid) from public,anon,service_role;
grant execute on function public.product_model_access(uuid,uuid) to authenticated;

-- Only the verified Edge server may reserve/finish a write. Recheck owner, active
-- Auth session, product and plan inside the same transaction. One fixed object
-- path per slot; 5 MiB per object, 20 objects/shop, 100 objects across the pilot.
create function public.product_model_reserve(p_business uuid,p_product uuid,p_actor uuid,p_session uuid,p_operation text)
returns uuid language plpgsql security definer set search_path='' as $$
declare slot commerce_private.product_model_slots; token uuid:=gen_random_uuid();
begin
 if p_operation not in ('upload','remove') or p_operation is null then raise exception 'invalid operation' using errcode='22023'; end if;
 if not exists(select 1 from public.businesses where id=p_business and owner_id=p_actor)
 or not exists(select 1 from public.products where id=p_product and business_id=p_business)
 or not exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=p_session and s.user_id=p_actor and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()))
 then raise exception 'permission denied' using errcode='42501'; end if;
 if p_operation='upload' and commerce_private.effective_plan(p_business) not in ('PRO','PREMIUM') then raise exception 'plan PRO required' using errcode='42501'; end if;
 perform 1 from commerce_private.product_model_limit where singleton for update;
 select * into slot from commerce_private.product_model_slots where business_id=p_business and product_id=p_product for update;
 if not found then
   if p_operation='remove' then return null; end if;
   if (select count(*) from commerce_private.product_model_slots where business_id=p_business)>=20 or (select count(*) from commerce_private.product_model_slots)>=100 then raise exception 'model capacity reached' using errcode='P0001'; end if;
   insert into commerce_private.product_model_slots(business_id,product_id) values(p_business,p_product);
 elsif slot.lease is not null and slot.lease_until>clock_timestamp() then raise exception 'model is busy' using errcode='55P03'; end if;
 update commerce_private.product_model_slots set lease=token,lease_until=clock_timestamp()+interval '3 minutes',operation=p_operation where business_id=p_business and product_id=p_product;
 return token;
end $$;
create function public.product_model_finish(p_business uuid,p_product uuid,p_lease uuid,p_operation text,p_success boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_success and p_operation='remove' then
   delete from commerce_private.product_model_slots where business_id=p_business and product_id=p_product and lease=p_lease and operation=p_operation;
 else
   update commerce_private.product_model_slots set present=case when p_success and p_operation='upload' then true else present end,lease=null,lease_until=null,operation=null where business_id=p_business and product_id=p_product and lease=p_lease and operation=p_operation;
 end if;
 return found;
end $$;
revoke all on function public.product_model_reserve(uuid,uuid,uuid,uuid,text),public.product_model_finish(uuid,uuid,uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.product_model_reserve(uuid,uuid,uuid,uuid,text),public.product_model_finish(uuid,uuid,uuid,text,boolean) to service_role;

-- Supabase Storage metadata is managed only by the Storage API after setup.
-- Local SQL-only fixtures don't have the storage schema.
do $$ begin
 if to_regclass('storage.buckets') is not null then
   execute $sql$insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('tovarix-product-models','tovarix-product-models',false,5242880,array['model/gltf-binary']) on conflict(id) do nothing$sql$;
   if to_regclass('storage.objects') is not null then
     execute $sql$create policy product_models_edge_only on storage.objects as restrictive for all to anon,authenticated using (bucket_id<>'tovarix-product-models') with check (bucket_id<>'tovarix-product-models')$sql$;
   end if;
 end if;
end $$;

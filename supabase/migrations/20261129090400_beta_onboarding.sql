-- Additive beta candidate only. Does not enable signup or change any production setting.
create table commerce_private.onboarding_requests (
 actor_id uuid not null references auth.users(id), request_id uuid not null,
 payload jsonb not null, business_id uuid not null references public.businesses(id),
 primary key(actor_id,request_id)
);
alter table commerce_private.onboarding_requests enable row level security;
revoke all on commerce_private.onboarding_requests from public,anon,authenticated;

-- Also cover legacy RPCs: none may bypass email verification by using an older endpoint.
create function commerce_private.guard_business_onboarding()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or new.owner_id<>auth.uid() or not exists(
   select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null
     and (banned_until is null or banned_until<=now())
 ) then raise exception 'confirmed active owner required' using errcode='42501'; end if;
 if nullif(auth.jwt()->>'session_id','') is not null and not exists(
   select 1 from auth.sessions where id=(auth.jwt()->>'session_id')::uuid and user_id=auth.uid()
 ) then raise exception 'session revoked' using errcode='42501'; end if;
 return new;
end
$$;
revoke all on function commerce_private.guard_business_onboarding() from public,anon,authenticated;
create trigger verified_business_owner before insert on public.businesses
 for each row execute function commerce_private.guard_business_onboarding();

create function commerce_private.onboard_business(p_request uuid,p_name text,p_store text,p_type text,p_address text,p_unit text,p_register text)
returns uuid language plpgsql security definer set search_path='' as $$
declare prior commerce_private.onboarding_requests; result uuid; payload jsonb;
begin
 if auth.uid() is null or not exists(select 1 from auth.users where id=auth.uid()
   and email_confirmed_at is not null and (banned_until is null or banned_until<=now())) then
   raise exception 'confirmed active owner required' using errcode='42501'; end if;
 if nullif(auth.jwt()->>'session_id','') is not null and not exists(
   select 1 from auth.sessions where id=(auth.jwt()->>'session_id')::uuid and user_id=auth.uid()
 ) then raise exception 'session revoked' using errcode='42501'; end if;
 if p_request is null then raise exception 'request required'; end if;
 payload:=jsonb_build_array(p_name,p_store,p_type,p_address,p_unit,p_register);
 perform pg_advisory_xact_lock(hashtextextended('onboard:'||auth.uid()::text,0));
 select * into prior from commerce_private.onboarding_requests where actor_id=auth.uid() and request_id=p_request;
 if found then
   if prior.payload<>payload then raise exception 'request mismatch'; end if;
   return prior.business_id;
 end if;
 result:=commerce_private.open_business_v04(p_name,p_store,p_type,p_address,p_unit,p_register);
 insert into commerce_private.onboarding_requests values(auth.uid(),p_request,payload,result);
 insert into public.audit_log(business_id,actor_id,action,detail)
   values(result,auth.uid(),'business.onboard',jsonb_build_object('request',p_request));
 return result;
end
$$;
create function public.onboard_business(p_request uuid,p_name text,p_store text,p_type text,p_address text,p_unit text,p_register text)
returns uuid language sql security invoker set search_path=''
return commerce_private.onboard_business(p_request,p_name,p_store,p_type,p_address,p_unit,p_register);
revoke all on function public.onboard_business(uuid,text,text,text,text,text,text),
 commerce_private.onboard_business(uuid,text,text,text,text,text,text) from public,anon;
grant execute on function public.onboard_business(uuid,text,text,text,text,text,text),
 commerce_private.onboard_business(uuid,text,text,text,text,text,text) to authenticated;

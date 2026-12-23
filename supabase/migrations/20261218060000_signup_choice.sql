-- Keep the existing eligibility checks, duration and invitation flows.
alter table commerce_private.onboarding_requests add column premium_choice boolean;
-- A private transaction-scoped guard replaces a managed-service-restricted GUC.
create table commerce_private.declined_trial_context (
 actor_id uuid not null,
 tx pg_catalog.xid8 not null,
 primary key(actor_id,tx)
);
alter table commerce_private.declined_trial_context enable row level security;
revoke all on commerce_private.declined_trial_context from public,anon,authenticated,service_role;
create function commerce_private.skip_declined_trial() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.owner_id=auth.uid() and exists(select 1 from commerce_private.declined_trial_context g where g.actor_id=new.owner_id and g.tx=pg_catalog.pg_current_xact_id()) then return null; end if;
 return new;
end $$;
revoke all on function commerce_private.skip_declined_trial() from public,anon,authenticated;
create trigger skip_declined_trial before insert on commerce_private.trial_history
for each row execute function commerce_private.skip_declined_trial();

create function public.onboard_with_choice(p_request uuid,p_name text,p_store text,p_type text,p_address text,p_unit text,p_register text,p_premium boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; prior boolean;
begin
 if auth.uid() is null or p_premium is null then raise exception 'choice required';end if;
 perform pg_advisory_xact_lock(hashtextextended('onboard:'||auth.uid()::text,0));
 select premium_choice into prior from commerce_private.onboarding_requests where actor_id=auth.uid() and request_id=p_request;
 if found and prior is distinct from p_premium then raise exception 'request mismatch';end if;
 if not p_premium then insert into commerce_private.declined_trial_context(actor_id,tx) values(auth.uid(),pg_catalog.pg_current_xact_id());end if;
 result:=commerce_private.onboard_business(p_request,p_name,p_store,p_type,p_address,p_unit,p_register);
 update commerce_private.onboarding_requests set premium_choice=p_premium where actor_id=auth.uid() and request_id=p_request and premium_choice is null;
 delete from commerce_private.declined_trial_context where actor_id=auth.uid() and tx=pg_catalog.pg_current_xact_id();
 return result;
end $$;
revoke all on function public.onboard_with_choice(uuid,text,text,text,text,text,text,boolean) from public,anon;
grant execute on function public.onboard_with_choice(uuid,text,text,text,text,text,text,boolean) to authenticated;

-- This is an advisory check only. initialize_subscription still decides atomically.
create function public.signup_trial_available() returns boolean
language sql stable security definer set search_path='' as $$
 select exists (
   select 1 from auth.users u
   where u.id=auth.uid() and u.email_confirmed_at is not null and nullif(trim(u.email),'') is not null
   and not exists(select from commerce_private.preview_self_signups where user_id=u.id)
   and not exists(select from public.businesses where owner_id=u.id)
   and not exists(select from commerce_private.trial_history h where h.owner_id=u.id
     or h.verified_email_digest=sha256(convert_to(lower(trim(u.email)),'UTF8')))
 )
$$;
revoke all on function public.signup_trial_available() from public,anon;
grant execute on function public.signup_trial_available() to authenticated;

-- Account provisioning only: no change to signups or existing owner/member records.
alter table public.members add column staff_login text;
create table commerce_private.staff_login_requests(
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 actor_id uuid not null references auth.users on delete cascade, session_id uuid not null,
 login text not null, display_name text not null, role text not null, permissions text[] not null,
 issued_at timestamptz not null default clock_timestamp(), consumed boolean not null default false
);
create index staff_login_requests_shop_time on commerce_private.staff_login_requests(business_id,issued_at);
create index staff_login_requests_time on commerce_private.staff_login_requests(issued_at);
alter table commerce_private.staff_login_requests enable row level security;
revoke all on commerce_private.staff_login_requests from public,anon,authenticated,service_role;

-- Caller has to be an active, confirmed owner in an existing session. Serialize the
-- seat check against legacy set_staff using its existing business row lock.
create function commerce_private.check_staff_actor(p_business uuid,p_actor uuid,p_session uuid)
returns void language plpgsql security definer set search_path='' as $$
declare seats integer;
begin
 perform 1 from public.businesses where id=p_business and owner_id=p_actor for update;
 if not found or not exists(select from auth.sessions s join auth.users u on u.id=s.user_id
   where s.id=p_session and s.user_id=p_actor and u.email_confirmed_at is not null
     and (u.banned_until is null or u.banned_until<=now()))
 then raise exception 'permission denied' using errcode='42501'; end if;
 select p.technical_employee_limit into seats from public.subscriptions s join public.plan_catalog p
   on p.id=commerce_private.effective_plan(s.business_id) where s.business_id=p_business for share of s;
 if (select count(*) from public.members where business_id=p_business)>=coalesce(seats,0)
 then raise exception 'employee limit reached' using errcode='P0001'; end if;
end $$;
revoke all on function commerce_private.check_staff_actor(uuid,uuid,uuid) from public,anon,authenticated,service_role;

create function commerce_private.prepare_staff_login(p_business uuid,p_login text,p_name text,p_role text,p_permissions text[],p_digest text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); sid uuid:=(auth.jwt()->>'session_id')::uuid; who text:=p_login||'@staff.tovarix.invalid'; req uuid;
begin
 perform commerce_private.check_staff_actor(p_business,actor,sid);
 if p_login is null or p_login!~'^[a-z][a-z0-9._-]{2,31}$' or p_name is null or length(btrim(p_name)) not between 1 and 100
 or p_role is null or p_role not in ('admin','cashier','manager','warehouse','accountant')
 or p_permissions is null or array_position(p_permissions,null) is not null or cardinality(p_permissions)>14
 or not (p_permissions <@ array['sell','discount','inventory','catalog','stores','analytics','audit','staff','supplier','customer','ai','returns','cost','profit'])
 or p_digest is null or p_digest!~'^[0-9a-f]{64}$'
 then raise exception 'invalid fields' using errcode='22023'; end if;
 -- Delete expired reservations only when preparing a new request; never store passwords.
 delete from commerce_private.staff_login_requests where issued_at<now()-interval '10 minutes';
 delete from commerce_private.control_invite_permits where email like '%@staff.tovarix.invalid' and expires_at<=now();
 if (select count(*) from commerce_private.staff_login_requests where business_id=p_business and issued_at>=now()-interval '10 minutes')>=20
 then raise exception 'too many attempts' using errcode='P0002'; end if;
 if exists(select from auth.users where lower(email)=who) then raise exception 'login unavailable' using errcode='23505'; end if;
 insert into commerce_private.staff_login_requests(business_id,actor_id,session_id,login,display_name,role,permissions)
 values(p_business,actor,sid,p_login,btrim(p_name),p_role,p_permissions) returning id into req;
 insert into commerce_private.control_invite_permits(email,proof_digest,expires_at) values(who,decode(p_digest,'hex'),now()+interval '3 minutes');
 return req;
end $$;
create function public.prepare_staff_login(p_business uuid,p_login text,p_name text,p_role text,p_permissions text[],p_digest text)
returns uuid language sql security invoker set search_path=''
return commerce_private.prepare_staff_login(p_business,p_login,p_name,p_role,p_permissions,p_digest);
revoke all on function commerce_private.prepare_staff_login(uuid,text,text,text,text[],text),public.prepare_staff_login(uuid,text,text,text,text[],text) from public,anon;
grant execute on function commerce_private.prepare_staff_login(uuid,text,text,text,text[],text), public.prepare_staff_login(uuid,text,text,text,text[],text) to authenticated;

-- Reserved login addresses always require the one-use proof, even if public
-- signup is open. Run before tovarix_require_auth_invitation, which consumes
-- and strips the proof. A failed transaction restores the unused permit.
create function commerce_private.staff_proof_required() returns trigger language plpgsql security definer set search_path='' as $$
declare proof text:=coalesce(new.raw_user_meta_data->>'tovarix_control_invite_proof','');
begin
 if lower(coalesce(new.email,'')) like '%@staff.tovarix.invalid' then
   if new.invited_at is not null or proof!~'^[0-9a-f]{64}$'
   then raise exception 'staff account unavailable' using errcode='42501'; end if;
   perform 1 from commerce_private.control_invite_permits
     where email=lower(new.email) and expires_at>clock_timestamp()
       and proof_digest=pg_catalog.sha256(pg_catalog.convert_to(proof,'UTF8')) for update;
   if not found then raise exception 'staff account unavailable' using errcode='42501'; end if;
 end if;
 return new;
end $$;
revoke all on function commerce_private.staff_proof_required() from public,anon,authenticated,service_role;
create trigger tovarix_00_staff_proof before insert on auth.users for each row execute function commerce_private.staff_proof_required();

-- GoTrue's Admin API inserts auth.users, then sets trusted app_metadata and
-- confirms the identity in the SAME transaction. A deferred constraint
-- trigger must inspect the finalized row, not the initial INSERT's NEW.
-- A public signup cannot set trusted app_metadata, and any missing marker,
-- confirmation or invalid owner/seat rolls back the entire Auth transaction.
create function commerce_private.attach_staff_on_signup() returns trigger language plpgsql security definer set search_path='' as $$
declare r commerce_private.staff_login_requests; ref text; confirmed timestamptz;
begin
 select to_jsonb(u)->'raw_app_meta_data'->>'tovarix_staff_request',u.email_confirmed_at
   into ref,confirmed from auth.users u where u.id=new.id;
 if lower(coalesce(new.email,'')) not like '%@staff.tovarix.invalid' then
   if ref is not null then raise exception 'staff account unavailable' using errcode='42501'; end if;
   return new;
 end if;
 if confirmed is null or ref is null or ref!~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    or exists(select 1 from commerce_private.control_invite_permits where email=lower(new.email))
 then raise exception 'staff account unavailable' using errcode='42501'; end if;
 select * into r from commerce_private.staff_login_requests where id=ref::uuid and not consumed
    and issued_at>clock_timestamp()-interval '3 minutes' and login||'@staff.tovarix.invalid'=lower(new.email) for update;
 if not found then raise exception 'staff account unavailable' using errcode='42501'; end if;
 perform commerce_private.check_staff_actor(r.business_id,r.actor_id,r.session_id);
 insert into public.members(business_id,user_id,role,permissions,display_name,staff_login)
  values(r.business_id,new.id,r.role,r.permissions,r.display_name,r.login);
 insert into public.audit_log(business_id,actor_id,action,detail) values(r.business_id,r.actor_id,'staff.created',jsonb_build_object('user',new.id,'role',r.role));
 update commerce_private.staff_login_requests set consumed=true where id=r.id;
 return new;
end $$;
revoke all on function commerce_private.attach_staff_on_signup() from public,anon,authenticated,service_role;
create constraint trigger tovarix_staff_signup after insert on auth.users deferrable initially deferred
 for each row execute function commerce_private.attach_staff_on_signup();

create function commerce_private.lock_staff_address() returns trigger language plpgsql set search_path='' as $$
begin
 if new.email is distinct from old.email and (lower(coalesce(old.email,'')) like '%@staff.tovarix.invalid' or lower(coalesce(new.email,'')) like '%@staff.tovarix.invalid')
 then raise exception 'managed employee login' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function commerce_private.lock_staff_address() from public,anon,authenticated,service_role;
create trigger tovarix_managed_email before update of email on auth.users for each row execute function commerce_private.lock_staff_address();

-- Managed identities cannot activate a shop/trial of their own even after removal.
create function commerce_private.guard_staff_shop() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from auth.users where id=new.owner_id and lower(email) like '%@staff.tovarix.invalid')
 then raise exception 'staff account cannot own shop' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function commerce_private.guard_staff_shop() from public,anon,authenticated,service_role;
create trigger tovarix_managed_staff_business before insert or update of owner_id on public.businesses for each row execute function commerce_private.guard_staff_shop();

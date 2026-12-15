-- Opt-in for an isolated Auth project only. Never enable on the shared Tvx project.
alter table commerce_private.platform_settings add column preview_self_signup boolean not null default false;
create table commerce_private.preview_self_signups (
  user_id uuid primary key references auth.users on delete cascade,
  shop_name text not null check (length(shop_name) between 2 and 100),
  business_id uuid unique references public.businesses
);
alter table commerce_private.preview_self_signups enable row level security;
revoke all on commerce_private.preview_self_signups from public,anon,authenticated,service_role;

create function public.preview_self_signup_open()
returns boolean language sql stable security definer set search_path=''
return coalesce((select preview_self_signup from commerce_private.platform_settings where singleton),false);
revoke all on function public.preview_self_signup_open() from public;
grant execute on function public.preview_self_signup_open() to anon,authenticated;

-- Preserve the invite-only gate and its server-issued invitation proofs.
create or replace function commerce_private.require_auth_invitation()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  proof text := new.raw_user_meta_data->>'tovarix_control_invite_proof';
  request jsonb := new.raw_user_meta_data->'preview_shop';
begin
  new.raw_user_meta_data := new.raw_user_meta_data - 'tovarix_control_invite_proof';
  if new.invited_at is not null then return new; end if;
  if proof ~ '^[0-9a-f]{64}$' then
    delete from commerce_private.control_invite_permits
    where email=pg_catalog.lower(new.email) and expires_at>pg_catalog.clock_timestamp()
      and proof_digest=pg_catalog.sha256(pg_catalog.convert_to(proof,'UTF8'));
    if found then
      new.raw_user_meta_data:=new.raw_user_meta_data-'preview_shop';
      return new;
    end if;
  end if;
  if public.preview_self_signup_open() and request is not null then
    if nullif(new.email,'') is null
      or jsonb_typeof(request)<>'string'
      or length(btrim(new.raw_user_meta_data->>'preview_shop')) not between 2 and 100
      or coalesce(new.raw_user_meta_data->>'contact_phone','') !~ '^\+998[1-9][0-9]{8}$'
      or new.raw_user_meta_data->>'terms_revision' is distinct from 'pilot-v0.4'
      or length(coalesce(btrim(new.raw_user_meta_data->>'given_name'),'')) not between 1 and 80
      or length(coalesce(btrim(new.raw_user_meta_data->>'family_name'),'')) not between 1 and 80
      or length(coalesce(new.raw_user_meta_data->>'middle_name',''))>80
      or coalesce(new.raw_user_meta_data->>'language','') not in ('uz','ru','en') then
      raise exception 'invalid preview signup' using errcode='22023';
    end if;
    return new;
  end if;
  if not public.preview_self_signup_open() and commerce_private.registration_open() then return new; end if;
  raise exception 'Registration is by invitation only' using errcode='42501';
end
$$;

create function commerce_private.capture_preview_signup()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.invited_at is null and public.preview_self_signup_open() and new.raw_user_meta_data ? 'preview_shop' then
    insert into commerce_private.preview_self_signups(user_id,shop_name)
      values(new.id,btrim(new.raw_user_meta_data->>'preview_shop'));
  end if;
  return new;
end
$$;
revoke all on function commerce_private.capture_preview_signup() from public,anon,authenticated;
create trigger tovarix_capture_preview_signup after insert on auth.users
  for each row execute function commerce_private.capture_preview_signup();

-- Auth autoconfirm represents a policy decision, not proof of platform identity.
create or replace function commerce_private.control_eligible()
returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null
    and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=auth.uid())
    and not exists(select 1 from commerce_private.preview_self_signups p where p.user_id=auth.uid())
    and exists (
      select 1 from commerce_private.platform_admins a join auth.users u on u.id=a.user_id
      where a.user_id=auth.uid() and a.role='SUPER_ADMIN' and u.email_confirmed_at is not null
        and (u.banned_until is null or u.banned_until<=now())
    )
$$;

create or replace function commerce_private.initialize_subscription()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  email_digest bytea;
  claimed uuid;
  started timestamptz:=statement_timestamp();
begin
  if exists(select 1 from commerce_private.preview_self_signups where user_id=new.owner_id) then
    insert into public.subscriptions(business_id) values(new.id);
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('trial:'||new.owner_id,0));
  select sha256(convert_to(lower(trim(email)),'UTF8')) into email_digest
    from auth.users where id=new.owner_id and email_confirmed_at is not null and nullif(trim(email),'') is not null;
  if email_digest is not null and not exists(select 1 from public.businesses where owner_id=new.owner_id and id<>new.id) then
    insert into commerce_private.trial_history(owner_id,verified_email_digest,business_id,started_at,ends_at)
      values(new.owner_id,email_digest,new.id,started,started+interval '720 hours')
      on conflict do nothing returning owner_id into claimed;
  end if;
  insert into public.subscriptions(business_id,trial_started_at,trial_until)
    values(new.id,case when claimed is not null then started end,case when claimed is not null then started+interval '720 hours' end);
  return new;
end
$$;

create function public.finish_preview_signup()
returns uuid language plpgsql security definer set search_path='' as $$
declare entry commerce_private.preview_self_signups; shop uuid;
begin
  select * into entry from commerce_private.preview_self_signups where user_id=auth.uid() for update;
  if not found then return null; end if;
  if not exists(select 1 from auth.users u join auth.sessions s on s.user_id=u.id
    where u.id=auth.uid() and s.id::text=auth.jwt()->>'session_id' and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<=now())) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if entry.business_id is not null then return entry.business_id; end if;
  if not public.preview_self_signup_open() then raise exception 'signup unavailable' using errcode='42501'; end if;
  if not commerce_private.complete_profile() then raise exception 'profile required' using errcode='22023'; end if;
  shop:=commerce_private.onboard_business(entry.user_id,entry.shop_name,'Asosiy filial','grocery','','piece','Asosiy kassa');
  update commerce_private.preview_self_signups set business_id=shop where user_id=entry.user_id;
  return shop;
end
$$;
revoke all on function public.finish_preview_signup() from public,anon;
grant execute on function public.finish_preview_signup() to authenticated;

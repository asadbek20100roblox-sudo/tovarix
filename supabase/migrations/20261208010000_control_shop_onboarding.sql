-- Pending onboarding is private. The existing tenant and subscription tables are written on acceptance.
alter table public.businesses add column time_zone text not null default 'Asia/Tashkent'
  check (time_zone = 'Asia/Tashkent');

create table commerce_private.shop_invitations (
  id uuid primary key,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  name text not null,
  owner_name text not null,
  phone text not null unique check (phone ~ '^\+998[1-9][0-9]{8}$'),
  email text not null unique,
  address text,
  trial boolean not null,
  delivery text not null check (delivery in ('sending','sent','failed')),
  attempt uuid not null,
  sent_at timestamptz not null,
  expires_at timestamptz not null,
  attempts integer not null default 1 check (attempts between 1 and 8),
  owner_id uuid references auth.users(id),
  business_id uuid unique references public.businesses(id),
  activated_at timestamptz
);
alter table commerce_private.shop_invitations enable row level security;
revoke all on commerce_private.shop_invitations from public,anon,authenticated,service_role;

create function public.control_shop_invite_prepare(p_id uuid,p_proof_digest text,p_shop jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  item commerce_private.shop_invitations;
  email_address text := lower(btrim(p_shop->>'email'));
  contact_phone text := regexp_replace(p_shop->>'phone','[[:space:]()-]','','g');
  company text := btrim(p_shop->>'name');
  owner_label text := btrim(p_shop->>'owner');
  location text := nullif(btrim(p_shop->>'address'),'');
  trial_plan boolean := p_shop->>'plan' = 'trial';
  issued timestamptz := clock_timestamp();
  recovery_owner uuid;
begin
  if not commerce_private.is_super_admin() then raise exception 'permission denied' using errcode='42501'; end if;
  if p_id is null or p_proof_digest is null or p_proof_digest !~ '^[a-f0-9]{64}$' then raise exception 'invalid request' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('control-shop:'||p_id,0));
  select * into item from commerce_private.shop_invitations where id=p_id for update;
  if p_shop is not null then
    if email_address is null or length(email_address)>254 or email_address !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      or contact_phone is null or contact_phone !~ '^\+998[1-9][0-9]{8}$'
      or company is null or length(company) not between 2 and 100
      or owner_label is null or length(owner_label) not between 2 and 100
      or length(location)>250 or coalesce(p_shop->>'plan','') not in ('free','trial') then
      raise exception 'invalid shop fields' using errcode='22023';
    end if;
    if item.id is not null then
      if (item.name,item.owner_name,item.phone,item.email,item.address,item.trial)
          is distinct from (company,owner_label,contact_phone,email_address,location,trial_plan) then
        raise exception 'request mismatch' using errcode='22023';
      end if;
      return jsonb_build_object('id',item.id,'dispatch',false);
    end if;
    perform pg_advisory_xact_lock(hashtextextended('control-shop-email:'||email_address,0));
    if exists(select 1 from auth.users u where lower(u.email)=email_address) then
      raise exception 'email already registered' using errcode='23505';
    end if;
    insert into commerce_private.shop_invitations
      (id,created_by,name,owner_name,phone,email,address,trial,delivery,attempt,sent_at,expires_at)
    values(p_id,auth.uid(),company,owner_label,contact_phone,email_address,location,trial_plan,'sending',gen_random_uuid(),issued,issued+interval '1 hour')
    returning * into item;
  else
    if item.id is null or item.business_id is not null then raise exception 'invitation unavailable' using errcode='22023'; end if;
    select u.id into recovery_owner from auth.users u where lower(u.email)=item.email
      and u.email_confirmed_at is not null
      and (u.id=item.owner_id or (item.owner_id is null and u.invited_at>=item.created_at));
    if item.sent_at > issued-interval '1 minute' or item.attempts>=8 then
      raise exception 'invitation retry limit' using errcode='P0001';
    end if;
    update commerce_private.shop_invitations set delivery='sending', attempt=gen_random_uuid(),
      attempts=attempts+1,sent_at=issued,expires_at=issued+interval '1 hour'
      where id=item.id returning * into item;
  end if;
  insert into commerce_private.control_invite_permits(email,proof_digest,expires_at)
    values(item.email,decode(p_proof_digest,'hex'),issued+interval '2 minutes')
    on conflict(email) do update set proof_digest=excluded.proof_digest,issued_at=excluded.issued_at,expires_at=excluded.expires_at
    where commerce_private.control_invite_permits.expires_at<=issued
       or exists(select 1 from commerce_private.shop_invitations s where s.email=item.email and s.id=p_id and s.attempts>1);
  if not found then raise exception 'pending invitation' using errcode='P0001'; end if;
  insert into commerce_private.platform_audit(actor,action,detail)
    values(auth.uid(),case when p_shop is null then 'shop.invite.resend' else 'shop.invite.request' end, jsonb_build_object('request',p_id,'attempt',item.attempt));
  return jsonb_build_object('id',item.id,'dispatch',true,'email',item.email,'attempt',item.attempt,'recovery_owner',recovery_owner);
end $$;

create function public.control_shop_invite_result(p_id uuid,p_attempt uuid,p_digest text,p_owner uuid default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare item commerce_private.shop_invitations;
begin
  select * into item from commerce_private.shop_invitations where id=p_id and attempt=p_attempt and delivery='sending' for update;
  if not found then return false; end if;
  if p_owner is not null and not exists(select 1 from auth.users u where u.id=p_owner and lower(u.email)=item.email and u.invited_at is not null) then
    return false;
  end if;
  delete from commerce_private.control_invite_permits where email=item.email and proof_digest=decode(p_digest,'hex');
  update commerce_private.shop_invitations set delivery=case when p_owner is null then 'failed' else 'sent' end,
    owner_id=coalesce(p_owner,item.owner_id) where id=p_id;
  insert into commerce_private.platform_audit(actor,action,detail)
    values(item.created_by,case when p_owner is null then 'shop.invite.failed' else 'shop.invite.sent' end,jsonb_build_object('request',p_id,'attempt',p_attempt));
  return true;
end $$;

create function public.control_shop_list(p_search text default '',p_status text default 'all',p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not commerce_private.is_super_admin() then raise exception 'permission denied' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc nulls last,q.id) from (
    select x.* from (
      select i.id,i.name,i.owner_name,i.phone,i.email,i.address,i.trial,i.delivery,i.expires_at,i.created_at,
        i.business_id,i.activated_at,s.trial_until,commerce_private.effective_plan(i.business_id) as plan,
        case when i.business_id is not null then 'active'
          when i.expires_at<=now() then 'expired'
          when a.email_confirmed_at is not null then 'setup' else 'pending' end as status
      from commerce_private.shop_invitations i
      left join auth.users a on a.id=i.owner_id
      left join public.subscriptions s on s.business_id=i.business_id
      union all
      select b.id,b.name,nullif(concat_ws(' ',p.given_name,p.family_name),''),p.contact_phone,a.email,b.business_address,
        coalesce(s.trial_until>now(),false),'existing',null,
        (select min(st.created_at) from public.stores st where st.business_id=b.id),
        b.id,null,s.trial_until,commerce_private.effective_plan(b.id),'active'
      from public.businesses b join auth.users a on a.id=b.owner_id
      left join public.profiles p on p.user_id=b.owner_id
      left join public.subscriptions s on s.business_id=b.id
      where not exists(select 1 from commerce_private.shop_invitations i where i.business_id=b.id)
    ) x
    where (p_status='all' or x.status=p_status)
      and (coalesce(p_search,'')='' or strpos(lower(concat_ws(' ',x.name,x.owner_name,x.email,x.phone)),lower(left(btrim(p_search),100)))>0)
    order by x.created_at desc nulls last,x.id
    limit 26 offset greatest(0,least(coalesce(p_offset,0),10000))
  ) q),'[]'::jsonb);
end $$;

create function commerce_private.shop_invite_owner(p_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from commerce_private.shop_invitations i
    join auth.users u on u.id=i.owner_id join auth.sessions s on s.user_id=u.id
    where i.id=p_id and u.id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
      and u.email_confirmed_at is not null and lower(u.email)=i.email
      and (u.banned_until is null or u.banned_until<=now())
  )
$$;
revoke all on function commerce_private.shop_invite_owner(uuid) from public,anon,authenticated;

create function public.shop_invitation_preview(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item commerce_private.shop_invitations;
begin
  if not commerce_private.shop_invite_owner(p_id) then raise exception 'invitation unavailable' using errcode='42501'; end if;
  select * into item from commerce_private.shop_invitations where id=p_id;
  if item.business_id is null and (item.delivery<>'sent' or item.expires_at<=clock_timestamp()) then
    raise exception 'invitation expired' using errcode='22023';
  end if;
  return jsonb_build_object('name',item.name,'email',item.email,'active',item.business_id is not null);
end $$;

create function public.accept_shop_invitation(p_id uuid,p_accept_terms boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare item commerce_private.shop_invitations; created uuid; first_name text; last_name text;
begin
  select * into item from commerce_private.shop_invitations where id=p_id for update;
  if not commerce_private.shop_invite_owner(p_id) then raise exception 'invitation unavailable' using errcode='42501'; end if;
  if item.business_id is not null then return item.business_id; end if;
  if not exists(select 1 from auth.users where id=auth.uid() and nullif(encrypted_password,'') is not null) then
    raise exception 'password required' using errcode='22023';
  end if;
  if p_accept_terms is distinct from true then raise exception 'terms required' using errcode='22023'; end if;
  if item.delivery<>'sent' or item.expires_at<=clock_timestamp() then raise exception 'invitation expired' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('onboard:'||auth.uid(),0));
  created:=commerce_private.open_business_v04(item.name,'Asosiy filial','grocery',item.address,'piece','Asosiy kassa');
  if not item.trial then
    delete from commerce_private.trial_history where business_id=created;
    update public.subscriptions set trial_started_at=null,trial_until=null where business_id=created;
  elsif not exists(select 1 from public.subscriptions s where s.business_id=created and s.trial_until is not null) then
    raise exception 'trial is unavailable' using errcode='22023';
  end if;
  first_name:=split_part(item.owner_name,' ',1);
  last_name:=nullif(btrim(substr(item.owner_name,length(first_name)+1)),'');
  if last_name is not null then
    insert into public.profiles(user_id,given_name,family_name,contact_phone,language,terms_revision)
      values(auth.uid(),left(first_name,80),left(last_name,80),item.phone,'uz','control-shop-v1')
      on conflict(user_id) do nothing;
  end if;
  update commerce_private.shop_invitations set business_id=created,activated_at=now() where id=p_id;
  insert into public.audit_log(business_id,actor_id,action,detail) values(created,auth.uid(),'business.onboard',jsonb_build_object('request',p_id,'channel','control'));
  insert into commerce_private.platform_audit(actor,action,detail) values(item.created_by,'shop.invite.activated',jsonb_build_object('request',p_id,'business',created));
  return created;
end $$;

revoke all on function public.control_shop_invite_prepare(uuid,text,jsonb),public.control_shop_list(text,text,integer),
  public.accept_shop_invitation(uuid,boolean),public.shop_invitation_preview(uuid),
  public.control_shop_invite_result(uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.control_shop_invite_prepare(uuid,text,jsonb),public.control_shop_list(text,text,integer),
  public.accept_shop_invitation(uuid,boolean),public.shop_invitation_preview(uuid) to authenticated;
grant execute on function public.control_shop_invite_result(uuid,uuid,text,uuid) to service_role;

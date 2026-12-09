-- Owner approval only. This is an operator script, not a migration or RPC.
begin;
do $approval$
declare
  owner_uid constant uuid := '__VERIFIED_UID__'::uuid;
  owner_email constant text := '__VERIFIED_EMAIL__';
  existing commerce_private.platform_admins%rowtype;
begin
  if current_user <> 'postgres' then
    raise exception 'Run through a trusted project administrator SQL session' using errcode='42501';
  end if;

  lock table commerce_private.platform_admins in share row exclusive mode;
  perform 1 from auth.users
    where id=owner_uid and lower(email)=lower(owner_email)
      and email_confirmed_at is not null and (banned_until is null or banned_until<=now())
    for share;
  if not found then raise exception 'Confirmed active owner does not match'; end if;

  select * into existing from commerce_private.platform_admins where user_id=owner_uid;
  if found and existing.role='SUPER_ADMIN' and existing.login_alias='ADMIN63' then
    return;
  end if;
  if found and (existing.role<>'SUPER_ADMIN' or existing.login_alias is not null) then
    raise exception 'Owner already has an incompatible role or alias';
  end if;
  if exists(select 1 from commerce_private.platform_audit
    where actor=owner_uid and action='control.owner.alias.bound') then
    raise exception 'This owner approval has already been consumed';
  end if;
  if exists(select 1 from commerce_private.platform_admins where login_alias='ADMIN63') then
    raise exception 'ADMIN63 is already bound to another UID';
  end if;
  if exists(select 1 from commerce_private.platform_admins a join auth.users u on u.id=a.user_id
    where a.role='SUPER_ADMIN' and a.user_id<>owner_uid and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until<=now())) then
    raise exception 'Another active confirmed SUPER_ADMIN already exists';
  end if;
  insert into commerce_private.platform_admins(user_id,role,login_alias)
    values(owner_uid,'SUPER_ADMIN','ADMIN63')
    on conflict(user_id) do update set login_alias=excluded.login_alias;
  insert into commerce_private.platform_audit(actor,action,detail)
    values(owner_uid,'control.owner.alias.bound',jsonb_build_object('channel','studio.sql','alias','ADMIN63'));
end
$approval$;
commit;

select exists(select 1 from commerce_private.platform_admins
  where user_id='__VERIFIED_UID__'::uuid and role='SUPER_ADMIN' and login_alias='ADMIN63') as admin63_bound;

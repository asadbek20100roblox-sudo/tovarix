-- Archive affects directory visibility only. Test markers are exclusively provisioned
-- by trusted fixture tooling, never by account metadata or this API.
create table commerce_private.directory_state(
 account uuid primary key references auth.users(id) on delete cascade,
 archived boolean not null default false,
 test_fixture boolean not null default false
);
alter table commerce_private.directory_state enable row level security;
revoke all on commerce_private.directory_state from public,anon,authenticated;

create function public.control_directory(p_query text default '',p_offset int default 0,p_filter int default 0,
 p_sort boolean default false,p_target uuid default null,p_action text default null,p_reason text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 term text:=lower(trim(p_query)); target auth.users; entry commerce_private.directory_state;
 fk record; linked boolean;
begin
 if not coalesce(commerce_private.is_super_admin(),false) then raise exception 'permission denied' using errcode='42501';end if;
 if p_action is not null then
  if p_target is null or p_target=auth.uid() or coalesce(length(trim(p_reason)),0) not between 4 and 300
     or exists(select from commerce_private.platform_admins where user_id=p_target)
     then raise exception 'account unavailable' using errcode='42501';end if;
  select * into strict target from auth.users where id=p_target for update;
  if lower(split_part(target.email,'@',1))='admin63' then raise exception 'account unavailable' using errcode='42501';end if;
  if p_action in ('suspend','restore','revoke-sessions') then
   perform commerce_private.control_platform('users','',0,p_action,jsonb_build_object('id',p_target,'reason',p_reason));
   return 'true';
  end if;
  select * into entry from commerce_private.directory_state where account=p_target for update;
  if p_action in ('archive','unarchive') then
   if coalesce(entry.archived,false)=(p_action='archive') then raise exception 'unchanged';end if;
   insert into commerce_private.directory_state(account,archived) values(p_target,p_action='archive')
    on conflict(account) do update set archived=excluded.archived;
  elsif p_action='purge' then
   if (entry.test_fixture and entry.archived and target.email like '%@example.invalid'
      and target.last_sign_in_at is null) is not true
      or exists(select from commerce_private.platform_audit where actor=p_target)

      then raise exception 'account unavailable' using errcode='42501';end if;
   -- On the 52-migration baseline there is no wallet. On newer schemas
   -- protect even ledger actors that do not have a foreign key.
   if to_regclass('commerce_private.wallet_log') is not null then
    select exists(select from commerce_private.wallet_log where actor=p_target) into linked;
    if linked then raise exception 'account unavailable' using errcode='42501';end if;
   end if;
   -- Fail closed on ANY referencing record, including profiles, invitations,
   -- businesses, MFA, identities and sessions, even if the FK has CASCADE.
   for fk in select c.conrelid::regclass rel,a.attname col from pg_catalog.pg_constraint c
    join pg_catalog.pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1]
    where c.contype='f' and c.confrelid='auth.users'::regclass
      and c.conrelid<>'commerce_private.directory_state'::regclass loop
     execute format('select exists(select from %s where %I=$1)',fk.rel,fk.col) into linked using p_target;
     if linked then raise exception 'account unavailable' using errcode='42501';end if;
   end loop;
   delete from auth.users where id=p_target;
  else raise exception 'invalid action';end if;
  insert into commerce_private.platform_audit(actor,action,detail)
    values(auth.uid(),'directory.'||p_action,jsonb_build_object('id',p_target,'reason',trim(p_reason)));
  return 'true';
 end if;
 if p_offset is null or p_offset not between 0 and 50000 or length(term)>120 or p_filter not in (0,1,2,16,17)
 then raise exception 'invalid filter';end if;
 return (select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
  select u.id,u.email,u.last_sign_in_at,p.given_name,p.family_name,coalesce(u.banned_until>now(),false) banned,
   coalesce(d.archived,false) archived,coalesce(d.test_fixture,false) test,
   (select count(*) from public.businesses b where b.owner_id=u.id) businesses,
   (select coalesce(jsonb_agg(jsonb_build_object('name',b.name,'business_id',b.id,'plan',commerce_private.effective_plan(b.id)) order by b.name),'[]')
    from public.businesses b where b.owner_id=u.id) shops
  from auth.users u left join public.profiles p on u.id=p.user_id
   left join commerce_private.directory_state d on d.account=u.id
  where strpos(lower(concat_ws(' ',u.id,u.email,p.given_name,p.family_name,p.contact_phone)),term)>0
    and case p_filter when 17 then d.test_fixture when 16 then d.archived else not coalesce(d.archived,false)
      and (p_filter=0 or (p_filter=2)=coalesce(u.banned_until>now(),false)) end
  order by case when p_sort then lower(coalesce(p.given_name,u.email)) end,u.created_at desc,u.id limit 26 offset p_offset
 ) q);
end $$;
revoke all on function public.control_directory(text,int,int,boolean,uuid,text,text) from public,anon;
grant execute on function public.control_directory(text,int,int,boolean,uuid,text,text) to authenticated;

create function public.control_summary() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(commerce_private.is_super_admin(),false) then raise exception 'permission denied' using errcode='42501';end if;
 -- Never invent zero balances when the financial module is absent.
 if to_regclass('commerce_private.wallets') is null then return null;end if;
 return jsonb_build_object(
  'stores',(select count(*) from public.stores),
  'pending',(select count(*) from commerce_private.subscription_requests where status in ('PENDING','CONTACTED','AWAITING_PAYMENT','PAYMENT_VERIFIED')),
  'ending',(select count(*) from public.subscriptions where plan<>'FREE' and paid_until>now() and paid_until<=now()+interval '7 days'),
  'cash',(select coalesce(sum(cash),0)::text from commerce_private.wallets),
  'bonus',(select coalesce(sum(bonus),0)::text from commerce_private.wallets));
end $$;
revoke all on function public.control_summary() from public,anon;
grant execute on function public.control_summary() to authenticated;

-- Only the batch endpoint can mutate the staged directory from the API.
alter function public.control_directory(text,int,int,boolean,uuid,text,text) set schema commerce_private;
revoke all on function commerce_private.control_directory(text,int,int,boolean,uuid,text,text) from authenticated;
create function public.control_directory(p_query text default '',p_offset int default 0,p_filter int default 0,p_sort boolean default false)
returns jsonb language sql security definer set search_path='' as $$
 select commerce_private.control_directory(p_query,p_offset,p_filter,p_sort)
$$;
revoke all on function public.control_directory(text,int,int,boolean) from public,anon;
grant execute on function public.control_directory(text,int,int,boolean) to authenticated;

create function public.control_accounts(p_ids uuid[],p_action text,p_reason text,p_confirm boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare target_id uuid; n int:=cardinality(p_ids); revoked int:=0; prior int; blocked boolean;
begin
 if not coalesce(commerce_private.is_super_admin(),false) then raise exception 'permission denied' using errcode='42501';end if;
 if p_confirm is not true or n is null or n not between 1 and 25
    or n<>(select count(distinct id) from unnest(p_ids) id)
    or p_action is null or (n>1 and p_action not in ('archive','unarchive','purge'))
    then raise exception 'invalid selection';end if;
 for target_id in select id from unnest(p_ids) id order by id loop
  select banned_until>now() into strict blocked from auth.users where id=target_id for update;
  if p_action in ('suspend','restore') and coalesce(blocked,false)=(p_action='suspend') then raise exception 'unchanged';end if;
  if p_action in ('suspend','revoke-sessions') then
    perform 1 from auth.sessions where user_id=target_id order by id for update;
    get diagnostics prior=row_count;
    revoked:=revoked+prior;
  end if;
  perform commerce_private.control_directory(''::text,0,0,false,target_id,p_action,p_reason);
  if (p_action in ('suspend','revoke-sessions') and exists(select from auth.sessions where user_id=target_id))
    or (p_action in ('suspend','restore') and not exists(select from auth.users where id=target_id
      and coalesce(banned_until>now(),false)=(p_action='suspend')))
    or (p_action='purge' and exists(select from auth.users where id=target_id))
    or (p_action in ('archive','unarchive') and not exists(select from commerce_private.directory_state
      where account=target_id and archived=(p_action='archive')))
    then raise exception 'unconfirmed change';end if;
 end loop;
 return jsonb_build_object('action',p_action,'ids',p_ids,'changed',n,'revoked',revoked);
end $$;
revoke all on function public.control_accounts(uuid[],text,text,boolean) from public,anon;
grant execute on function public.control_accounts(uuid[],text,text,boolean) to authenticated;

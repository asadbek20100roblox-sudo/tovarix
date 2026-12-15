create table commerce_private.telegram_accounts (
  business_id uuid primary key references public.businesses(id),
  owner_id uuid not null references auth.users(id),
  chat_id bigint,
  token_hash bytea,
  expires_at timestamptz,
  enabled boolean not null default false,
  alerts boolean not null default true,
  summaries boolean not null default true,
  quiet_from smallint not null default 22 check(quiet_from between 0 and 23),
  quiet_until smallint not null default 8 check(quiet_until between 0 and 23)
);
create table commerce_private.telegram_updates (
  update_id bigint primary key,
  received_at timestamptz not null default now()
);
create table commerce_private.telegram_outbox (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  event text not null,
  event_key text,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now(),
  status text not null default 'pending' check(status in ('pending','sending','sent','uncertain')),
  unique (business_id,event,event_key)
);
create index telegram_pending on commerce_private.telegram_outbox(created_at) where status='pending';
alter table commerce_private.telegram_accounts enable row level security;
alter table commerce_private.telegram_updates enable row level security;
alter table commerce_private.telegram_outbox enable row level security;
revoke all on commerce_private.telegram_accounts,commerce_private.telegram_updates,commerce_private.telegram_outbox from public,anon,authenticated;

create function commerce_private.telegram_settings(p_business uuid,p_action text,p_alerts boolean,p_summaries boolean,p_from smallint,p_until smallint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare token text; current_row commerce_private.telegram_accounts;
begin
  if not exists(select 1 from public.businesses where id=p_business and owner_id=auth.uid()) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if p_action not in ('get','pair','save','unlink') or p_action is null then raise exception 'invalid action'; end if;
  if p_action='pair' then
    token:=replace(gen_random_uuid()::text,'-','');
    insert into commerce_private.telegram_accounts as a (business_id,owner_id,token_hash,expires_at)
      values(p_business,auth.uid(),sha256(convert_to(token,'UTF8')),now()+interval '10 minutes')
      on conflict(business_id) do update set owner_id=excluded.owner_id,token_hash=excluded.token_hash,expires_at=excluded.expires_at,
        chat_id=null,enabled=false;
    return jsonb_build_object('token',token);
  elsif p_action='unlink' then
    update commerce_private.telegram_accounts set chat_id=null,enabled=false,token_hash=null,expires_at=null where business_id=p_business;
  elsif p_action='save' then
    if p_alerts is null or p_summaries is null or p_from not between 0 and 23 or p_until not between 0 and 23
        or p_from is null or p_until is null then raise exception 'invalid preferences'; end if;
    insert into commerce_private.telegram_accounts(business_id,owner_id,alerts,summaries,quiet_from,quiet_until)
      values(p_business,auth.uid(),p_alerts,p_summaries,p_from,p_until)
      on conflict(business_id) do update set alerts=excluded.alerts,summaries=excluded.summaries,
        quiet_from=excluded.quiet_from,quiet_until=excluded.quiet_until;
  end if;
  select * into current_row from commerce_private.telegram_accounts where business_id=p_business and owner_id=auth.uid();
  return jsonb_build_object('linked',coalesce(current_row.enabled,false),'alerts',coalesce(current_row.alerts,true),
    'summaries',coalesce(current_row.summaries,true),'quiet_from',coalesce(current_row.quiet_from,22),
    'quiet_until',coalesce(current_row.quiet_until,8),'uncertain',
    (select count(*) from commerce_private.telegram_outbox where business_id=p_business
      and (status='uncertain' or (status='sending' and created_at<now()-interval '5 minutes'))));
end
$$;
create function public.telegram_settings(p_business uuid,p_action text default 'get',p_alerts boolean default null,
  p_summaries boolean default null,p_from smallint default null,p_until smallint default null)
returns jsonb language sql security invoker set search_path='' as $$
  select commerce_private.telegram_settings(p_business,p_action,p_alerts,p_summaries,p_from,p_until)
$$;
revoke all on function public.telegram_settings(uuid,text,boolean,boolean,smallint,smallint),
  commerce_private.telegram_settings(uuid,text,boolean,boolean,smallint,smallint) from public,anon;
grant execute on function public.telegram_settings(uuid,text,boolean,boolean,smallint,smallint),
  commerce_private.telegram_settings(uuid,text,boolean,boolean,smallint,smallint) to authenticated;

create function commerce_private.telegram_accept(p_update bigint,p_chat bigint,p_token text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if p_update is null or p_update<0 or p_chat is null or p_chat<=0 or p_token is null or p_token!~'^[0-9a-f]{32}$' then return false; end if;
  insert into commerce_private.telegram_updates(update_id) values(p_update) on conflict do nothing;
  if not found then return false; end if;
  update commerce_private.telegram_accounts a set chat_id=p_chat,enabled=true,token_hash=null,expires_at=null
    where a.token_hash=sha256(convert_to(p_token,'UTF8')) and a.expires_at>now()
     and exists(select 1 from public.businesses b where b.id=a.business_id and b.owner_id=a.owner_id);
  return found;
end
$$;

create function commerce_private.telegram_event()
returns trigger language plpgsql security definer set search_path='' as $$
declare kind text; value jsonb:='{}';
begin
  if not exists(select 1 from commerce_private.telegram_accounts a join public.businesses b
    on b.id=a.business_id and b.owner_id=a.owner_id where a.business_id=new.business_id and a.enabled and a.alerts) then return new; end if;
  if tg_table_name='sales' then
    if (new.payload->>4)::bigint <= 0 then return new; end if;
    kind:='discount'; value:=jsonb_build_object('amount',(new.payload->>4)::bigint);
  elsif tg_table_name='debt_entries' then
    if new.kind<>'opening' then return new; end if;
    if not exists(select 1 from commerce_private.customer_debts d join public.contacts c on c.id=d.customer_id
        where d.id=new.debt_id and c.business_id=new.business_id and c.kind='customer') then return new; end if;
    kind:='debt'; value:=jsonb_build_object('amount',new.amount);
  elsif tg_table_name='shifts' then
    if new.closed_at is null or old.closed_at is not null then return new; end if;
    kind:='shift'; value:=jsonb_build_object('closing',new.closing_cash);
  elsif tg_table_name='stock' then
    if new.quantity>5 or (tg_op='UPDATE' and old.quantity<=5) then return new; end if;
    kind:='low_stock'; value:=jsonb_build_object('quantity',new.quantity);
  else kind:='refund';
  end if;
  insert into commerce_private.telegram_outbox(business_id,event,detail) values(new.business_id,kind,value);
  return new;
end
$$;
revoke all on function commerce_private.telegram_event() from public,anon,authenticated;
create trigger telegram_discount after insert on public.sales for each row execute function commerce_private.telegram_event();
create trigger telegram_debt after insert on commerce_private.debt_entries for each row execute function commerce_private.telegram_event();
create trigger telegram_shift after update of closed_at on public.shifts for each row execute function commerce_private.telegram_event();
create trigger telegram_stock after insert or update of quantity on public.stock for each row execute function commerce_private.telegram_event();
create trigger telegram_full_refund after insert on public.sale_returns for each row execute function commerce_private.telegram_event();
create trigger telegram_refund after insert on public.partial_returns for each row execute function commerce_private.telegram_event();

create function commerce_private.telegram_dispatch()
returns table(id uuid, chat_id bigint, event text, detail jsonb)
language plpgsql security definer set search_path='' as $$
declare local_time timestamp := now() at time zone 'Asia/Tashkent';
  today date := local_time::date; hour_now integer:=extract(hour from local_time);
begin
  insert into commerce_private.telegram_outbox(business_id,event,event_key,detail)
    select a.business_id, periods.kind, today::text,
      jsonb_build_object('day',today::text,'count',totals.sales,'revenue',totals.revenue)
    from commerce_private.telegram_accounts a join public.businesses b on b.id=a.business_id and b.owner_id=a.owner_id
    cross join (values('daily',1),('weekly',7)) periods(kind,days)
    cross join lateral (
      select count(*) sales,coalesce(sum(s.total-coalesce((select sum(r.total) from public.partial_returns r where r.sale_id=s.id),0)),0) revenue
      from public.sales s where s.business_id=a.business_id
        and s.created_at >= (today-periods.days)::timestamp at time zone 'Asia/Tashkent'
        and s.created_at < today::timestamp at time zone 'Asia/Tashkent'
        and not exists(select 1 from public.sale_returns r where r.sale_id=s.id)
    ) totals
    where a.enabled and a.summaries and hour_now>=8 and (periods.kind='daily' or extract(isodow from today)=1)
    on conflict do nothing;
  return query with candidates as (
    select o.id,a.chat_id from commerce_private.telegram_outbox o
    join commerce_private.telegram_accounts a on a.business_id=o.business_id
    join public.businesses b on b.id=a.business_id and b.owner_id=a.owner_id
    where o.status='pending' and a.enabled and a.chat_id is not null
      and (case when o.event in ('daily','weekly') then a.summaries else a.alerts end)
      and not (case when a.quiet_from<a.quiet_until then hour_now>=a.quiet_from and hour_now<a.quiet_until
        when a.quiet_from>a.quiet_until then hour_now>=a.quiet_from or hour_now<a.quiet_until else false end)
    order by o.created_at,o.id limit 10 for update of o skip locked
  )
  update commerce_private.telegram_outbox o set status='sending' from candidates c where o.id=c.id
    returning o.id,c.chat_id,o.event,o.detail;
end
$$;

create function commerce_private.telegram_delivery(p_id uuid,p_sent boolean)
returns void language sql security definer set search_path='' as $$
  update commerce_private.telegram_outbox set status=case when p_sent then 'sent' else 'uncertain' end where id=p_id and status='sending'
$$;
create function public.telegram_accept(p_update bigint,p_chat bigint,p_token text)
returns boolean language sql security invoker set search_path='' as $$ select commerce_private.telegram_accept(p_update,p_chat,p_token) $$;
create function public.telegram_dispatch()
returns table(id uuid,chat_id bigint,event text,detail jsonb)
language sql security invoker set search_path='' as $$ select * from commerce_private.telegram_dispatch() $$;
create function public.telegram_delivery(p_id uuid,p_sent boolean)
returns void language sql security invoker set search_path='' as $$ select commerce_private.telegram_delivery(p_id,p_sent) $$;
revoke all on function public.telegram_accept(bigint,bigint,text), public.telegram_dispatch(), public.telegram_delivery(uuid,boolean),
  commerce_private.telegram_accept(bigint,bigint,text), commerce_private.telegram_dispatch(), commerce_private.telegram_delivery(uuid,boolean)
  from public,anon,authenticated;
grant usage on schema commerce_private to service_role;
grant execute on function public.telegram_accept(bigint,bigint,text), public.telegram_dispatch(), public.telegram_delivery(uuid,boolean),
  commerce_private.telegram_accept(bigint,bigint,text), commerce_private.telegram_dispatch(), commerce_private.telegram_delivery(uuid,boolean)
  to service_role;

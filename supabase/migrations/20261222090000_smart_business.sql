-- Opt-in additions. Keep existing FEFO, sale restoration, owner pairing and stock locks.
create table commerce_private.smart_flags (
 singleton boolean primary key default true check(singleton),
 expiry boolean not null default false, reports boolean not null default false
);
insert into commerce_private.smart_flags default values;
create table commerce_private.lot_origin(
 business_id uuid not null,product_id uuid not null,label text not null,expires_on date not null,
 manufactured date check(isfinite(manufactured) and manufactured<=expires_on),
 supplier text check(length(supplier)<=120),
 foreign key(business_id,product_id) references public.products(business_id,id),
 primary key(business_id,product_id,label,expires_on)
);
create table commerce_private.lot_losses(
 actor uuid not null references auth.users(id),request uuid not null,lot uuid not null references commerce_private.stock_lots(id),
 quantity numeric(15,3) not null check(quantity>0),loss numeric,created_at timestamptz not null default now(),
 primary key(actor,request)
);
alter table commerce_private.smart_flags enable row level security;
alter table commerce_private.lot_origin enable row level security;
alter table commerce_private.lot_losses enable row level security;
revoke all on commerce_private.smart_flags,commerce_private.lot_origin,commerce_private.lot_losses from public,anon,authenticated;
create index lot_loss_by_lot on commerce_private.lot_losses(lot,created_at);
create index lot_due on commerce_private.stock_lots(business_id,store_id,expires_on) where quantity>0;

create function commerce_private.smart_control(p_feature text,p_enabled boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not commerce_private.is_super_admin() then raise exception 'permission denied' using errcode='42501'; end if;
 if p_feature is not null then
  if p_feature not in ('expiry','reports') or p_enabled is null then raise exception 'invalid setting'; end if;
  update commerce_private.smart_flags set expiry=case when p_feature='expiry' then p_enabled else expiry end,
    reports=case when p_feature='reports' then p_enabled else reports end;
  if not p_enabled then
    update commerce_private.telegram_outbox set status='uncertain'
      where status in ('pending','sending') and (p_feature='reports' or event='expiry');
  end if;
  insert into commerce_private.platform_audit(actor,action) values(auth.uid(),'smart.'||p_feature||'.'||p_enabled);
 end if;
 return (select to_jsonb(f) from commerce_private.smart_flags f)||jsonb_build_object(
   'linked',(select count(*) from commerce_private.telegram_accounts a join public.businesses b on a.business_id=b.id and a.owner_id=b.owner_id where a.enabled),
   'sent',(select count(*) from commerce_private.telegram_outbox where status='sent'));
end $$;

create function commerce_private.smart_stock(p_business uuid,p_store uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare f commerce_private.smart_flags; owner_ok boolean; v_lot commerce_private.stock_lots; prior commerce_private.lot_losses;
 req uuid:=(p_data->>'request')::uuid; qty numeric:=(p_data->>'quantity')::numeric;
 pid uuid:=(p_data->>'product')::uuid; made date:=(p_data->>'made')::date; supplier_name text:=nullif(trim(p_data->>'supplier'),'');
 lid uuid:=(p_data->>'lot')::uuid; cost_price numeric; u text; info commerce_private.lot_origin;
begin
 select * into f from commerce_private.smart_flags;
 owner_ok:=exists(select from public.businesses where id=p_business and owner_id=auth.uid());
 if not commerce_private.can_access(p_business,'inventory') or not commerce_private.in_store(p_business,p_store)
 then raise exception 'permission denied' using errcode='42501'; end if;
 if p_action='read' then
  return jsonb_build_object('expiry',f.expiry,'reports',owner_ok and f.reports,'lots',case when f.expiry then coalesce((
    select jsonb_agg(jsonb_build_object('id',l.id,'name',p.name,'unit',p.attributes->>'unit','label',l.label,'quantity',l.quantity,
     'expires_on',l.expires_on,'made',m.manufactured,'supplier',m.supplier) order by l.expires_on,l.id)
    from commerce_private.stock_lots l join public.products p on p.business_id=l.business_id and p.id=l.product_id
    left join commerce_private.lot_origin m on (m.business_id,m.product_id,m.label,m.expires_on)=(l.business_id,l.product_id,l.label,l.expires_on)
    where l.business_id=p_business and l.store_id=p_store and l.quantity>0),'[]') else '[]' end,
   'history',case when f.expiry and owner_ok then coalesce((select jsonb_agg(h) from (
    select p.name,l.label,w.quantity,w.loss::text,w.created_at from commerce_private.lot_losses w
    join commerce_private.stock_lots l on l.id=w.lot join public.products p on p.id=l.product_id
    where l.business_id=p_business and l.store_id=p_store order by w.created_at desc limit 50) h),'[]') else '[]' end);
 end if;
 if not f.expiry or req is null or qty is null or qty not between .001 and 1000000 or qty<>round(qty,3)
 then raise exception 'invalid batch operation'; end if;
 perform pg_advisory_xact_lock(hashtextextended('smart-lot:'||auth.uid()::text||req::text,0));
 if p_action='receive' then
  select lower(coalesce(attributes->>'unit','dona')) into u from public.products where business_id=p_business and id=pid;
  if not found or (u not in ('kg','litr','l','g','ml','t','m','mm','cm','m²','m³') and qty*coalesce((p_data->>'units')::numeric,1)<>trunc(qty*coalesce((p_data->>'units')::numeric,1)))
   or made>(now() at time zone 'Asia/Tashkent')::date then raise exception 'invalid unit or date'; end if;
  lid:=commerce_private.receive_inventory_lot(p_business,p_store,pid,req,p_data->>'label',(p_data->>'expires')::date,qty,coalesce((p_data->>'units')::numeric,1));
  select * into v_lot from commerce_private.stock_lots where id=lid;
  insert into commerce_private.lot_origin values(p_business,pid,v_lot.label,v_lot.expires_on,made,supplier_name) on conflict do nothing;
  select * into info from commerce_private.lot_origin where business_id=p_business and product_id=pid and label=v_lot.label and expires_on=v_lot.expires_on;
  if info.manufactured is distinct from made or info.supplier is distinct from supplier_name then raise exception 'different batch origin'; end if;
  return to_jsonb(lid);
 elsif p_action='discard' and owner_ok then
  select product_id into pid from commerce_private.stock_lots where id=lid and business_id=p_business and store_id=p_store;
  if not found then raise exception 'unknown lot'; end if;
  select * into prior from commerce_private.lot_losses where actor=auth.uid() and request=req;
  if found then
   if prior.lot<>lid or prior.quantity<>qty then raise exception 'different request'; end if;
   return jsonb_build_object('loss',prior.loss::text);
  end if;
  perform 1 from public.stock where business_id=p_business and store_id=p_store and product_id=pid for update;
  select * into v_lot from commerce_private.stock_lots where id=lid for update;
  if qty<>v_lot.quantity or v_lot.expires_on>=(now() at time zone 'Asia/Tashkent')::date then raise exception 'changed or not expired'; end if;
  select nullif(cost,0) into cost_price from public.products where id=pid;
  perform commerce_private.adjust_stock(p_business,p_store,pid,-qty,'Expired: '||v_lot.label);
  update commerce_private.stock_lots set quantity=0 where id=lid;
  insert into commerce_private.lot_losses(actor,request,lot,quantity,loss) values(auth.uid(),req,lid,qty,round(cost_price*qty));
  return jsonb_build_object('loss',round(cost_price*qty)::text);
 end if;
 raise exception 'permission denied' using errcode='42501';
end $$;

alter table commerce_private.telegram_accounts
 add column send_at time not null default '08:00',
 add column categories text[] not null default '{daily,weekly,low_stock,events}',
 add column smart boolean not null default false,
 add column locale text not null default 'uz' check(locale in ('uz','ru','en'));
-- Only expand the financial payload for owners who explicitly save Smart preferences.
create function commerce_private.smart_report(b uuid, first_day date, until_day date)
returns jsonb language sql stable security definer set search_path='' as $$
 with period as (select first_day::timestamp at time zone 'Asia/Tashkent' lo,until_day::timestamp at time zone 'Asia/Tashkent' hi),
 net as (
  select s.total-coalesce(r.total,0) revenue,s.cost-coalesce(r.cost,0) cost,
    exists(select from jsonb_array_elements(s.items) i where coalesce((i->>'unit_cost')::numeric,0)<=0) missing_cost
  from public.sales s cross join period left join lateral (
    select sum(t.total) total,sum(t.cost) cost from public.partial_returns t where t.sale_id=s.id and t.business_id=b
  ) r on true
  where s.business_id=b and s.created_at>=lo and s.created_at<hi
    and not exists(select from public.sale_returns f where f.sale_id=s.id)
 ), totals as (
   select count(*) n,coalesce(sum(revenue),0) revenue,coalesce(round(avg(revenue)),0) avg_ticket,
    case when bool_or(cost is null or cost<=0 or missing_cost) then null else coalesce(sum(revenue-cost),0) end gross from net
 ), expenses as (
   select coalesce(sum(amount),0) paid from public.expenses cross join period where business_id=b and created_at>=lo and created_at<hi
 ), debt as (
   select coalesce(sum(case e.kind when 'opening' then e.amount when 'refund' then 0 else -e.amount end),0) balance
   from commerce_private.debt_entries e join commerce_private.customer_debts d on d.id=e.debt_id and d.business_id=e.business_id
   join public.contacts c on c.id=d.customer_id and c.business_id=b
   where e.business_id=b and d.cancelled_at is null and c.kind='customer'
 )
 select jsonb_build_object('from',first_day,'day',until_day-1,'count',n,'revenue',revenue::text,
   'profit',(gross-paid)::text,'expenses',paid::text,'debt',balance::text,'average',avg_ticket::text)
 from totals,expenses,debt
$$;
revoke all on function commerce_private.smart_report(uuid,date,date) from public,anon,authenticated;

create function commerce_private.smart_telegram(p_business uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare prefs text[]; a commerce_private.telegram_accounts; today date:=(now() at time zone 'Asia/Tashkent')::date;
begin
 if not (select reports from commerce_private.smart_flags) or not exists(select from public.businesses where id=p_business and owner_id=auth.uid())
 then raise exception 'permission denied' using errcode='42501'; end if;
 select * into a from commerce_private.telegram_accounts where business_id=p_business and owner_id=auth.uid() for update;
 if p_action='save' then
  select array_agg(distinct value) into prefs from jsonb_array_elements_text(p_data->'categories');
  if not a.enabled or a.enabled is null or coalesce(prefs,'{}') <@ array['daily','weekly','monthly','expiry','low_stock','events'] is not true
    or p_data->>'time' is null or (p_data->>'time') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'invalid settings'; end if;
  perform commerce_private.telegram_settings(p_business,'save',(p_data->>'alerts')::boolean,(p_data->>'summaries')::boolean,
    (p_data->>'quiet_from')::smallint,(p_data->>'quiet_until')::smallint);
  update commerce_private.telegram_accounts set categories=coalesce(prefs,'{}'),send_at=(p_data->>'time')::time,
    locale=p_data->>'locale',smart=true where business_id=p_business returning * into a;
  update commerce_private.telegram_outbox o set status='uncertain'
    where business_id=p_business and status='pending' and not commerce_private.delivery_enabled(a,o.event);
 elsif p_action='test' then
  if a.enabled is not true then raise exception 'not linked'; end if;
  insert into commerce_private.telegram_outbox(business_id,event,event_key,detail)
   values(p_business,'test',floor(extract(epoch from now())/300)::text,commerce_private.smart_report(p_business,today,today+1))
   on conflict do nothing;
 elsif p_action is distinct from 'get' then raise exception 'invalid action'; end if;
 return commerce_private.telegram_settings(p_business,'get',null,null,null,null)||
   jsonb_build_object('categories',coalesce(a.categories,'{daily,weekly,low_stock,events}'),'time',coalesce(to_char(a.send_at,'HH24:MI'),'08:00'));
end $$;

-- Never forward pending reports to a newly paired chat.
create function commerce_private.invalidate_delivery() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.chat_id is distinct from new.chat_id or old.owner_id<>new.owner_id then
  update commerce_private.telegram_outbox set status='uncertain' where business_id=new.business_id and status in ('pending','sending');
  new.smart:=false;
  new.alerts:=false;
  new.summaries:=false;
  new.categories:='{daily,weekly,low_stock,events}';
 end if;
 return new;
end $$;
revoke all on function commerce_private.invalidate_delivery() from public,anon,authenticated;
create trigger reset_delivery before update of owner_id,chat_id on commerce_private.telegram_accounts
 for each row execute function commerce_private.invalidate_delivery();

create function commerce_private.delivery_enabled(a commerce_private.telegram_accounts,kind text)
returns boolean language sql stable set search_path='' as $$
 select a.enabled and a.chat_id is not null and (select reports from commerce_private.smart_flags)
 and case when kind='test' then (select reports from commerce_private.smart_flags)
 when kind in ('daily','weekly','monthly') then a.summaries and kind=any(a.categories)
 when kind='expiry' then a.alerts and kind=any(a.categories) and (select expiry and reports from commerce_private.smart_flags)
 when kind='low_stock' then a.alerts and kind=any(a.categories)
 else a.alerts and 'events'=any(a.categories) end
$$;
revoke all on function commerce_private.delivery_enabled(commerce_private.telegram_accounts,text) from public,anon,authenticated;

create or replace function commerce_private.telegram_allowed(p_id uuid,p_chat bigint) returns boolean
language sql security definer set search_path='' as $$
 select exists(select from commerce_private.telegram_outbox o
 join commerce_private.telegram_accounts a using(business_id)
 join public.businesses b on b.id=a.business_id and b.owner_id=a.owner_id
 where o.id=p_id and o.status='sending' and a.chat_id=p_chat and commerce_private.delivery_enabled(a,o.event))
$$;

create or replace function commerce_private.telegram_dispatch()
returns table(id uuid,chat_id bigint,event text,detail jsonb)
language plpgsql security definer set search_path='' as $$
declare local_time timestamp:=now() at time zone 'Asia/Tashkent'; today date:=local_time::date; h integer:=extract(hour from local_time);
begin
 insert into commerce_private.telegram_outbox(business_id,event,event_key,detail)
 select a.business_id,p.kind,today::text,case when a.smart then data.report
   else jsonb_build_object('day',today-1,'count',data.report->'count','revenue',(data.report->>'revenue')::numeric) end
 from commerce_private.telegram_accounts a join public.businesses b on b.id=a.business_id and b.owner_id=a.owner_id
 cross join (values('daily',today-1,true),('weekly',today-7,extract(isodow from today)=1),
   ('monthly',(today-interval '1 month')::date,extract(day from today)=1)) p(kind,first_day,due)
 cross join lateral (select commerce_private.smart_report(a.business_id,p.first_day,today) report offset 0) data
 where p.due and local_time::time>=a.send_at and commerce_private.delivery_enabled(a,p.kind)
 and not exists(select from commerce_private.telegram_outbox x where x.business_id=a.business_id and x.event=p.kind and x.event_key=today::text)
 on conflict do nothing;
 insert into commerce_private.telegram_outbox(business_id,event,event_key,detail)
 select a.business_id,'expiry',l.id::text||':'||today,jsonb_build_object('name',p.name,'day',l.expires_on,'quantity',l.quantity,'unit',p.attributes->>'unit','store',s.name)
 from commerce_private.telegram_accounts a join public.businesses b on b.id=a.business_id and b.owner_id=a.owner_id
 join commerce_private.stock_lots l on l.business_id=a.business_id
 join public.products p on p.id=l.product_id join public.stores s on s.id=l.store_id
 where l.quantity>0 and l.expires_on-today in (30,7,3,1,0,-1) and local_time::time>=a.send_at
 and commerce_private.delivery_enabled(a,'expiry') on conflict do nothing;
 return query with candidates as (
  select o.id,a.chat_id,a.locale,b.name from commerce_private.telegram_outbox o
  join commerce_private.telegram_accounts a on a.business_id=o.business_id
  join public.businesses b on b.id=a.business_id and b.owner_id=a.owner_id
  where o.status='pending' and (o.event<>'test' or o.created_at>now()-interval '15 minutes') and commerce_private.delivery_enabled(a,o.event)
   and (o.event='test' or not (case when a.quiet_from<a.quiet_until then h>=a.quiet_from and h<a.quiet_until
    when a.quiet_from>a.quiet_until then h>=a.quiet_from or h<a.quiet_until else false end))
  order by o.created_at,o.id limit 10 for update of o skip locked
 )
 update commerce_private.telegram_outbox o set status='sending' from candidates c where o.id=c.id
 returning o.id,c.chat_id,o.event,o.detail||jsonb_build_object('locale',c.locale,'shop',c.name);
end $$;

create function public.smart_control(p_feature text,p_enabled boolean) returns jsonb language sql security invoker set search_path='' as $$
 select commerce_private.smart_control(p_feature,p_enabled)
$$;
revoke all on function public.smart_control(text,boolean),commerce_private.smart_control(text,boolean) from public,anon;
grant execute on function public.smart_control(text,boolean),commerce_private.smart_control(text,boolean) to authenticated;

create function public.smart_stock(p_business uuid,p_store uuid,p_action text,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select commerce_private.smart_stock(p_business,p_store,p_action,p_data)
$$;
revoke all on function public.smart_stock(uuid,uuid,text,jsonb),commerce_private.smart_stock(uuid,uuid,text,jsonb) from public,anon;
grant execute on function public.smart_stock(uuid,uuid,text,jsonb),commerce_private.smart_stock(uuid,uuid,text,jsonb) to authenticated;

create function public.smart_telegram(p_business uuid,p_action text,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select commerce_private.smart_telegram(p_business,p_action,p_data)
$$;
revoke all on function public.smart_telegram(uuid,text,jsonb),commerce_private.smart_telegram(uuid,text,jsonb) from public,anon;
grant execute on function public.smart_telegram(uuid,text,jsonb),commerce_private.smart_telegram(uuid,text,jsonb) to authenticated;

-- Compare the actual product threshold on crossings. Do not enqueue muted events.
drop trigger telegram_stock on public.stock;
create function commerce_private.smart_stock_alert() returns trigger language plpgsql security definer set search_path='' as $$
declare p public.products; minimum numeric:=5;
begin
 if not exists(select from commerce_private.telegram_accounts a join public.businesses b on b.id=a.business_id and b.owner_id=a.owner_id
   where a.business_id=new.business_id and commerce_private.delivery_enabled(a,'low_stock')) then return new; end if;
 select * into p from public.products where business_id=new.business_id and id=new.product_id;
 if p.attributes->>'minimum' ~ '^[0-9]{1,9}([.][0-9]{1,3})?$' then minimum:=(p.attributes->>'minimum')::numeric; end if;
 if new.quantity<=minimum and (tg_op='INSERT' or old.quantity>minimum or (new.quantity=0 and old.quantity>0)) then
  insert into commerce_private.telegram_outbox(business_id,event,detail)
   values(new.business_id,'low_stock',jsonb_build_object('name',p.name,'quantity',new.quantity,'unit',p.attributes->>'unit',
    'store',(select name from public.stores where id=new.store_id and business_id=new.business_id)));
 end if;
 return new;
end $$;
revoke all on function commerce_private.smart_stock_alert() from public,anon,authenticated;
create trigger telegram_stock after insert or update of quantity on public.stock for each row execute function commerce_private.smart_stock_alert();

create function commerce_private.filter_smart_queue() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from commerce_private.telegram_accounts a where a.business_id=new.business_id and commerce_private.delivery_enabled(a,new.event))
 then return new; end if;
 return null;
end $$;
revoke all on function commerce_private.filter_smart_queue() from public,anon,authenticated;
create trigger filter_smart_queue before insert on commerce_private.telegram_outbox for each row execute function commerce_private.filter_smart_queue();

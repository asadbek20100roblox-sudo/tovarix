-- Append-only revisions double as the audit trail. No settlement or stock mutations.
create table commerce_private.planning_revisions (
 business_id uuid not null references public.businesses(id),
 store_id uuid,
 actor uuid not null references auth.users(id),
 entry uuid not null,
 revision integer not null check(revision>0),
 request_id uuid not null,
 intent_hash text not null,
 kind text not null check(kind in ('goal','income','expense')),
 title text not null check(length(btrim(title)) between 1 and 100),
 amount bigint not null check(amount between 1 and 9007199254740991),
 due date not null check(due between '2000-01-01' and '2200-12-31'),
 period text not null check(period in ('day','week','month','once')),
 metric text not null check(metric in ('sales','revenue','profit','cash')),
 category text not null check(length(category)<=60),
 notes text not null check(length(notes)<=500),
 state text not null check(state in ('planned','done','cancelled')),
 recorded_at timestamptz not null default now(),
 primary key(business_id,entry,revision),
 unique(business_id,actor,request_id),
 foreign key(business_id,store_id) references public.stores(business_id,id),
 check((kind='goal' and metric<>'cash' and period<>'once' and state<>'done') or
       (kind<>'goal' and metric='cash' and period='once'))
);
alter table commerce_private.planning_revisions enable row level security;
revoke all on commerce_private.planning_revisions from public,anon,authenticated;
create index planning_by_branch on commerce_private.planning_revisions(business_id,store_id,due);

create function commerce_private.smart_business(p_business uuid,p_store uuid,p_change jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 today date := (now() at time zone 'Asia/Tashkent')::date;
 result jsonb;
 copies integer := coalesce((p_change->>'copies')::integer,1);
 cadence text := coalesce(p_change->>'cadence','month');
begin
 if not commerce_private.can_access(p_business,'analytics') or not exists(
   select 1 from public.businesses b join public.stores s on s.business_id=b.id
   where b.id=p_business and b.owner_id=auth.uid() and s.id=p_store)
 then raise exception 'Access denied' using errcode='42501'; end if;
 if p_change is not null then
   if pg_column_size(p_change)>8192 or copies not between 1 and 24 or cadence not in ('month','week')
     or (copies>1 and (p_change->>'revision'<>'1' or p_change->>'state'<>'planned' or p_change->>'kind'='goal')) then raise exception 'Invalid input'; end if;
   perform pg_advisory_xact_lock(hashtextextended(p_business::text,13));
   if exists(select 1 from commerce_private.planning_revisions where business_id=p_business
     and actor=auth.uid() and request_id=(p_change->>'request')::uuid and intent_hash<>md5(p_store::text||p_change::text))
   then raise exception 'Request mismatch'; end if;
   if not exists(select 1 from commerce_private.planning_revisions
      where business_id=p_business and actor=auth.uid() and request_id=(p_change->>'request')::uuid) then
     if (p_change->>'revision')::integer<>1+coalesce((select max(revision) from commerce_private.planning_revisions
       where business_id=p_business and entry=(p_change->>'entry')::uuid),0)
     then raise exception 'Refresh required'; end if;
     insert into commerce_private.planning_revisions
      (business_id,store_id,actor,entry,revision,request_id,intent_hash,kind,title,amount,due,period,metric,category,notes,state)
     select p_business,case when p_change->>'scope'='business' then null else p_store end,auth.uid(),
       case when i=0 then (p_change->>'entry')::uuid else gen_random_uuid() end,(p_change->>'revision')::integer,
       case when i=0 then (p_change->>'request')::uuid else gen_random_uuid() end,md5(p_store::text||p_change::text),
       p_change->>'kind',btrim(p_change->>'title'),(p_change->>'amount')::bigint,((p_change->>'due')::date+i*case cadence when 'week' then interval '7 days' else interval '1 month' end)::date,
       p_change->>'period',p_change->>'metric',coalesce(p_change->>'category',''),coalesce(p_change->>'notes',''),p_change->>'state' from generate_series(0,copies-1) i;
   end if;
 end if;
 with latest as (
   select distinct on(entry) * from commerce_private.planning_revisions
   where business_id=p_business order by entry,revision desc
 ), bounds as (
   select r.*,case when kind='goal' then date_trunc(period,due::timestamp)::date end first_day,
    case period when 'day' then interval '1 day' when 'week' then interval '7 days' else interval '1 month' end span
   from latest r where store_id=p_store or store_id is null
 ), limits as (
   select b.*,(first_day+span)::date last_day,(first_day-span)::date prior from bounds b
 ), sales as materialized (
   select s.store_id,(s.created_at at time zone 'Asia/Tashkent')::date d,s.items,s.id,
    s.total-coalesce(r.amount,0) revenue,s.cost-coalesce(r.cost,0) cost
   from public.sales s left join lateral (
     select sum(pr.total) amount,sum(pr.cost) cost from public.partial_returns pr where pr.sale_id=s.id and pr.business_id=p_business
   ) r on true
   where s.business_id=p_business and s.created_at>=
    (least(today-89,(select min(prior) from limits))::timestamp at time zone 'Asia/Tashkent')
    and s.created_at<=now() and not exists(select 1 from public.sale_returns f where f.sale_id=s.id)
 ), plans as (
   select l.*,a.current_value,a.previous_value from limits l left join lateral (
    select case when l.metric='profit' and bool_or(cost<=0) then null else
      coalesce(sum(case l.metric when 'sales' then 1 when 'profit' then revenue-cost else revenue end)
      filter(where d>=l.first_day),0)::text end current_value,
     case when l.metric='profit' and bool_or(cost<=0) then null else
      coalesce(sum(case l.metric when 'sales' then 1 when 'profit' then revenue-cost else revenue end)
      filter(where d<l.first_day),0)::text end previous_value
    from sales where d>=l.prior and d<l.last_day and (l.store_id is null or store_id=l.store_id)
   ) a on l.kind='goal'
 ), lines as (
   select d,i.product_id,i.quantity-coalesce((select sum(pr.quantity) from public.partial_returns pr
    where pr.sale_id=s.id and pr.business_id=p_business and pr.product_id=i.product_id),0) qty
   from sales s cross join lateral jsonb_to_recordset(s.items) i(product_id uuid,quantity numeric)
   where s.store_id=p_store and d>=today-89
 ), velocity as (
   select product_id,sum(qty) q90,sum(qty) filter(where d>=today-29) q30,
    sum(qty) filter(where d>=today-6) q7, min(d) since from lines group by product_id
 ), incoming as (
   select l.product_id,sum(l.ordered-l.received) outstanding from commerce_private.purchase_orders o
   join commerce_private.purchase_order_lines l on l.order_id=o.id
   where o.business_id=p_business and o.store_id=p_store group by l.product_id
 )
 select jsonb_build_object('today',today,
 'plans',coalesce((select jsonb_agg((to_jsonb(p)-'span'-'actor'-'request_id'-'intent_hash') || jsonb_build_object('history',
     (select jsonb_agg(jsonb_build_object('at',h.recorded_at,'amount',h.amount,'state',h.state,'due',h.due) order by h.revision desc)
      from commerce_private.planning_revisions h where h.business_id=p_business and h.entry=p.entry and h.revision<p.revision)) order by due) from plans p),'[]'),
 'stock',coalesce((select jsonb_object_agg(product_id,to_jsonb(v)) from
   (select * from velocity full join incoming using(product_id)) v),'{}')) into result;
 return result;
end $$;
create function public.smart_business(p_business uuid,p_store uuid,p_change jsonb default null)
returns jsonb language sql security invoker set search_path=''
return commerce_private.smart_business(p_business,p_store,p_change);
revoke all on function public.smart_business(uuid,uuid,jsonb),commerce_private.smart_business(uuid,uuid,jsonb) from public,anon;
grant execute on function public.smart_business(uuid,uuid,jsonb),commerce_private.smart_business(uuid,uuid,jsonb) to authenticated;

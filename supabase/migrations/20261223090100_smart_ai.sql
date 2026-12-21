-- Independent activation from legacy AI quotas. Existing global monetary guard remains mandatory.
alter table commerce_private.ai_plan_limits
 add column smart_limit integer not null default 0 check(smart_limit between 0 and 100000),
 add column smart_features text[] not null default '{}';
create function commerce_private.ai_ceiling(p text) returns text[] language sql immutable set search_path='' as $$
 select array['assistant'] ||
 case when p in ('STANDARD','PLUS','PRO','PREMIUM') then array['forecast','advisor'] else '{}'::text[] end ||
 case when p in ('PRO','PREMIUM') then array['product','invoice'] else '{}'::text[] end
$$;
revoke all on function commerce_private.ai_ceiling(text) from public,anon,authenticated;
update commerce_private.ai_plan_limits set smart_features=commerce_private.ai_ceiling(plan),
 smart_limit=case plan when 'FREE' then 1 when 'START' then 3 when 'STANDARD' then 5 when 'PLUS' then 5 when 'PRO' then 20 when 'PREMIUM' then 50 else 0 end;

create table commerce_private.ai_operations(
 business_id uuid not null references public.businesses(id),request_id uuid not null,
 actor uuid not null references auth.users(id),feature text not null,started timestamptz not null default clock_timestamp(),
 state text not null check(state in ('pending','success','provider','invalid','throttled','cancelled','budget','internal')),
 turn_id uuid, primary key(business_id,request_id)
);
alter table commerce_private.ai_operations enable row level security;
revoke all on commerce_private.ai_operations from public,anon,authenticated;
create index ai_operation_window on commerce_private.ai_operations(business_id,started);
create index ai_operation_metrics on commerce_private.ai_operations(started);

create function public.smart_ai_access(p_business uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cfg commerce_private.ai_plan_limits; d date:=(now() at time zone 'Asia/Tashkent')::date;
 first_day date; used integer; active boolean; cap integer; features text[];
begin
 if not commerce_private.can_access(p_business,'ai') or not commerce_private.in_store(p_business,null) then
   raise exception 'permission denied' using errcode='42501'; end if;
 select * into strict cfg from commerce_private.ai_plan_limits where plan=commerce_private.effective_plan(p_business);
 first_day:=case when cfg.plan in ('FREE','START') then d-extract(isodow from d)::int+1 else d end;
 select ai_enabled and ai_daily_usd_micros>0 and ai_daily_budget>0,ai_daily_budget into active,cap
  from commerce_private.platform_settings where singleton;
 select coalesce(sum(count),0) into used from commerce_private.ai_usage where business_id=p_business and day between first_day and d;
 used:=used+(select count(*) from commerce_private.ai_operations where business_id=p_business and state='pending'
   and started>clock_timestamp()-interval '3 minutes' and started>=first_day::timestamp at time zone 'Asia/Tashkent');
 select coalesce(array_agg(k),'{}') into features from unnest(cfg.smart_features) k
 where k=any(commerce_private.ai_ceiling(cfg.plan)) and case k
   when 'forecast' then commerce_private.can_access(p_business,'analytics')
   when 'advisor' then commerce_private.can_access(p_business,'analytics') and commerce_private.can_access(p_business,'profit')
   when 'product' then commerce_private.can_access(p_business,'catalog')
   when 'invoice' then commerce_private.can_access(p_business,'inventory') and commerce_private.can_access(p_business,'cost')
   else true end;
 return jsonb_build_object('enabled',active,'plan',cfg.plan,'features',features,'limit',cfg.smart_limit,
  'weekly',cfg.plan in ('FREE','START'),'remaining',greatest(0,least(cfg.smart_limit-used,
    cap-coalesce((select count from commerce_private.ai_global_usage where day=d),0))));
end $$;

create function public.control_smart_ai(p_change jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare chosen text:=p_change->>'plan'; features text[]; n integer:=(p_change->>'limit')::int;
begin
 if not commerce_private.is_super_admin() then raise exception 'permission denied' using errcode='42501'; end if;
 if p_change is not null then
  if n is null or n not between 0 and 100000 or jsonb_typeof(p_change->'features') is distinct from 'array'
    or octet_length(p_change::text)>1024 then raise exception 'invalid settings'; end if;
  select coalesce(array_agg(distinct value),'{}') into features from jsonb_array_elements_text(p_change->'features');
  if not features <@ commerce_private.ai_ceiling(chosen) then raise exception 'invalid features'; end if;
  update commerce_private.ai_plan_limits set smart_limit=n,smart_features=features where plan=chosen;
  if not found then raise exception 'unknown plan'; end if;
  insert into commerce_private.platform_audit(actor,action,detail) values(auth.uid(),'ai.plan',jsonb_build_object('plan',chosen,'limit',n,'features',features));
 end if;
 return jsonb_build_object('plans',(select jsonb_agg(jsonb_build_object('plan',plan,'limit',smart_limit,
  'weekly',plan in ('FREE','START'),'features',smart_features,'options',commerce_private.ai_ceiling(plan))
  order by array_position(array['FREE','START','STANDARD','PLUS','PRO','PREMIUM'],plan)) from commerce_private.ai_plan_limits),
 'stats',(select coalesce(jsonb_agg(z),'[]') from (select feature,case when state='pending' and started<now()-interval '3 minutes'
  then 'expired' else state end status,count(*) total from commerce_private.ai_operations
  where started>=now()-interval '7 days' group by 1,2 order by 1,2) z));
end $$;
revoke all on function public.smart_ai_access(uuid),public.control_smart_ai(jsonb) from public,anon;
grant execute on function public.smart_ai_access(uuid),public.control_smart_ai(jsonb) to authenticated;

-- Only the verified edge identity can reserve and settle. The global provider cap
-- measures attempts. The shop allowance counts committed turns and live holds.
create function public.smart_ai_operation(p_business uuid,p_user uuid,p_request uuid,p_feature text,p_state text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare access_data jsonb; prior commerce_private.ai_operations; stamp timestamptz:=clock_timestamp();
 d date:=(stamp at time zone 'Asia/Tashkent')::date; cap integer; turn uuid; items jsonb; comparison jsonb;
begin
 if p_user is null or p_business is null or p_request is null or p_feature is null then raise exception 'invalid request'; end if;
 perform set_config('request.jwt.claim.sub',p_user::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'session_id',p_data->>'session')::text,true);
 perform pg_advisory_xact_lock(hashtextextended('ai104:'||p_business::text,0));
 select * into prior from commerce_private.ai_operations where business_id=p_business and request_id=p_request for update;
 if found then
  if prior.actor<>p_user or prior.feature<>p_feature or p_state='pending' then raise exception 'duplicate request' using errcode='23505'; end if;
  if prior.state='success' and p_state='success' then return jsonb_build_object('id',prior.turn_id); end if;
  if prior.state<>'pending' or prior.started<=stamp-interval '3 minutes' then raise exception 'expired request'; end if;
  if p_state='success' then
   access_data:=public.smart_ai_access(p_business);
   if (access_data->>'enabled')::boolean is not true or not (access_data->'features' ? p_feature) then raise exception 'access revoked' using errcode='42501';end if;
   if nullif(trim(p_data->>'answer'),'') is null then raise exception 'empty response'; end if;
   turn:=public.record_ai_turn(p_business,p_user,(p_data->>'chat')::uuid,p_data->>'question',p_data->>'answer',
     p_data->>'model',(p_data->>'input')::int,(p_data->>'output')::int,coalesce((p_data->>'profit')::boolean,true));
   insert into commerce_private.ai_usage as u(business_id,day,count) values(p_business,(prior.started at time zone 'Asia/Tashkent')::date,1)
     on conflict(business_id,day) do update set count=u.count+1;
  end if;
  update commerce_private.ai_operations set state=p_state,turn_id=turn where business_id=p_business and request_id=p_request;
  return jsonb_build_object('id',turn);
 end if;
 if p_state is distinct from 'pending' then raise exception 'missing request'; end if;
 access_data:=public.smart_ai_access(p_business);
 if (access_data->>'enabled')::boolean is not true then raise exception 'AI disabled'; end if;
 if not (access_data->'features' ? p_feature) then raise exception 'permission denied' using errcode='42501'; end if;
 if (access_data->>'remaining')::int<=0 then raise exception 'quota exceeded'; end if;
 insert into commerce_private.ai_user_window as w values(p_business,p_user,stamp,1)
 on conflict(business_id,user_id) do update set started_at=case when w.started_at<=stamp-interval '1 minute' then stamp else w.started_at end,
 requests=case when w.started_at<=stamp-interval '1 minute' then 1 else w.requests+1 end
 where w.started_at<=stamp-interval '1 minute' or w.requests<6;
 if not found then raise exception 'user rate exceeded'; end if;
 select ai_daily_budget into cap from commerce_private.platform_settings where singleton and ai_enabled for share;
 if not found or cap<=0 then raise exception 'AI disabled'; end if;
 insert into commerce_private.ai_global_usage as g(day,count) values(d,1)
 on conflict(day) do update set count=g.count+1 where g.count<cap;
 if not found then raise exception 'quota exceeded';end if;
 insert into commerce_private.ai_operations(business_id,request_id,actor,feature,state) values(p_business,p_request,p_user,p_feature,'pending');
 if p_feature in ('assistant','advisor','forecast') then
  with net as (
   select s.id,(s.created_at at time zone 'Asia/Tashkent')::date sold,i.product_id,i.quantity-coalesce(r.qty,0) qty
   from public.sales s cross join lateral jsonb_to_recordset(s.items) i(product_id uuid,quantity numeric)
   left join lateral (select sum(pr.quantity) qty from public.partial_returns pr where pr.sale_id=s.id and pr.product_id=i.product_id and pr.business_id=p_business) r on true
   where s.business_id=p_business and s.created_at>=(d-29)::timestamp at time zone 'Asia/Tashkent'
   and not exists(select from public.sale_returns sr where sr.sale_id=s.id)
  ), units as (select product_id,sum(qty) qty,count(distinct sold) filter(where qty>0) days from net group by product_id),
  stock as (select product_id,sum(quantity) qty from public.stock where business_id=p_business group by product_id),
  sample as (select count(distinct sold) filter(where qty>0)>=7 sufficient from net),
  products as (
   select p.name,p.attributes->>'unit' unit,coalesce(u.qty,0) sold_30d,coalesce(s.qty,0) on_hand,
    case when p_feature='forecast' and sufficient and u.days>=3 then
     ceil(greatest(0,u.qty*7/30-coalesce(s.qty,0))*scale_factor)/scale_factor end reorder_7d,
    case when p_feature='forecast' and sufficient then coalesce(u.qty,0)=0 and s.qty>0 end slow,
    case when p_feature='forecast' then sufficient and coalesce(u.days,0)>=3 end enough_history
   from public.products p cross join sample
   cross join lateral (select case when p.attributes->>'unit' in ('kg','litr','l') then 1000 else 1 end scale_factor) scale
   left join units u on u.product_id=p.id left join stock s on s.product_id=p.id
   where p.business_id=p_business order by reorder_7d desc nulls last,slow desc nulls last,on_hand,p.id limit 60
  ) select coalesce(jsonb_agg(products),'[]') into items from products;
  if p_feature='advisor' then
   comparison:=jsonb_build_object('current',commerce_private.smart_report(p_business,d-6,d+1),
    'previous',commerce_private.smart_report(p_business,d-13,d-6));
   if not commerce_private.can_access(p_business,'customer') then
    comparison:=comparison#-'{current,debt}'#-'{previous,debt}';
   end if;
  end if;
 end if;
 return jsonb_build_object('product_snapshot',items,'comparison',comparison);
end $$;
revoke all on function public.smart_ai_operation(uuid,uuid,uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.smart_ai_operation(uuid,uuid,uuid,text,text,jsonb) to service_role;

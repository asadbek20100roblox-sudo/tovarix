-- Compatible with Tvx before Smart AI. Keep global attempt/cost caps independent.
alter table public.ai_history
 drop constraint ai_history_question_check, drop constraint ai_history_answer_check,
 add check(char_length(question) between 1 and 16000),
 add check(char_length(answer) between 1 and 64000);

create or replace function public.reserve_ai_budget(p_model text,p_input integer,p_output integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_budget bigint; v_reserve bigint; v_day date:=(now() at time zone 'Asia/Tashkent')::date;
begin
  if p_input is null or p_input not between 1 and 64000 or (p_output is null or p_output not in (1200,8192)) then return false; end if;
  select ai_daily_usd_micros into v_budget from commerce_private.platform_settings where singleton and ai_daily_budget>0 for share;
  if not found or v_budget=0 then return false; end if;
  select ceil((p_input::numeric*input_micros_per_million+p_output::numeric*output_micros_per_million)/1000000)
    into v_reserve from commerce_private.ai_model_rates where model=p_model;
  if not found then return false; end if;
  update commerce_private.ai_global_usage set reserved_usd_micros=reserved_usd_micros+v_reserve
    where day=v_day and reserved_usd_micros+v_reserve<=v_budget;
  return found;
end
$$;

create table commerce_private.ai_holds(
 business_id uuid not null references public.businesses(id),
 actor uuid not null references auth.users(id),
 request_id uuid not null, started timestamptz not null default now(),
 pilot boolean not null, turn_id uuid, lease uuid not null default gen_random_uuid(),
 primary key(business_id,actor,request_id)
);
create index ai_open_holds on commerce_private.ai_holds(business_id,started) where turn_id is null;
alter table commerce_private.ai_holds enable row level security;
revoke all on commerce_private.ai_holds from public,anon,authenticated;

-- Preserve the existing AI quota and entitlement checks behind an additional
-- per-user lock. Both reservations roll back if either limit rejects the request.
create table if not exists commerce_private.ai_user_window (
  business_id uuid not null references public.businesses(id),
  user_id uuid not null references auth.users(id),
  started_at timestamptz not null,
  requests integer not null check (requests between 1 and 6),
  primary key(business_id,user_id)
);
alter table commerce_private.ai_user_window enable row level security;
revoke all on commerce_private.ai_user_window from public,anon,authenticated;


create function public.ai_reserve(p_business uuid,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare token uuid; requested_at timestamptz:=statement_timestamp(); master_enabled boolean; global_limit integer; v_limit integer; v_summary jsonb; v_products jsonb; v_day date:=(now() at time zone 'Asia/Tashkent')::date;
begin
  if not commerce_private.in_store(p_business,null) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if not commerce_private.can_access(p_business,'ai') or not exists(select 1 from commerce_private.entitlements
      where plan=commerce_private.effective_plan(p_business) and feature='ai')
    then raise exception 'permission denied' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('ai104:'||p_business::text,0));
  delete from commerce_private.ai_holds where business_id=p_business and turn_id is null and started<=now()-interval '3 minutes';
  if exists(select from commerce_private.ai_holds where business_id=p_business and actor=auth.uid() and request_id=p_request)
    then raise exception 'duplicate request' using errcode='23505'; end if;
  select ai_enabled,ai_daily_budget into master_enabled,global_limit from commerce_private.platform_settings where singleton;
  if coalesce(global_limit,0)=0 then raise exception 'AI disabled'; end if;
  if not coalesce(master_enabled,false) then
    perform 1 from commerce_private.ai_pilot where business_id=p_business and user_id=auth.uid() and expires_at>now()
      and remaining>(select count(*) from commerce_private.ai_holds where business_id=p_business and actor=auth.uid() and pilot and turn_id is null);
    if not found then raise exception 'AI disabled'; end if;
  end if;
  select l.daily_requests into v_limit from public.subscriptions s join commerce_private.ai_plan_limits l
    on l.plan=commerce_private.effective_plan(s.business_id) where s.business_id=p_business;
  if coalesce(v_limit,0)=0 then raise exception 'AI quota exceeded'; end if;
  if coalesce((select count from commerce_private.ai_usage where business_id=p_business and day=v_day),0)
    +(select count(*) from commerce_private.ai_holds where business_id=p_business and turn_id is null
      and (started at time zone 'Asia/Tashkent')::date=v_day)>=v_limit then raise exception 'AI quota exceeded'; end if;
  insert into commerce_private.ai_holds(business_id,actor,request_id,pilot)
    values(p_business,auth.uid(),p_request,not coalesce(master_enabled,false)) returning lease into token;
  insert into commerce_private.ai_user_window as w (business_id,user_id,started_at,requests)
    values (p_business,auth.uid(),requested_at,1)
  on conflict (business_id,user_id) do update
    set started_at=case when w.started_at <= requested_at-interval '1 minute' then requested_at else w.started_at end,
        requests=case when w.started_at <= requested_at-interval '1 minute' then 1 else w.requests+1 end
    where w.started_at <= requested_at-interval '1 minute' or w.requests<6;
  if not found then raise exception 'AI user rate exceeded'; end if;
  insert into commerce_private.ai_global_usage as daily(day,count) values(v_day,1)
    on conflict(day) do update set count=daily.count+1 where daily.count<global_limit;
  if not found then raise exception 'AI global quota exceeded'; end if;
  select coalesce(jsonb_agg(to_jsonb(daily) order by day), '[]') into v_summary from (
    select (created_at at time zone 'Asia/Tashkent')::date as day, count(*) as sales,
      sum(total) as revenue_uzs, case when commerce_private.can_access(p_business,'profit') then sum(total-cost) end as gross_profit_uzs
    from public.sales s where business_id=p_business and created_at>=now()-interval '30 days'
      and not exists(select 1 from public.sale_returns r where r.sale_id=s.id)
    group by 1
  ) daily;
  with sold as (
    select i.product_id,sum(i.quantity) as units from public.sales s
      cross join lateral jsonb_to_recordset(s.items) as i(product_id uuid,quantity numeric)
    where s.business_id=p_business and s.created_at>=now()-interval '30 days'
      and not exists(select 1 from public.sale_returns r where r.sale_id=s.id)
    group by i.product_id
  ), inventory as (
    select product_id,sum(quantity) as units from public.stock where business_id=p_business group by product_id
  )
  select coalesce(jsonb_agg(to_jsonb(items)), '[]') into v_products from (
    select p.name,coalesce(s.units,0) as sold_30d,coalesce(i.units,0) as on_hand
      from public.products p left join sold s on s.product_id=p.id left join inventory i on i.product_id=p.id
      where p.business_id=p_business order by i.units asc nulls first,s.units desc nulls last,p.id limit 100
  ) items;
  return jsonb_build_object('lease',token,'daily_sales',v_summary,'product_snapshot',v_products,'product_limit',100);
end

$$;
revoke all on function public.ai_reserve(uuid,uuid) from public,anon;
grant execute on function public.ai_reserve(uuid,uuid) to authenticated;

create or replace function commerce_private.ai_context(p_business uuid)
returns jsonb language sql security definer set search_path='' as $$
 select public.ai_reserve(p_business,gen_random_uuid())
$$;

create function public.ai_settle(p_business uuid,p_user uuid,p_request uuid,p_lease uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare h commerce_private.ai_holds; turn uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended('ai104:'||p_business::text,0));
 select * into strict h from commerce_private.ai_holds
   where business_id=p_business and actor=p_user and request_id=p_request for update;
 if h.lease is distinct from p_lease then raise exception 'stale reservation'; end if;
 if h.turn_id is not null then return jsonb_build_object('id',h.turn_id); end if;
 if p_data is null then
   delete from commerce_private.ai_holds where business_id=p_business and actor=p_user and request_id=p_request;
   return '{}'::jsonb;
 end if;
 if h.started<=now()-interval '3 minutes' or nullif(trim(p_data->>'answer'),'') is null then raise exception 'invalid completion'; end if;
 perform set_config('request.jwt.claim.sub',p_user::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'session_id',p_data->>'session')::text,true);
 if not commerce_private.in_store(p_business,null) or not commerce_private.can_access(p_business,'ai')
   then raise exception 'permission denied' using errcode='42501'; end if;
 if h.pilot then
   update commerce_private.ai_pilot set remaining=remaining-1 where business_id=p_business and user_id=p_user and remaining>0 and expires_at>now();
   if not found then raise exception 'AI disabled'; end if;
 end if;
 turn:=public.record_ai_turn(p_business,p_user,(p_data->>'chat')::uuid,p_data->>'question',p_data->>'answer',
    p_data->>'model',(p_data->>'input')::int,(p_data->>'output')::int,coalesce((p_data->>'profit')::boolean,true));
 insert into commerce_private.ai_usage as u(business_id,day,count) values(p_business,(h.started at time zone 'Asia/Tashkent')::date,1)
   on conflict(business_id,day) do update set count=u.count+1;
 update commerce_private.ai_holds set turn_id=turn where business_id=p_business and actor=p_user and request_id=p_request;
 return jsonb_build_object('id',turn);
end
$$;
revoke all on function public.ai_settle(uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ai_settle(uuid,uuid,uuid,uuid,jsonb) to service_role;

create or replace function commerce_private.ai_remaining(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare enabled boolean; allowance integer; consumed integer; global_cap integer; global_count integer; pilot integer;
  v_day date:=(now() at time zone 'Asia/Tashkent')::date;
begin
  if not commerce_private.can_access(p_business,'ai') or not commerce_private.in_store(p_business,null) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  select ai_enabled,ai_daily_budget into enabled,global_cap from commerce_private.platform_settings where singleton;
  select daily_requests into allowance from commerce_private.ai_plan_limits where plan=commerce_private.effective_plan(p_business);
  select count into consumed from commerce_private.ai_usage where business_id=p_business and day=v_day;
  select count into global_count from commerce_private.ai_global_usage where day=v_day;
  select remaining into pilot from commerce_private.ai_pilot
    where business_id=p_business and user_id=auth.uid() and expires_at>now();
  consumed:=coalesce(consumed,0)+(select count(*) from commerce_private.ai_holds
    where business_id=p_business and turn_id is null and started>now()-interval '3 minutes'
      and (started at time zone 'Asia/Tashkent')::date=v_day);
  pilot:=coalesce(pilot,0)-(select count(*) from commerce_private.ai_holds
    where business_id=p_business and actor=auth.uid() and turn_id is null and ai_holds.pilot and started>now()-interval '3 minutes');
  return jsonb_build_object('enabled',coalesce(global_cap,0)>0 and (coalesce(enabled,false) or coalesce(pilot,0)>0),
    'remaining',greatest(0,least(coalesce(allowance,0)-coalesce(consumed,0),coalesce(global_cap,0)-coalesce(global_count,0),
      case when enabled then allowance else coalesce(pilot,0) end)));
end
$$;

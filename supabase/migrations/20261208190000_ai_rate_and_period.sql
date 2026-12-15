-- Preserve the existing AI quota and entitlement checks behind an additional
-- per-user lock. Both reservations roll back if either limit rejects the request.
create table commerce_private.ai_user_window (
  business_id uuid not null references public.businesses(id),
  user_id uuid not null references auth.users(id),
  started_at timestamptz not null,
  requests integer not null check (requests between 1 and 6),
  primary key(business_id,user_id)
);
alter table commerce_private.ai_user_window enable row level security;
revoke all on commerce_private.ai_user_window from public,anon,authenticated;

alter function commerce_private.ai_context(uuid) rename to ai_context_business_budget;
revoke all on function commerce_private.ai_context_business_budget(uuid) from public,anon,authenticated;
create function commerce_private.ai_context(p_business uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  requested_at timestamptz := statement_timestamp();
begin
  if auth.uid() is null or not commerce_private.can_access(p_business,'ai')
      or not commerce_private.in_store(p_business,null) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  insert into commerce_private.ai_user_window as w (business_id,user_id,started_at,requests)
    values (p_business,auth.uid(),requested_at,1)
  on conflict (business_id,user_id) do update
    set started_at=case when w.started_at <= requested_at-interval '1 minute' then requested_at else w.started_at end,
        requests=case when w.started_at <= requested_at-interval '1 minute' then 1 else w.requests+1 end
    where w.started_at <= requested_at-interval '1 minute' or w.requests<6;
  if not found then raise exception 'AI user rate exceeded'; end if;
  return commerce_private.ai_context_business_budget(p_business);
end
$$;
revoke all on function commerce_private.ai_context(uuid) from public,anon;
grant execute on function commerce_private.ai_context(uuid) to authenticated;
create or replace function public.ai_context(p_business uuid)
returns jsonb language sql security invoker set search_path='' as $$
  select commerce_private.ai_context(p_business)
$$;

create function public.ai_report_period(p_business uuid,p_from date,p_until date)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare span integer; current_report jsonb; previous_report jsonb;
begin
  if not commerce_private.can_access(p_business,'ai') or not commerce_private.in_store(p_business,null) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if p_from is null or p_until is null or p_from not between date '2000-01-01' and date '2100-01-01'
      or p_until not between date '2000-01-01' and date '2100-01-01' then
    raise exception 'invalid period' using errcode='22023';
  end if;
  span:=p_until-p_from;
  if span not between 1 and 93 then
    raise exception 'invalid period' using errcode='22023';
  end if;
  if commerce_private.can_access(p_business,'analytics') then
    current_report:=public.sales_report(p_business,p_from,p_until);
    previous_report:=public.sales_report(p_business,p_from-span,p_from);
  end if;
  return jsonb_build_object('from',p_from,'until',p_until,'previous_from',p_from-span,'timezone','Asia/Tashkent',
    'as_of',statement_timestamp(),'current',current_report->'totals','previous',previous_report->'totals',
    'days',current_report->'days','popular',current_report->'popular','slow',current_report->'slow');
end
$$;
revoke all on function public.ai_report_period(uuid,date,date) from public,anon;
grant execute on function public.ai_report_period(uuid,date,date) to authenticated;

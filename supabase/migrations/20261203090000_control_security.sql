-- CONTROL security follow-up. Preserve all public RPC signatures and existing admin assignments.
-- An AAL2 JWT alone is insufficient after a ban or session revocation.
create or replace function commerce_private.control_eligible()
returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null
    and nullif(auth.jwt()->>'session_id','') is not null
    and exists (
      select 1 from auth.sessions s where s.id=(auth.jwt()->>'session_id')::uuid and s.user_id=auth.uid()
    )
    and exists (
      select 1 from commerce_private.platform_admins a join auth.users u on u.id=a.user_id
      where a.user_id=auth.uid() and a.role='SUPER_ADMIN' and u.email_confirmed_at is not null
        and (u.banned_until is null or u.banned_until<=now())
    )
$$;

-- Eligibility remains available at AAL1 for the first legitimate TOTP enrollment.
create or replace function commerce_private.is_super_admin()
returns boolean language sql stable security definer set search_path='' as $$
  select commerce_private.control_eligible() and coalesce(auth.jwt()->>'aal'='aal2',false)
$$;

create or replace function commerce_private.platform_overview()
returns jsonb language sql stable security definer set search_path='' as $$
  select case when commerce_private.is_super_admin() then
    jsonb_build_object(
      'businesses',(select count(*) from public.businesses),
      'subscriptions',(select count(*) from public.subscriptions where paid_until>now()),
      'payments',(select count(*) from commerce_private.billing_events),
      'ai_requests',(select coalesce(sum(count),0) from commerce_private.ai_usage where day=(now() at time zone 'Asia/Tashkent')::date),
      'tickets',(select coalesce(jsonb_agg(to_jsonb(t) order by created_at desc),'[]') from (
        select id,business_id,subject,message,created_at from public.support_tickets where closed_at is null order by created_at desc limit 50
      ) t),
      'audit',(select coalesce(jsonb_agg(to_jsonb(a) order by id desc),'[]') from (
        select id,actor,action,ticket,created_at from commerce_private.platform_audit order by id desc limit 50
      ) a)
    )
  end
$$;

create or replace function commerce_private.resolve_ticket(p_ticket uuid,p_resolution text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not commerce_private.is_super_admin() then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if p_resolution is null or char_length(trim(p_resolution)) not between 1 and 4000 then raise exception 'invalid resolution'; end if;
  update public.support_tickets set closed_at=now(),resolution=trim(p_resolution) where id=p_ticket and closed_at is null;
  if not found then raise exception 'ticket unavailable'; end if;
  insert into commerce_private.platform_audit(actor,action,ticket) values(auth.uid(),'support.resolve',p_ticket);
end
$$;

-- Subscription administration predates the centralized session check. Its owner-facing
-- actions stay compatible; its global ADMIN branch must use the same AAL2 predicate.
create or replace function commerce_private.manage_manual_subscription(p_business uuid,p_action text default 'list',
  p_id uuid default null,p_plan text default null,p_months integer default null,p_detail text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_admin boolean;
  v_owner boolean;
  v_handle text;
  v_request commerce_private.subscription_requests;
  v_amount bigint;
  v_code text;
  v_promo commerce_private.promos;
  v_claim commerce_private.promo_claims;
begin
  v_admin := commerce_private.is_super_admin();
  v_owner := p_business is not null and exists (
    select 1 from public.businesses where id=p_business and owner_id=auth.uid());
  if not (v_admin or v_owner) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if p_action='create' and v_owner then
    if p_id is null or p_months is null or p_months not in (1,12) then raise exception 'invalid request'; end if;
    v_code := nullif(upper(trim(p_detail)),'');
    perform pg_advisory_xact_lock(hashtextextended(p_business::text||p_id::text,15));
    select * into v_request from commerce_private.subscription_requests where business_id=p_business and request_key=p_id;
    if found then
      if (v_request.plan,v_request.months,v_request.promo_code) is distinct from (p_plan,p_months,v_code) then
        raise exception 'request mismatch';
      end if;
    else
      select case when p_months=1 then monthly_uzs else annual_uzs end into v_amount
        from public.plan_catalog where id=p_plan and id<>'FREE';
      if not found then raise exception 'invalid plan'; end if;
      if v_code is not null then
        select * into v_promo from commerce_private.promos where code=v_code and enabled and expires_at>now() for update;
        if not found or (v_promo.plan is not null and v_promo.plan<>p_plan) or v_promo.discount_percent>=100 then
          raise exception 'promo unavailable for this request';
        end if;
        select * into v_claim from commerce_private.promo_claims where code=v_code and user_id=auth.uid();
        if found then
          if v_claim.business_id<>p_business or exists(select 1 from commerce_private.billing_orders where promo_code=v_code and promo_user=auth.uid()) then
            raise exception 'promo already used';
          end if;
        else
          perform commerce_private.redeem_promo(p_business,v_code);
        end if;
        v_amount:=v_amount - v_amount*v_promo.discount_percent/100;
      end if;
      insert into commerce_private.subscription_requests(business_id,request_key,plan,months,amount_uzs,promo_code,promo_user)
        values(p_business,p_id,p_plan,p_months,v_amount,v_code,case when v_code is not null then auth.uid() end)
        returning * into v_request;
    end if;
  elsif p_action='telegram' and v_admin and p_business is null then
    if p_detail is null or p_detail !~ '^[A-Za-z0-9_]{5,32}$' then raise exception 'invalid Telegram handle'; end if;
    update commerce_private.platform_settings set telegram_handle=p_detail;
    insert into commerce_private.platform_audit(actor,action,detail)
      values(auth.uid(),'subscription.telegram',jsonb_build_object('handle',p_detail));
  elsif p_action<>'list' then
    select * into v_request from commerce_private.subscription_requests
      where id=p_id and ((v_owner and business_id=p_business) or (v_admin and p_business is null)) for update;
    if not found then raise exception 'request unavailable' using errcode='42501'; end if;
    if (p_action='CANCELLED' and v_owner and v_request.status in ('PENDING','CONTACTED','AWAITING_PAYMENT'))
      or (v_admin and p_business is null and (
        (v_request.status,p_action) in (('PENDING','CONTACTED'),('CONTACTED','AWAITING_PAYMENT'),
          ('AWAITING_PAYMENT','PAYMENT_VERIFIED'),('PAYMENT_VERIFIED','ACTIVATED'))
        or (p_action='REJECTED' and v_request.status in ('PENDING','CONTACTED','AWAITING_PAYMENT')))) then
      if p_action='PAYMENT_VERIFIED' and (p_detail is null or length(trim(p_detail)) not between 4 and 120) then
        raise exception 'payment reference required';
      end if;
      if p_action='ACTIVATED' then
        update public.subscriptions set
          paid_until=(case when plan=v_request.plan then greatest(paid_until,now()) else now() end)
            +make_interval(months=>v_request.months),
          plan=v_request.plan where business_id=v_request.business_id;
        if not found then raise exception 'subscription missing'; end if;
      end if;
      update commerce_private.subscription_requests set status=p_action,
        payment_ref=case when p_action='PAYMENT_VERIFIED' then lower(trim(p_detail)) else payment_ref end
        where id=v_request.id;
      insert into public.audit_log(business_id,actor_id,action,detail)
        values(v_request.business_id,auth.uid(),'subscription.manual',jsonb_build_object('request',v_request.id,'status',p_action));
      if v_admin and p_business is null then
        insert into commerce_private.platform_audit(actor,action,detail)
          values(auth.uid(),'subscription.manual',jsonb_build_object('request',v_request.id,'status',p_action));
      end if;
    elsif v_request.status<>p_action or (p_action='PAYMENT_VERIFIED' and v_request.payment_ref is distinct from lower(trim(p_detail))) then
      raise exception 'invalid transition';
    end if;
  end if;
  select telegram_handle into v_handle from commerce_private.platform_settings;
  return jsonb_build_object('handle',v_handle,'created',v_request.id,'rows',coalesce((
    select jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id) from (
      select id,business_id,plan,months,amount_uzs,status,created_at
      from commerce_private.subscription_requests
      where (v_owner and business_id=p_business) or (v_admin and p_business is null)
      order by created_at desc,id limit 50
    ) r),'[]'));
end
$$;

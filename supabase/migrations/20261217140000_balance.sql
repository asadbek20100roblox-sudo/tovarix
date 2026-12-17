-- Wallet writes serialize on the existing subscription, including the very first credit.
create table commerce_private.wallets(
 business_id uuid primary key references public.subscriptions(business_id),
 cash bigint not null default 0 check(cash between 0 and 4000000000000000),
 bonus bigint not null default 0 check(bonus between 0 and 4000000000000000),
 revision bigint not null default 0,
 started timestamptz, ends timestamptz, frozen timestamptz,
 purchased text references public.plan_catalog(id),
 paid_cash bigint not null default 0 check(paid_cash>=0),
 paid_bonus bigint not null default 0 check(paid_bonus>=0),
 months int not null default 1 check(months in (1,12)),
 consent uuid, authorized bigint, renew_plan text references public.plan_catalog(id)
);
create table commerce_private.wallet_log(
 id bigint generated always as identity primary key,
 business_id uuid not null references commerce_private.wallets,
 revision bigint not null, actor uuid not null, request uuid not null,
 kind text not null, payload jsonb not null, result jsonb not null,
 cash_delta bigint not null, bonus_delta bigint not null,
 posted timestamptz not null default clock_timestamp(),
 unique(business_id,request),unique(business_id,revision)
);
create index wallet_rate on commerce_private.wallet_log(actor,posted);
create unique index wallet_transfer on commerce_private.wallet_log(lower(btrim(payload->>'reference'))) where kind='credit';
create unique index wallet_reverse on commerce_private.wallet_log(business_id,(payload->>'original')) where kind='reverse';
alter table commerce_private.wallets enable row level security;
alter table commerce_private.wallet_log enable row level security;
revoke all on commerce_private.wallets,commerce_private.wallet_log from public,anon,authenticated,service_role;
create function commerce_private.wallet_immutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'append only';end $$;
create trigger wallet_append_only before update or delete or truncate on commerce_private.wallet_log
 for each statement execute function commerce_private.wallet_immutable();

create or replace function commerce_private.effective_plan(p_business uuid)
returns text language sql stable set search_path='' as $$
 select coalesce((select case when s.paid_until>now() and s.plan<>'FREE' then s.plan
   when s.trial_started_at is not null and s.trial_until>now() then 'PREMIUM' else 'FREE' end
   from public.subscriptions s where s.business_id=p_business),'FREE')
$$;

-- Existing activation channels may not overwrite a managed period or discard legacy time.
create function commerce_private.wallet_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare w commerce_private.wallets;
begin
 select * into w from commerce_private.wallets where business_id=old.business_id;
 if found and (w.frozen is not null or w.ends>now() or w.consent is not null) then
   if (new.plan,new.paid_until) is distinct from
     (w.purchased,case when w.frozen is null then w.ends end)
     or (w.frozen is not null and new.trial_until>now()) then raise exception 'managed subscription'; end if;
 elsif old.paid_until>now() and old.plan<>'FREE' and new.paid_until>now() and
   (new.plan<>old.plan or new.paid_until<old.paid_until) then
   if old.plan=new.plan then
     new.paid_until:=old.paid_until;
   elsif new.plan<>'FREE' then
     -- Legacy manual activation supplies a fresh end date, not the old credit.
     new.paid_until:=(case when new.paid_until=old.paid_until then now() else new.paid_until end)
       + (old.paid_until-now())*(select a.monthly_uzs::numeric/n.monthly_uzs
          from public.plan_catalog a,public.plan_catalog n where a.id=old.plan and n.id=new.plan);
   end if;
 end if;
 if new.paid_until>now() and new.plan<>'FREE' then new.trial_until:=null;end if;
 return new;
end $$;
create trigger protect_subscription before update of plan,paid_until,trial_until on public.subscriptions
 for each row execute function commerce_private.wallet_guard();

create function commerce_private.wallet_op(b uuid,d jsonb,worker boolean)
returns jsonb language plpgsql security definer set search_path='' set timezone='Asia/Tashkent' as $$
declare
 s public.subscriptions; w commerce_private.wallets; prior commerce_private.wallet_log;
 op text:=coalesce(d->>'action','view'); who uuid:=auth.uid(); own uuid; admin boolean:=commerce_private.is_super_admin();
 stamp timestamptz:=clock_timestamp(); at_time timestamptz; stop_at timestamptz;
 req uuid; target text:=d->>'plan'; months_count int:=coalesce((d->>'months')::int,1);
 amount bigint:=coalesce((d->>'amount')::bigint,0); days_count int:=coalesce((d->>'days')::int,0);
 delta bigint:=0; extra bigint:=0; credit_cash bigint:=0; credit_bonus bigint:=0;
 cost bigint:=0; use_bonus bigint; fraction numeric; remaining interval; active boolean;
 answer jsonb; apply_change boolean:=false; offer jsonb; buying boolean;
begin
 if d is null or jsonb_typeof(d)<>'object' or octet_length(d::text)>2048 then raise exception 'invalid operation';end if;
 select owner_id into own from public.businesses where id=b for share;
 if own is null then raise exception 'permission denied' using errcode='42501';end if;
 if worker then
   if op<>'renew' then raise exception 'permission denied';end if;
   who:=own;
 else
   if not exists(select from auth.users u join auth.sessions se on se.user_id=u.id
    where u.id=who and se.id=(auth.jwt()->>'session_id')::uuid and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<=now())) or not coalesce(case
    when op='view' then who=own or admin
    when op in ('quote','buy','auto_on','auto_off','request') then who=own
    when op in ('credit','bonus','reverse','grant','gift','extend','change','freeze','resume','cancel','trial','end_trial') then admin
    else false end,false) then raise exception 'permission denied' using errcode='42501';end if;
 end if;
 select * into strict s from public.subscriptions where business_id=b for update;
 select * into w from commerce_private.wallets where business_id=b for update;
 if not found then
   w.business_id:=b; w.revision:=0; w.cash:=0; w.bonus:=0; w.months:=1; w.paid_cash:=0; w.paid_bonus:=0;
 end if;
 stamp:=clock_timestamp();
 if op='view' then
   return jsonb_build_object('cash',w.cash,'bonus',w.bonus,'version',w.revision,'plan',commerce_private.effective_plan(b),
    'until',s.paid_until,'trial',s.trial_until,'frozen',w.frozen,'contract',s.plan,'renew',w.consent=own,'authorized',case when w.consent=own then w.authorized end,
    'price',(select case when w.months=1 then monthly_uzs else annual_uzs end from public.plan_catalog where id=s.plan),
    'eligible',w.ends=s.paid_until and w.paid_cash+w.paid_bonus>0 and s.paid_until>stamp,'months',w.months,'ending',greatest(s.paid_until,s.trial_until) between stamp and stamp+interval '3 days',
    'low',w.consent=own and w.cash+w.bonus<w.authorized,
    'history',coalesce((select jsonb_agg(to_jsonb(x) order by revision desc) from (
      select revision,request,kind,cash_delta,bonus_delta,posted,payload->>'amount' as amount,result->>'plan' as plan,
        case when admin then payload->>'reference' end as reference,
        case when admin then actor end as operator_id,case when admin then payload->>'reason' end as reason,
        exists(select from commerce_private.wallet_log reversal where reversal.business_id=b and reversal.kind='reverse'
          and reversal.payload->>'original'=wallet_log.request::text) as reversed
      from commerce_private.wallet_log where business_id=b and revision<coalesce((d->>'before')::bigint,9223372036854775807)
      order by revision desc limit 30) x),'[]'::jsonb));
 end if;
 if op<>'quote' then
   req:=(d->>'request')::uuid;
   if req is null or (d->'confirmed' is distinct from 'true'::jsonb and d->'preview' is distinct from 'true'::jsonb) then raise exception 'confirmation required';end if;
   select * into prior from commerce_private.wallet_log where business_id=b and request=req;
   if found then
     if prior.actor<>who or prior.payload<>d then raise exception 'request mismatch';end if;
     return prior.result;
   end if;
   if not worker and (d->>'version')::bigint is distinct from w.revision then raise exception 'stale balance';end if;
   if op not in ('buy','renew','request','auto_on','auto_off') and length(btrim(coalesce(d->>'reason','')))<4 then raise exception 'reason required';end if;
   if not worker and (select count(*) from commerce_private.wallet_log where actor=who and posted>stamp-interval '1 minute')>=30 then raise exception 'rate limit';end if;
 end if;
 buying:=op in ('quote','buy','renew');
 at_time:=stamp;
 if op='buy' then
   at_time:=(d->'offer'->>'at')::timestamptz;
   if at_time is null or at_time not between stamp-interval '60 seconds' and stamp then raise exception 'expired quote';end if;
 end if;
 if op in ('cancel','change','freeze','resume','grant','gift','extend','trial','end_trial') and d?'asOf' then
   at_time:=(d->>'asOf')::timestamptz;
   if at_time is null or at_time not between stamp-interval '60 seconds' and stamp then raise exception 'expired quote';end if;
   stamp:=at_time;
 end if;
 if op='renew' then
   if w.consent is distinct from own or w.renew_plan is distinct from s.plan or w.frozen is not null
     or s.paid_until is null or s.paid_until>stamp or s.paid_until<stamp-interval '3 days'
     or not exists(select from auth.users where id=own and (banned_until is null or banned_until<=stamp)) then return null;end if;
   target:=s.plan; months_count:=w.months;
 end if;
 stop_at:=coalesce(w.frozen,at_time);
 active:=coalesce(s.paid_until,w.ends)>stop_at and s.plan<>'FREE';
 remaining:=greatest(interval '0',coalesce(s.paid_until,w.ends)-stop_at);
 if coalesce(active,false) and w.started is not null and w.ends=coalesce(s.paid_until,w.ends) and w.purchased=s.plan then
   fraction:=least(1,extract(epoch from remaining)/nullif(extract(epoch from w.ends-w.started),0));
   credit_cash:=floor(w.paid_cash*fraction);
   credit_bonus:=floor(w.paid_bonus*fraction);
 end if;
 if w.frozen is not null and op not in ('resume','cancel','credit','bonus','reverse','request','auto_off') then raise exception 'frozen';end if;
 if buying then
   if months_count not in (1,12) then raise exception 'invalid cycle';end if;
   select case when months_count=1 then monthly_uzs else annual_uzs end into cost from public.plan_catalog
     where id=target and id<>'FREE' for share;
   if cost is null or cost<=0 then raise exception 'invalid plan';end if;
   if op='renew' and (cost is distinct from w.authorized or cost>w.cash+w.bonus) then return null;end if;
   -- Preserve non-wallet entitlements as time, never convert a gift to cash.
   if active and target=s.plan then
     credit_cash:=0;credit_bonus:=0;
   elsif active and (fraction is null or w.paid_cash+w.paid_bonus=0) then
     remaining:=remaining*(select old.monthly_uzs::numeric/n.monthly_uzs from public.plan_catalog old,public.plan_catalog n where old.id=s.plan and n.id=target);
   else remaining:=interval '0';end if;
   use_bonus:=least(w.bonus+credit_bonus,cost);
   delta:=credit_cash-(cost-use_bonus); extra:=credit_bonus-use_bonus;
   s.paid_until:=at_time+make_interval(months=>months_count)+remaining;
   offer:=jsonb_build_object('at',at_time,'plan',target,'months',months_count,'cost',cost,'cashCredit',credit_cash,
    'bonusCredit',credit_bonus,'cashAfter',w.cash+delta,'bonusAfter',w.bonus+extra,'until',s.paid_until,'version',w.revision);
   if op='quote' then return offer;end if;
   if op='buy' and d->'offer' is distinct from offer then raise exception 'stale quote';end if;
   -- Blended residual value for a same-plan extension. Gifts have zero basis.
   if active and target=s.plan and fraction is not null then
     w.paid_cash:=floor(w.paid_cash*fraction)+cost-use_bonus;
     w.paid_bonus:=floor(w.paid_bonus*fraction)+use_bonus;
   else w.paid_cash:=cost-use_bonus;w.paid_bonus:=use_bonus;end if;
   w.started:=at_time;
   w.months:=months_count;s.plan:=target; apply_change:=true;
   if op='buy' then w.consent:=null;w.authorized:=null;end if;
 elsif op in ('credit','bonus','request') then
   if amount not between 1 and 1000000000000 then raise exception 'invalid amount';end if;
   if op='credit' then
     if length(btrim(coalesce(d->>'reference',''))) not between 4 and 80 then raise exception 'reference required';end if;
     if d->>'topup' is not null and not exists(select from commerce_private.wallet_log l where
       l.business_id=b and l.kind='request' and l.request::text=d->>'topup' and (l.payload->>'amount')::bigint=amount)
       then raise exception 'invalid topup request';end if;
     delta:=amount;
   elsif op='bonus' then extra:=amount;
   elsif exists(select from commerce_private.wallet_log where business_id=b and kind='request' and posted>stamp-interval '1 minute') then raise exception 'rate limit';end if;
 elsif op='reverse' then
   select * into prior from commerce_private.wallet_log where business_id=b and request=(d->>'original')::uuid and kind in ('credit','bonus');
   if not found or prior.request::text<>d->>'original' then raise exception 'invalid reversal';end if;
   delta:=-prior.cash_delta;extra:=-prior.bonus_delta;
 elsif op='auto_on' then
   if not coalesce(active,false) or w.ends is distinct from s.paid_until or w.paid_cash+w.paid_bonus=0 then raise exception 'purchase required';end if;
   select case when w.months=1 then monthly_uzs else annual_uzs end into w.authorized from public.plan_catalog where id=s.plan;
   if w.authorized is distinct from amount then raise exception 'price changed';end if;
   w.consent:=own;w.renew_plan:=s.plan;
 elsif op='auto_off' then w.consent:=null;w.authorized:=null;
 elsif op in ('trial','end_trial') then
   if op='trial' then
     if days_count not between 1 and 30 or active then raise exception 'invalid trial';end if;
     s.trial_started_at:=stamp;s.trial_until:=stamp+make_interval(days=>days_count);
   else s.trial_until:=null;end if;

 else
   apply_change:=true;w.consent:=null;w.authorized:=null;
   if op='freeze' and active then
     w.frozen:=stamp;w.ends:=s.paid_until;s.paid_until:=null;
   elsif op='resume' and w.frozen is not null then
     s.paid_until:=stamp+remaining;w.started:=w.started+(stamp-w.frozen);w.frozen:=null;
   elsif op='cancel' and active then
     delta:=credit_cash;extra:=credit_bonus;s.paid_until:=null;s.plan:='FREE';w.frozen:=null;
     w.started:=null;w.paid_cash:=0;w.paid_bonus:=0;
   elsif op='change' and active and exists(select from public.plan_catalog where id=target and id<>'FREE') then
     s.paid_until:=stamp+remaining*(select old.monthly_uzs::numeric/n.monthly_uzs from public.plan_catalog old,public.plan_catalog n where old.id=s.plan and n.id=target);
     w.started:=stamp;w.paid_cash:=credit_cash;w.paid_bonus:=credit_bonus;s.plan:=target;
   elsif op in ('grant','gift','extend') and days_count between 1 and 3660 then
     if op='extend' then target:=s.plan;end if;
     if not exists(select from public.plan_catalog where id=target and id<>'FREE') or (active and s.plan<>target) then raise exception 'change plan first';end if;
     s.plan:=target;s.paid_until:=greatest(stamp,s.paid_until)+make_interval(days=>days_count);
     w.started:=stamp;w.paid_cash:=credit_cash;w.paid_bonus:=credit_bonus;
   else raise exception 'invalid action';end if;
 end if;
 if w.cash+delta<0 or w.bonus+extra<0 then raise exception 'insufficient balance';end if;
 w.cash:=w.cash+delta;w.bonus:=w.bonus+extra;w.revision:=w.revision+1;
 if apply_change then
   w.purchased:=s.plan;
   if w.frozen is null then w.ends:=s.paid_until;end if;
   s.trial_until:=null;
 end if;
 if d->'preview'='true'::jsonb then
   return jsonb_build_object('cashAfter',w.cash,'bonusAfter',w.bonus,'until',s.paid_until,'trial',s.trial_until,'plan',s.plan,'at',stamp);
 end if;
 if op in ('trial','end_trial') then
   update public.subscriptions set trial_started_at=s.trial_started_at,trial_until=s.trial_until where business_id=b;
 end if;
 insert into commerce_private.wallets select w.* on conflict(business_id) do update set
  cash=w.cash,bonus=w.bonus,revision=w.revision,started=w.started,ends=w.ends,frozen=w.frozen,
  purchased=w.purchased,paid_cash=w.paid_cash,paid_bonus=w.paid_bonus,months=w.months,
  consent=w.consent,authorized=w.authorized,renew_plan=w.renew_plan;
 if apply_change then
   update public.subscriptions set plan=s.plan,paid_until=s.paid_until,trial_until=null where business_id=b;
 end if;
 answer:=jsonb_build_object('version',w.revision,'cash',w.cash,'bonus',w.bonus,'plan',s.plan,'until',s.paid_until,'offer',offer);
 insert into commerce_private.wallet_log(business_id,revision,actor,request,kind,payload,result,cash_delta,bonus_delta)
 values(b,w.revision,who,req,op,d,answer,delta,extra);
 return answer;
end $$;

create function public.shop_balance(p_business uuid,p_data jsonb default '{}')
returns jsonb language sql security definer set search_path='' as $$
 select commerce_private.wallet_op(p_business,p_data,false)
$$;
create function public.renew_balances() returns integer language plpgsql security definer set search_path='' as $$
declare r record; n int:=0;
begin
 for r in select s.business_id from public.subscriptions s join commerce_private.wallets w using(business_id)
   where w.consent is not null and s.paid_until between now()-interval '3 days' and now()
   and w.cash+w.bonus>=w.authorized and w.renew_plan=s.plan
   and exists(select from public.businesses b join auth.users u on u.id=b.owner_id where b.id=s.business_id and b.owner_id=w.consent and (u.banned_until is null or u.banned_until<=now()))
   and exists(select from public.plan_catalog c where c.id=s.plan and w.authorized=case when w.months=1 then c.monthly_uzs else c.annual_uzs end)
   order by s.paid_until limit 100 for update of s skip locked loop
   if commerce_private.wallet_op(r.business_id,jsonb_build_object('action','renew','request',gen_random_uuid(),'confirmed',true),true) is not null then n:=n+1;end if;
 end loop;
 return n;
end $$;
revoke all on function commerce_private.wallet_guard(),commerce_private.wallet_immutable(),commerce_private.wallet_op(uuid,jsonb,boolean),public.shop_balance(uuid,jsonb),public.renew_balances() from public,anon,authenticated;
grant execute on function public.shop_balance(uuid,jsonb) to authenticated;
grant execute on function public.renew_balances() to service_role;

create or replace function public.control_shop_list(p_search text default '',p_status text default 'all',p_offset integer default 0)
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
      and (coalesce(p_search,'')='' or strpos(lower(concat_ws(' ',x.business_id,x.name,x.owner_name,x.email,x.phone)),lower(left(btrim(p_search),100)))>0)
    order by x.created_at desc nulls last,x.id
    limit 26 offset greatest(0,least(coalesce(p_offset,0),10000))
  ) q),'[]'::jsonb);
end $$;

create unique index wallet_request_settled on commerce_private.wallet_log(business_id,(payload->>'topup'))
 where kind='credit' and payload->>'topup' is not null;
create function public.balance_requests(p_before bigint default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not commerce_private.is_super_admin() then raise exception 'permission denied' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.id desc) from (
   select l.id,l.business_id,b.name,l.request,l.posted,l.payload->>'amount' as amount
   from commerce_private.wallet_log l join public.businesses b on b.id=l.business_id
   where l.kind='request' and (p_before is null or l.id<p_before)
    and not exists(select from commerce_private.wallet_log c where c.business_id=l.business_id
      and c.kind='credit' and c.payload->>'topup'=l.request::text)
   order by l.id desc limit 25) x),'[]'::jsonb);
end $$;
revoke all on function public.balance_requests(bigint) from public,anon,authenticated;
grant execute on function public.balance_requests(bigint) to authenticated;

-- Independent of subscription payments. No provider is connected by this migration.
create table commerce_private.retail_access (
 plan text not null references public.plan_catalog(id), feature text not null,
 enabled boolean not null, primary key(plan,feature)
);
alter table commerce_private.retail_access enable row level security;
revoke all on commerce_private.retail_access from public,anon,authenticated;
insert into commerce_private.retail_access
 select id,f,true from public.plan_catalog cross join unnest(array['import','scale','prices','payments']) f
 where id in ('STANDARD','PLUS','PRO','PREMIUM') or (id='START' and f in ('scale','import'));

create function commerce_private.retail_allowed(b uuid,f text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from commerce_private.retail_access where plan=commerce_private.effective_plan(b) and feature=f and enabled)
$$;
revoke all on function commerce_private.retail_allowed(uuid,text) from public,anon,authenticated;

create function public.retail_access(p_business uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(commerce_private.in_store(p_business,null),false) then raise exception 'permission denied' using errcode='42501'; end if;
 return jsonb_build_object('import',commerce_private.retail_allowed(p_business,'import'),
 'scale',commerce_private.retail_allowed(p_business,'scale'),'prices',commerce_private.retail_allowed(p_business,'prices'),
 'payments',commerce_private.retail_allowed(p_business,'payments'));
end $$;
revoke all on function public.retail_access(uuid) from public,anon;
grant execute on function public.retail_access(uuid) to authenticated;

-- Preserve existing import lock, catalog limits, replay and audit. Units must be established at insert.
create or replace function commerce_private.import_catalog(p_business uuid,p_request uuid,p_rows jsonb,p_mode text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare intent jsonb:=jsonb_build_array(p_mode,p_rows); previous commerce_private.catalog_import_requests;
  item record; found_id uuid; inserted integer:=0; updated integer:=0; skipped integer:=0; outcome jsonb;
begin
  if auth.uid() is null or not commerce_private.can_access(p_business,'catalog')
     or not commerce_private.can_access(p_business,'cost') or not commerce_private.in_store(p_business,null) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if p_request is null or p_mode is null or p_mode not in ('reject','skip','update')
     or jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'invalid import' using errcode='22023'; end if;
  if jsonb_array_length(p_rows) not between 1 and 500 or octet_length(p_rows::text)>500000 then
    raise exception 'invalid import size' using errcode='22023';
  end if;
  -- Shares the lock used by the insert quota trigger. Duplicate checks and the
  -- idempotency record are evaluated while concurrent catalog imports wait.
  perform pg_advisory_xact_lock(hashtextextended('products:'||p_business::text,0));
  select * into previous from commerce_private.catalog_import_requests
    where business_id=p_business and actor_id=auth.uid() and request_id=p_request;
  if found then
    if previous.payload is distinct from intent then raise exception 'different payload for request' using errcode='22023'; end if;
    return previous.result;
  end if;
  if not commerce_private.retail_allowed(p_business,'import') or
    (p_mode='update' and not commerce_private.retail_allowed(p_business,'prices')) then raise exception 'plan denied' using errcode='42501'; end if;
  if exists(select from jsonb_array_elements(p_rows) j where coalesce(j->>'unit','dona') not in ('dona','kg','litr')
      or (j?'opening_store' and coalesce(j->>'unit','dona')='dona' and (j->>'stock')::numeric<>trunc((j->>'stock')::numeric)))
    then raise exception 'invalid opening unit';end if;
  if exists(select 1 from jsonb_to_recordset(p_rows) as r(name text,barcode text,price numeric,cost numeric)
    where r.name is null or char_length(btrim(r.name)) not between 1 and 200
       or r.barcode is null or char_length(btrim(r.barcode)) not between 1 and 128
       or r.price is null or r.price not between 0 and 1000000000000 or r.price<>trunc(r.price)
       or r.cost is null or r.cost not between 0 and 1000000000000 or r.cost<>trunc(r.cost)) then
    raise exception 'invalid product row' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_to_recordset(p_rows) as r(barcode text) group by btrim(r.barcode) having count(*)>1) then
    raise exception 'duplicate barcode in file' using errcode='22023';
  end if;
  for item in select btrim(r.name) as name,btrim(r.barcode) as barcode,r.price,r.cost,r.unit
    from jsonb_to_recordset(p_rows) as r(name text,barcode text,price numeric,cost numeric,unit text) order by btrim(r.barcode)
  loop
    select p.id into found_id from public.products p where p.business_id=p_business and p.barcode=item.barcode for update;
    if found then
      if p_mode='reject' then raise exception 'barcode already in catalog' using errcode='23505';
      elsif p_mode='skip' then skipped:=skipped+1;
      else
        if exists(select from commerce_private.retail_rules where product_id=found_id) then raise exception 'protected product'; end if;
        if item.unit is not null and exists(select from public.products where id=found_id and coalesce(attributes->>'unit','dona')<>item.unit)
          then raise exception 'base unit locked'; end if;
        update public.products set name=item.name,price=item.price,cost=item.cost where id=found_id and business_id=p_business;
        updated:=updated+1;
      end if;
    else
      insert into public.products(business_id,name,barcode,price,cost,attributes) values(p_business,item.name,item.barcode,item.price,item.cost,jsonb_build_object('unit',coalesce(item.unit,'dona')));
      inserted:=inserted+1;
    end if;
  end loop;
  outcome:=jsonb_build_object('inserted',inserted,'updated',updated,'skipped',skipped);
  insert into commerce_private.catalog_import_requests values(p_business,auth.uid(),p_request,intent,outcome,now());
  insert into public.audit_log(business_id,actor_id,action,detail) values(p_business,auth.uid(),'catalog.import',outcome);
  return outcome;
end
$$;
-- Price-only update: lock in deterministic order, reject stale previews, audit via retail_unit.
create function public.retail_prices(p_business uuid,p_request uuid,p_rows jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare item record; prior commerce_private.catalog_import_requests; intent jsonb:=jsonb_build_array('prices',p_rows); result jsonb;
begin
 if not exists(select from public.businesses where id=p_business and owner_id=auth.uid())
 or not commerce_private.in_store(p_business,null) or not commerce_private.retail_allowed(p_business,'prices')
 then raise exception 'permission denied' using errcode='42501'; end if;
 if p_request is null or jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 500
 or octet_length(p_rows::text)>150000 then raise exception 'invalid batch'; end if;
 perform pg_advisory_xact_lock(hashtextextended('products:'||p_business::text,0));
 select * into prior from commerce_private.catalog_import_requests where business_id=p_business and actor_id=auth.uid() and request_id=p_request;
 if found then
  if prior.payload is distinct from intent then raise exception 'different payload for request';end if;
  return prior.result;
 end if;
 if exists(select from jsonb_array_elements(p_rows) r group by (r->>'id')::uuid having count(*)>1) then raise exception 'duplicate product';end if;
 for item in select * from jsonb_to_recordset(p_rows) as r(id uuid,price numeric,cost numeric,proposed numeric) order by id loop
  if item.proposed is null or item.proposed not between 0 and 1000000000000 or trunc(item.proposed)<>item.proposed then raise exception 'invalid price';end if;
  update public.products set price=item.proposed where id=item.id and business_id=p_business and price=item.price and cost=item.cost
   and not exists(select from commerce_private.retail_rules where product_id=item.id);
  if not found then raise exception 'stale or protected product';end if;
 end loop;
 result:=jsonb_build_object('updated',jsonb_array_length(p_rows));
 insert into commerce_private.catalog_import_requests values(p_business,auth.uid(),p_request,intent,result,now());
 return result;
end $$;
revoke all on function public.retail_prices(uuid,uuid,jsonb) from public,anon;
grant execute on function public.retail_prices(uuid,uuid,jsonb) to authenticated;

-- Only the integration service can enroll marked SKUs and regulator-verified identities.
create table commerce_private.marked_skus(
 business_id uuid not null,product_id uuid not null,gtin text not null check(gtin~'^[0-9]{14}$'),
 primary key(business_id,product_id), unique(business_id,gtin),
 foreign key(business_id,product_id) references public.products(business_id,id)
);
create table commerce_private.verified_marks(
 business_id uuid not null,product_id uuid not null,identity_hash text primary key check(identity_hash~'^[0-9a-f]{64}$'),
 verified_until timestamptz not null, sale_id uuid references public.sales(id),
 foreign key(business_id,product_id) references commerce_private.marked_skus
);
create table commerce_private.receipt_terms(
 sale_id uuid primary key references public.sales(id),branded boolean not null
);
alter table commerce_private.marked_skus enable row level security;
alter table commerce_private.verified_marks enable row level security;
alter table commerce_private.receipt_terms enable row level security;
revoke all on commerce_private.marked_skus,commerce_private.verified_marks,commerce_private.receipt_terms from public,anon,authenticated;
create function commerce_private.retail_receipt() returns trigger language plpgsql security definer set search_path='' as $$
declare item record; codes jsonb; used int;
begin
 insert into commerce_private.receipt_terms values(new.id,coalesce(commerce_private.effective_plan(new.business_id) not in ('STANDARD','PLUS','PRO','PREMIUM'),true));
 for item in select i.* from jsonb_to_recordset(new.items) i(product_id uuid,quantity numeric)
  join commerce_private.marked_skus m on m.business_id=new.business_id and m.product_id=i.product_id order by i.product_id loop
  select j->'marks' into codes from jsonb_array_elements(new.payload->1) j where (j->>'product_id')::uuid=item.product_id;
  if jsonb_typeof(codes) is distinct from 'array' or jsonb_array_length(codes)<>item.quantity then raise exception 'mark required';end if;
  update commerce_private.verified_marks set sale_id=new.id where business_id=new.business_id and product_id=item.product_id
   and sale_id is null and verified_until>clock_timestamp() and identity_hash in(select jsonb_array_elements_text(codes));
  get diagnostics used=row_count;
  if used<>item.quantity then raise exception 'invalid or previously sold mark';end if;
 end loop;
 return new;
end $$;
revoke all on function commerce_private.retail_receipt() from public,anon,authenticated;
create trigger retail_receipt after insert on public.sales for each row execute function commerce_private.retail_receipt();
create function public.receipt_brand(p_sale uuid) returns boolean language sql stable security definer set search_path='' as $$
 select t.branded from commerce_private.receipt_terms t join public.sales s on s.id=t.sale_id
 where s.id=p_sale and commerce_private.in_store(s.business_id,s.store_id)
 and (s.operator_id=auth.uid() or commerce_private.can_access(s.business_id,'analytics'))
$$;
revoke all on function public.receipt_brand(uuid) from public,anon;
grant execute on function public.receipt_brand(uuid) to authenticated;

-- Reconciliation of verified merchant events only. Never credit subscription wallets.
create table commerce_private.shop_settlements (
 business_id uuid not null references public.businesses, sale_id uuid not null references public.sales,
 provider text not null check(provider in ('click','payme','uzum','uzqr')), event_id text not null check(length(event_id) between 1 and 128),
 kind text not null check(kind in ('capture','refund')), amount bigint not null check(amount>0),
 posted_at timestamptz not null default now(), primary key(provider,event_id)
);
create unique index single_capture on commerce_private.shop_settlements(sale_id) where kind='capture';
alter table commerce_private.shop_settlements enable row level security;
revoke all on commerce_private.shop_settlements from public,anon,authenticated;
create function public.shop_settlement(p_business uuid,p_sale uuid,p_provider text,p_event text,p_kind text,p_amount bigint)
returns boolean language plpgsql security definer set search_path='' as $$
declare s public.sales; prev commerce_private.shop_settlements; refunded bigint;
begin
 select * into s from public.sales where id=p_sale and business_id=p_business for update;
 if not found then raise exception 'unknown sale';end if;
 select * into prev from commerce_private.shop_settlements where provider=p_provider and event_id=p_event;
 if found then
  if (prev.business_id,prev.sale_id,prev.kind,prev.amount) is distinct from (p_business,p_sale,p_kind,p_amount) then raise exception 'event mismatch';end if;
  return false;
 end if;
 if p_kind='capture' then
  if not commerce_private.retail_allowed(p_business,'payments') or s.card<>p_amount or
   exists(select from public.sale_returns where sale_id=p_sale) then raise exception 'invalid capture';end if;
 else
  if not exists(select from commerce_private.shop_settlements where sale_id=p_sale and provider=p_provider and kind='capture')
   then raise exception 'capture required';end if;
  select coalesce(sum(amount),0) into refunded from commerce_private.shop_settlements where sale_id=p_sale and kind='refund';
  if refunded+p_amount>s.card or (not exists(select from public.sale_returns where sale_id=p_sale)
   and refunded+p_amount>(select coalesce(sum(total),0) from public.partial_returns where sale_id=p_sale))
   then raise exception 'refund exceeds return';end if;
 end if;
 insert into commerce_private.shop_settlements(business_id,sale_id,provider,event_id,kind,amount)
  values(p_business,p_sale,p_provider,p_event,p_kind,p_amount);
 return true;
end $$;
revoke all on function public.shop_settlement(uuid,uuid,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.shop_settlement(uuid,uuid,text,text,text,bigint) to service_role;

create table commerce_private.retail_diagnostics(
 business_id uuid not null references public.businesses,kind text not null check(kind in ('fiscal','mark','hardware','payment')),
 code text not null check(code in ('unavailable','timeout','rejected','mismatch','offline')),
 occurred_at timestamptz not null default now()
);
alter table commerce_private.retail_diagnostics enable row level security;
revoke all on commerce_private.retail_diagnostics from public,anon,authenticated;
grant insert on commerce_private.retail_diagnostics to service_role;
create function public.control_retail_settings(p_change jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not commerce_private.is_super_admin() then raise exception 'permission denied' using errcode='42501';end if;
 if p_change is not null then
  if jsonb_typeof(p_change->'enabled') is distinct from 'boolean' then raise exception 'invalid change';end if;
  update commerce_private.retail_access set enabled=(p_change->>'enabled')::boolean where plan=p_change->>'plan' and feature=p_change->>'feature';
  if not found then raise exception 'invalid feature';end if;
  insert into commerce_private.platform_audit(actor,action,detail) values(auth.uid(),'retail.settings',jsonb_build_object('feature',p_change->>'feature','plan',p_change->>'plan','enabled',p_change->'enabled'));
 end if;
 return jsonb_build_object('access',(select jsonb_agg(a order by plan,feature) from commerce_private.retail_access a),
 'errors',(select coalesce(jsonb_agg(d),'[]') from (select kind,code,count(*) n,max(occurred_at) latest from commerce_private.retail_diagnostics
 where occurred_at>=now()-interval '7 days' group by kind,code) d),
 'payments',(select coalesce(jsonb_agg(t),'[]') from (select provider,kind,count(*) n,sum(amount)::text amount from commerce_private.shop_settlements
 where posted_at>=now()-interval '7 days' group by provider,kind) t));
end $$;
revoke all on function public.control_retail_settings(jsonb) from public,anon;
grant execute on function public.control_retail_settings(jsonb) to authenticated;

create function public.retail_mark(p_business uuid,p_store uuid,p_gtin text,p_hash text)
returns uuid language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(commerce_private.in_store(p_business,p_store) and commerce_private.can_access(p_business,'sell'),false)
 then raise exception 'permission denied' using errcode='42501';end if;
 return (select v.product_id from commerce_private.verified_marks v join commerce_private.marked_skus s using(business_id,product_id)
   where v.business_id=p_business and s.gtin=p_gtin and v.identity_hash=p_hash and v.sale_id is null and v.verified_until>clock_timestamp());
end $$;
revoke all on function public.retail_mark(uuid,uuid,text,text) from public,anon;
grant execute on function public.retail_mark(uuid,uuid,text,text) to authenticated;

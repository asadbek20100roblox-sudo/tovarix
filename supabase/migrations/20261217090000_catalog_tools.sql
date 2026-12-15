-- One reversible test set per business. Only the server-generated IDs in
-- this private receipt may be removed, never products found by name or tag.
create table commerce_private.demo_sets (
  business_id uuid not null references public.businesses(id),
  request_id uuid not null,
  actor_id uuid not null,
  payload jsonb not null,
  snapshot jsonb not null,
  removed_at timestamptz,
  primary key (business_id,request_id)
);
create unique index one_live_demo on commerce_private.demo_sets(business_id) where removed_at is null;
alter table commerce_private.demo_sets enable row level security;
revoke all on commerce_private.demo_sets from public,anon,authenticated;

create function public.demo_catalog(p_business uuid,p_action text,p_request uuid,p_rows jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  entry commerce_private.demo_sets; receipt jsonb; n integer; affected integer; status jsonb;
begin
  if auth.uid() is null or not coalesce(commerce_private.can_access(p_business,'catalog')
    and commerce_private.can_access(p_business,'ai') and commerce_private.in_store(p_business,null),false)
    then raise exception 'permission denied' using errcode='42501'; end if;
  if p_action is null or p_action not in ('current','create','remove') then raise exception 'invalid action'; end if;
  perform pg_advisory_xact_lock(hashtextextended('products:'||p_business,0));
  if p_action='current' then
    select * into entry from commerce_private.demo_sets where business_id=p_business and removed_at is null;
    if not found then return null; end if;
  else
    if p_request is null then raise exception 'request required'; end if;
    select * into entry from commerce_private.demo_sets where business_id=p_business and request_id=p_request;
    if p_action='create' then
      if entry.request_id is not null then
        if entry.payload is distinct from p_rows then raise exception 'request mismatch'; end if;
      else
        status:=commerce_private.ai_remaining(p_business);
        if not coalesce((status->>'enabled')::boolean,false) or coalesce((status->>'remaining')::integer,0)<1
          then raise exception 'AI unavailable'; end if;
        if jsonb_typeof(p_rows) is distinct from 'array' or octet_length(p_rows::text)>40000 then raise exception 'invalid rows'; end if;
        n:=jsonb_array_length(p_rows);
        if n not between 1 and 100 or exists(
          select from jsonb_to_recordset(p_rows) r(name text,category text,price numeric)
          where name is null or name not like 'DEMO · %' or length(name)>100 or category is null
             or length(btrim(category)) not between 1 and 40 or price is null or price<>trunc(price) or price not between 1 and 10000000
        ) then raise exception 'invalid rows'; end if;
        if exists(select from commerce_private.demo_sets where business_id=p_business and removed_at is null)
          then raise exception 'active demo exists'; end if;
        with inserted as (
          insert into public.products as p(business_id,name,barcode,price,attributes)
          select p_business,item->>'name','DEMO-'||p_request::text||'-'||i,(item->>'price')::bigint,
            jsonb_build_object('category',item->>'category','demo_set',p_request)
          from jsonb_array_elements(p_rows) with ordinality a(item,i)
          returning p.*
        ) select jsonb_agg(to_jsonb(inserted)) into receipt from inserted;
        insert into commerce_private.demo_sets(business_id,request_id,actor_id,payload,snapshot)
          values(p_business,p_request,auth.uid(),p_rows,receipt) returning * into entry;
        insert into public.audit_log(business_id,actor_id,action,detail)
          values(p_business,auth.uid(),'demo.create',jsonb_build_object('set',p_request,'count',n));
      end if;
    else
      if entry.request_id is null then raise exception 'unknown batch'; end if;
      if entry.removed_at is null then
        if entry.actor_id<>auth.uid() and not exists(select from public.businesses where id=p_business and owner_id=auth.uid())
          then raise exception 'permission denied' using errcode='42501'; end if;
        -- Foreign keys also block cleanup after stock, purchase or price activity.
        delete from public.products p using jsonb_array_elements(entry.snapshot) s(item)
          where p.business_id=p_business and p.id=(item->>'id')::uuid and to_jsonb(p)=item
            and not exists(select from public.product_barcodes b where b.product_id=p.id and b.secondary)
            and not exists(select from public.sales a where a.business_id=p_business and a.receipt_items @> jsonb_build_array(jsonb_build_object('product_id',p.id)));
        get diagnostics affected=row_count;
        if affected<>jsonb_array_length(entry.snapshot) then raise exception 'batch changed'; end if;
        update commerce_private.demo_sets set removed_at=now() where business_id=p_business and request_id=p_request returning * into entry;
        insert into public.audit_log(business_id,actor_id,action,detail)
          values(p_business,auth.uid(),'demo.remove',jsonb_build_object('set',p_request,'count',affected));
      end if;
    end if;
  end if;
  return jsonb_build_object('id',entry.request_id,'count',jsonb_array_length(entry.snapshot),'removed',entry.removed_at is not null);
end $$;

create function public.customer_balance_index(p_business uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or not coalesce(commerce_private.debt_allowed(p_business)
    and commerce_private.can_access(p_business,'customer') and commerce_private.in_store(p_business,null),false)
    then raise exception 'permission denied' using errcode='42501'; end if;
  return (select coalesce(jsonb_object_agg(customer_id,balance::text),'{}') from (
    select d.customer_id,sum(case e.kind when 'opening' then e.amount when 'refund' then 0 else -e.amount end) balance
    from commerce_private.customer_debts d join public.contacts c on c.business_id=d.business_id and c.id=d.customer_id
    join commerce_private.debt_entries e on e.business_id=d.business_id and e.debt_id=d.id
    where d.business_id=p_business and d.cancelled_at is null and c.kind='customer' group by d.customer_id
  ) balances);
end $$;
revoke all on function public.demo_catalog(uuid,text,uuid,jsonb),public.customer_balance_index(uuid) from public,anon;
grant execute on function public.demo_catalog(uuid,text,uuid,jsonb),public.customer_balance_index(uuid) to authenticated;

create table commerce_private.catalog_import_requests(
  business_id uuid not null references public.businesses(id),
  actor_id uuid not null references auth.users(id),
  request_id uuid not null,
  payload jsonb not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key(business_id,actor_id,request_id)
);
alter table commerce_private.catalog_import_requests enable row level security;
revoke all on commerce_private.catalog_import_requests from public,anon,authenticated;

create function commerce_private.import_catalog(p_business uuid,p_request uuid,p_rows jsonb,p_mode text)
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
  for item in select btrim(r.name) as name,btrim(r.barcode) as barcode,r.price,r.cost
    from jsonb_to_recordset(p_rows) as r(name text,barcode text,price numeric,cost numeric) order by btrim(r.barcode)
  loop
    select p.id into found_id from public.products p where p.business_id=p_business and p.barcode=item.barcode for update;
    if found then
      if p_mode='reject' then raise exception 'barcode already in catalog' using errcode='23505';
      elsif p_mode='skip' then skipped:=skipped+1;
      else
        update public.products set name=item.name,price=item.price,cost=item.cost where id=found_id and business_id=p_business;
        updated:=updated+1;
      end if;
    else
      insert into public.products(business_id,name,barcode,price,cost) values(p_business,item.name,item.barcode,item.price,item.cost);
      inserted:=inserted+1;
    end if;
  end loop;
  outcome:=jsonb_build_object('inserted',inserted,'updated',updated,'skipped',skipped);
  insert into commerce_private.catalog_import_requests values(p_business,auth.uid(),p_request,intent,outcome,now());
  insert into public.audit_log(business_id,actor_id,action,detail) values(p_business,auth.uid(),'catalog.import',outcome);
  return outcome;
end
$$;
create function public.import_catalog(p_business uuid,p_request uuid,p_rows jsonb,p_mode text)
returns jsonb language sql security invoker set search_path='' as $$
  select commerce_private.import_catalog(p_business,p_request,p_rows,p_mode)
$$;
revoke all on function public.import_catalog(uuid,uuid,jsonb,text),commerce_private.import_catalog(uuid,uuid,jsonb,text)
  from public,anon;
grant execute on function public.import_catalog(uuid,uuid,jsonb,text),commerce_private.import_catalog(uuid,uuid,jsonb,text) to authenticated;

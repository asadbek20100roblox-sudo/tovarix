-- Batch allocation tracks physical stock only. The sale cost remains its current
-- product-cost snapshot, independent of expiry ordering.
create table commerce_private.stock_lots(
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  store_id uuid not null,
  product_id uuid not null,
  label text not null check(char_length(label) between 1 and 120),
  expires_on date not null,
  quantity numeric(15,3) not null check(quantity>=0),
  foreign key(business_id,store_id) references public.stores(business_id,id),
  foreign key(business_id,product_id) references public.products(business_id,id),
  unique(store_id,product_id,label,expires_on)
);
create index stock_lots_fefo on commerce_private.stock_lots(business_id,store_id,product_id,expires_on,id) where quantity>0;
create table commerce_private.lot_sale_allocations(
  sale_id uuid not null references public.sales(id),
  lot_id uuid not null references commerce_private.stock_lots(id),
  quantity numeric(15,3) not null check(quantity>0),
  returned numeric(15,3) not null default 0 check(returned>=0 and returned<=quantity),
  primary key(sale_id,lot_id)
);
create table commerce_private.lot_intakes(
  business_id uuid not null references public.businesses(id),
  actor_id uuid not null references auth.users(id),
  request_id uuid not null,
  payload jsonb not null,
  lot_id uuid not null references commerce_private.stock_lots(id),
  primary key(business_id,actor_id,request_id)
);
alter table commerce_private.stock_lots enable row level security;
alter table commerce_private.lot_sale_allocations enable row level security;
alter table commerce_private.lot_intakes enable row level security;
revoke all on commerce_private.stock_lots,commerce_private.lot_sale_allocations,commerce_private.lot_intakes from public,anon,authenticated;

create function commerce_private.receive_inventory_lot(p_business uuid,p_store uuid,p_product uuid,p_request uuid,p_label text,
  p_expires date,p_quantity numeric,p_units_per_package numeric)
returns uuid language plpgsql security definer set search_path='' as $$
declare total numeric; lot uuid; prior commerce_private.lot_intakes; v_label text:=btrim(p_label);
  intent jsonb:=jsonb_build_array(p_store,p_product,v_label,p_expires,p_quantity,p_units_per_package);
begin
  if not commerce_private.can_access(p_business,'inventory') or not commerce_private.in_store(p_business,p_store) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if p_request is null or p_product is null or v_label is null or char_length(v_label) not between 1 and 120
     or p_expires is null or not isfinite(p_expires)
     or p_quantity is null or p_quantity not between 0.001 and 1000000 or p_quantity<>round(p_quantity,3)
     or p_units_per_package is null or p_units_per_package not between 0.001 and 1000000 or p_units_per_package<>round(p_units_per_package,3)
    then raise exception 'invalid lot intake' using errcode='22023'; end if;
  total:=p_quantity*p_units_per_package;
  if total not between 0.001 and 1000000 or total<>round(total,3) then raise exception 'invalid unit conversion'; end if;
  perform pg_advisory_xact_lock(hashtextextended('lot-intake:'||p_business::text||auth.uid()::text||p_request::text,0));
  select * into prior from commerce_private.lot_intakes
    where business_id=p_business and actor_id=auth.uid() and request_id=p_request;
  if found then
    if prior.payload is distinct from intent then raise exception 'different payload for request'; end if;
    return prior.lot_id;
  end if;
  perform commerce_private.adjust_stock(p_business,p_store,p_product,total,'Batch intake: '||v_label);
  insert into commerce_private.stock_lots as l(business_id,store_id,product_id,label,expires_on,quantity)
    values(p_business,p_store,p_product,v_label,p_expires,total)
    on conflict(store_id,product_id,label,expires_on) do update set quantity=l.quantity+excluded.quantity returning id into lot;
  insert into commerce_private.lot_intakes values(p_business,auth.uid(),p_request,intent,lot);
  return lot;
end
$$;

create function commerce_private.consume_sale_lots()
returns trigger language plpgsql security definer set search_path='' as $$
declare line record; lot record; left_qty numeric; legacy numeric; used numeric; tracked numeric;
  today date:=(now() at time zone 'Asia/Tashkent')::date;
begin
  for line in select * from jsonb_to_recordset(new.items) as t(product_id uuid,quantity numeric) order by product_id loop
    select coalesce(sum(quantity),0) into tracked from commerce_private.stock_lots
      where business_id=new.business_id and store_id=new.store_id and product_id=line.product_id;
    if tracked=0 then continue; end if;
    select s.quantity+line.quantity-tracked into legacy from public.stock s
      where s.business_id=new.business_id and s.store_id=new.store_id and s.product_id=line.product_id;
    left_qty:=line.quantity;
    for lot in select id,quantity from commerce_private.stock_lots
      where business_id=new.business_id and store_id=new.store_id and product_id=line.product_id and quantity>0 and expires_on>=today
      order by expires_on,id for update
    loop
      used:=least(left_qty,lot.quantity);
      update commerce_private.stock_lots set quantity=quantity-used where id=lot.id;
      insert into commerce_private.lot_sale_allocations(sale_id,lot_id,quantity) values(new.id,lot.id,used);
      left_qty:=left_qty-used;
      exit when left_qty=0;
    end loop;
    if left_qty>coalesce(legacy,0) then raise exception 'insufficient unexpired stock'; end if;
  end loop;
  return new;
end
$$;
create trigger consume_sale_lots after insert on public.sales for each row execute function commerce_private.consume_sale_lots();

create function commerce_private.restore_sale_lots()
returns trigger language plpgsql security definer set search_path='' as $$
declare allocation record; left_qty numeric; restored numeric; product uuid; max_qty numeric;
begin
  if tg_table_name='partial_returns' then product:=new.product_id; max_qty:=new.quantity; end if;
  left_qty:=max_qty;
  for allocation in select a.lot_id,a.quantity-a.returned as remaining
    from commerce_private.lot_sale_allocations a join commerce_private.stock_lots l on l.id=a.lot_id
    where a.sale_id=new.sale_id and a.returned<a.quantity and (product is null or l.product_id=product)
    order by l.product_id,l.expires_on,l.id for update of a,l
  loop
    restored:=least(coalesce(left_qty,allocation.remaining),allocation.remaining);
    update commerce_private.stock_lots set quantity=quantity+restored where id=allocation.lot_id;
    update commerce_private.lot_sale_allocations set returned=returned+restored where sale_id=new.sale_id and lot_id=allocation.lot_id;
    left_qty:=left_qty-restored;
    exit when left_qty=0;
  end loop;
  return new;
end
$$;
create trigger restore_full_sale_lots after insert on public.sale_returns for each row execute function commerce_private.restore_sale_lots();
create trigger restore_partial_sale_lots after insert on public.partial_returns for each row execute function commerce_private.restore_sale_lots();

-- Legacy writers may still adjust untracked units. Depleting registered lots by
-- calling an old aggregate-only path raises at commit and rolls that write back.
create function commerce_private.check_lot_stock()
returns trigger language plpgsql security definer set search_path='' as $$
declare actual numeric; tracked numeric;
begin
  select coalesce(sum(quantity),0) into tracked from commerce_private.stock_lots
    where business_id=new.business_id and store_id=new.store_id and product_id=new.product_id;
  if tracked>0 then
    select quantity into actual from public.stock where business_id=new.business_id and store_id=new.store_id and product_id=new.product_id;
    if tracked>coalesce(actual,0) then raise exception 'batch-aware stock operation required'; end if;
  end if;
  return new;
end
$$;
create constraint trigger check_lot_stock after insert or update on public.stock deferrable initially deferred
  for each row execute function commerce_private.check_lot_stock();
revoke all on function commerce_private.consume_sale_lots(),commerce_private.restore_sale_lots(),commerce_private.check_lot_stock()
  from public,anon,authenticated;

create function commerce_private.inventory_lots(p_business uuid,p_store uuid,p_product uuid)
returns table(label text,expires_on date,quantity numeric)
language plpgsql stable security definer set search_path='' as $$
begin
  if not commerce_private.can_access(p_business,'inventory') or not commerce_private.in_store(p_business,p_store) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  return query select l.label,l.expires_on,l.quantity from commerce_private.stock_lots l
    where l.business_id=p_business and l.store_id=p_store and l.product_id=p_product and l.quantity>0
    order by l.expires_on,l.id limit 100;
end
$$;
create function public.inventory_lots(p_business uuid,p_store uuid,p_product uuid)
returns table(label text,expires_on date,quantity numeric)
language sql security invoker set search_path='' as $$
  select * from commerce_private.inventory_lots(p_business,p_store,p_product)
$$;
create function public.receive_inventory_lot(p_business uuid,p_store uuid,p_product uuid,p_request uuid,p_label text,
  p_expires date,p_quantity numeric,p_units_per_package numeric)
returns uuid language sql security invoker set search_path='' as $$
  select commerce_private.receive_inventory_lot(p_business,p_store,p_product,p_request,p_label,p_expires,p_quantity,p_units_per_package)
$$;
revoke all on function public.inventory_lots(uuid,uuid,uuid),commerce_private.inventory_lots(uuid,uuid,uuid),
  public.receive_inventory_lot(uuid,uuid,uuid,uuid,text,date,numeric,numeric),
  commerce_private.receive_inventory_lot(uuid,uuid,uuid,uuid,text,date,numeric,numeric) from public,anon;
grant execute on function public.inventory_lots(uuid,uuid,uuid),commerce_private.inventory_lots(uuid,uuid,uuid),
  public.receive_inventory_lot(uuid,uuid,uuid,uuid,text,date,numeric,numeric),
  commerce_private.receive_inventory_lot(uuid,uuid,uuid,uuid,text,date,numeric,numeric) to authenticated;

-- Keep the legacy transfer RPC working. Moves retain label and expiry and use
-- the existing ordered aggregate locks, including when moving expired goods.
alter function commerce_private.transfer_stock(uuid,uuid,uuid,uuid,numeric) rename to transfer_aggregate_stock;
revoke all on function commerce_private.transfer_aggregate_stock(uuid,uuid,uuid,uuid,numeric) from public,anon,authenticated;
create function commerce_private.transfer_stock(p_business uuid,p_from uuid,p_to uuid,p_product uuid,p_quantity numeric)
returns void language plpgsql security definer set search_path='' as $$
declare lot record; remaining numeric:=p_quantity; moved numeric;
begin
  if p_quantity is null or p_quantity not between 0.001 and 1000000 or p_quantity<>round(p_quantity,3)
    then raise exception 'invalid transfer' using errcode='22023'; end if;
  perform commerce_private.transfer_aggregate_stock(p_business,p_from,p_to,p_product,p_quantity);
  for lot in select l.id,l.label,l.expires_on,l.quantity from commerce_private.stock_lots l
    where l.business_id=p_business and l.store_id=p_from and l.product_id=p_product and l.quantity>0
    order by l.expires_on,l.id for update
  loop
    moved:=least(remaining,lot.quantity);
    update commerce_private.stock_lots set quantity=quantity-moved where id=lot.id;
    insert into commerce_private.stock_lots as target(business_id,store_id,product_id,label,expires_on,quantity)
      values(p_business,p_to,p_product,lot.label,lot.expires_on,moved)
      on conflict(store_id,product_id,label,expires_on) do update set quantity=target.quantity+excluded.quantity;
    remaining:=remaining-moved;
    exit when remaining=0;
  end loop;
end
$$;
create or replace function public.transfer_stock(p_business uuid,p_from uuid,p_to uuid,p_product uuid,p_quantity numeric)
returns void language sql security invoker set search_path='' as $$
  select commerce_private.transfer_stock(p_business,p_from,p_to,p_product,p_quantity)
$$;
revoke all on function commerce_private.transfer_stock(uuid,uuid,uuid,uuid,numeric) from public,anon;
grant execute on function commerce_private.transfer_stock(uuid,uuid,uuid,uuid,numeric) to authenticated;

create table commerce_private.stock_transfer_requests(
  business_id uuid not null references public.businesses(id),
  actor_id uuid not null references auth.users(id),
  request_id uuid not null,
  payload jsonb not null,
  primary key(business_id,actor_id,request_id)
);
alter table commerce_private.stock_transfer_requests enable row level security;
revoke all on commerce_private.stock_transfer_requests from public,anon,authenticated;
create function commerce_private.transfer_stock_once(p_business uuid,p_from uuid,p_to uuid,p_product uuid,p_quantity numeric,p_request uuid)
returns void language plpgsql security definer set search_path='' as $$
declare intent jsonb:=jsonb_build_array(p_from,p_to,p_product,p_quantity); prior jsonb;
begin
  if not commerce_private.can_access(p_business,'inventory') or not commerce_private.in_store(p_business,p_from)
     or not commerce_private.in_store(p_business,p_to) then raise exception 'permission denied' using errcode='42501'; end if;
  if p_request is null or p_quantity is null or p_quantity not between 0.001 and 1000000 or p_quantity<>round(p_quantity,3)
    then raise exception 'invalid transfer' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('stock-transfer:'||p_business::text||auth.uid()::text||p_request::text,0));
  select payload into prior from commerce_private.stock_transfer_requests
    where business_id=p_business and actor_id=auth.uid() and request_id=p_request;
  if found then
    if prior is distinct from intent then raise exception 'different payload for request' using errcode='22023'; end if;
    return;
  end if;
  perform commerce_private.transfer_stock(p_business,p_from,p_to,p_product,p_quantity);
  insert into commerce_private.stock_transfer_requests values(p_business,auth.uid(),p_request,intent);
end
$$;
create function public.transfer_stock_once(p_business uuid,p_from uuid,p_to uuid,p_product uuid,p_quantity numeric,p_request uuid)
returns void language sql security invoker set search_path='' as $$
  select commerce_private.transfer_stock_once(p_business,p_from,p_to,p_product,p_quantity,p_request)
$$;
revoke all on function public.transfer_stock_once(uuid,uuid,uuid,uuid,numeric,uuid),
  commerce_private.transfer_stock_once(uuid,uuid,uuid,uuid,numeric,uuid) from public,anon;
grant execute on function public.transfer_stock_once(uuid,uuid,uuid,uuid,numeric,uuid),
  commerce_private.transfer_stock_once(uuid,uuid,uuid,uuid,numeric,uuid) to authenticated;

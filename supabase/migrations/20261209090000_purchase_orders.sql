create table commerce_private.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  store_id uuid not null,
  supplier_id uuid not null references public.contacts(id),
  actor_id uuid not null references auth.users(id),
  request_id uuid not null,
  reference text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  unique (business_id,actor_id,request_id),
  foreign key (business_id,store_id) references public.stores(business_id,id)
);
create index purchase_orders_branch on commerce_private.purchase_orders(business_id,store_id,created_at desc);
create table commerce_private.purchase_order_lines (
  order_id uuid not null references commerce_private.purchase_orders(id),
  product_id uuid not null references public.products(id),
  ordered numeric(15,3) not null check(ordered>0),
  received numeric(15,3) not null default 0 check(received between 0 and ordered),
  total bigint not null check(total>0),
  primary key (order_id,product_id)
);
create table commerce_private.purchase_order_receipts (
  business_id uuid not null references public.businesses(id),
  request_id uuid not null,
  actor_id uuid not null references auth.users(id),
  order_id uuid not null references commerce_private.purchase_orders(id),
  debt_id uuid not null references commerce_private.customer_debts(id),
  payload jsonb not null,
  primary key (business_id,request_id)
);
alter table commerce_private.purchase_orders enable row level security;
alter table commerce_private.purchase_order_lines enable row level security;
alter table commerce_private.purchase_order_receipts enable row level security;
revoke all on commerce_private.purchase_orders,commerce_private.purchase_order_lines,commerce_private.purchase_order_receipts from public,anon,authenticated;

create function commerce_private.purchase_order_access(p_business uuid,p_store uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select commerce_private.can_access(p_business,'inventory') and commerce_private.can_access(p_business,'supplier')
    and commerce_private.can_access(p_business,'cost') and commerce_private.in_store(p_business,p_store)
    and commerce_private.has_feature(p_business,'purchases')
$$;
revoke all on function commerce_private.purchase_order_access(uuid,uuid) from public,anon,authenticated;

create function commerce_private.create_purchase_order(p_business uuid,p_store uuid,p_supplier uuid,p_request uuid,p_reference text,p_lines jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare new_order uuid; old_order commerce_private.purchase_orders; line_count bigint;
  clean_reference text:=btrim(p_reference); intent jsonb:=jsonb_build_array(p_store,p_supplier,btrim(p_reference),p_lines);
begin
  if not commerce_private.purchase_order_access(p_business,p_store) then raise exception 'permission denied' using errcode='42501'; end if;
  if p_request is null or clean_reference is null or char_length(clean_reference) not between 1 and 100
      or jsonb_typeof(p_lines) is distinct from 'array' then raise exception 'invalid purchase order' using errcode='22023'; end if;
  if jsonb_array_length(p_lines) not between 1 and 50 then raise exception 'invalid lines' using errcode='22023'; end if;
  if not exists(select 1 from public.contacts where id=p_supplier and business_id=p_business and kind='supplier') then
    raise exception 'supplier unavailable';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('po-create:'||p_business::text||auth.uid()::text||p_request::text,0));
  select * into old_order from commerce_private.purchase_orders where business_id=p_business and actor_id=auth.uid() and request_id=p_request;
  if found then
    if old_order.payload is distinct from intent then raise exception 'request mismatch'; end if;
    return old_order.id;
  end if;
  select count(distinct product_id) into line_count from jsonb_to_recordset(p_lines) as i(product_id uuid,quantity numeric,total numeric)
    where i.quantity between .001 and 1000000 and i.quantity=round(i.quantity,3)
      and i.total between 1 and 1000000000000 and i.total=trunc(i.total)
      and exists(select 1 from public.products where id=i.product_id and business_id=p_business);
  if line_count<>jsonb_array_length(p_lines) then raise exception 'invalid or duplicate order line' using errcode='22023'; end if;
  insert into commerce_private.purchase_orders(business_id,store_id,supplier_id,actor_id,request_id,reference,payload)
    values(p_business,p_store,p_supplier,auth.uid(),p_request,clean_reference,intent) returning id into new_order;
  insert into commerce_private.purchase_order_lines(order_id,product_id,ordered,total)
    select new_order,product_id,quantity,total from jsonb_to_recordset(p_lines) as i(product_id uuid,quantity numeric,total bigint);
  insert into public.audit_log(business_id,actor_id,action,detail)
    values(p_business,auth.uid(),'purchase.order',jsonb_build_object('order',new_order));
  return new_order;
end
$$;

create function commerce_private.receive_purchase_order(p_business uuid,p_store uuid,p_order uuid,p_product uuid,p_request uuid,
  p_quantity numeric,p_due date,p_paid boolean,p_method text,p_batch text,p_expiry date)
returns uuid language plpgsql security definer set search_path='' as $$
declare purchase_order commerce_private.purchase_orders; line commerce_private.purchase_order_lines;
  prior commerce_private.purchase_order_receipts; payment bigint; amount bigint; payable uuid;
  batch text:=nullif(btrim(p_batch),'');
  intent jsonb:=jsonb_build_array(p_store,p_order,p_product,p_quantity,p_due,p_paid,p_method,nullif(btrim(p_batch),''),p_expiry);
begin
  if not commerce_private.purchase_order_access(p_business,p_store) then raise exception 'permission denied' using errcode='42501'; end if;
  if p_request is null or p_quantity is null or p_quantity not between .001 and 1000000 or round(p_quantity,3)<>p_quantity
     or p_due is null or not isfinite(p_due) or p_paid is null or p_method is null or p_method not in ('cash','card','transfer')
     or (batch is null)<>(p_expiry is null) or char_length(batch)>120 or (p_expiry is not null and not isfinite(p_expiry))
     then raise exception 'invalid order receipt' using errcode='22023'; end if;
  -- Use the same request lock as purchase_settled for compatible replay semantics.
  perform pg_advisory_xact_lock(hashtextextended('beta:'||p_business::text||p_request::text,0));
  select * into prior from commerce_private.purchase_order_receipts where business_id=p_business and request_id=p_request;
  if found then
    if prior.actor_id<>auth.uid() or prior.payload is distinct from intent then raise exception 'request mismatch'; end if;
    return prior.debt_id;
  end if;
  if exists(select 1 from commerce_private.beta_operation_requests where business_id=p_business and request_id=p_request) then
    raise exception 'request mismatch';
  end if;
  select * into purchase_order from commerce_private.purchase_orders where id=p_order and business_id=p_business and store_id=p_store;
  if not found then raise exception 'order unavailable' using errcode='42501'; end if;
  select * into line from commerce_private.purchase_order_lines where order_id=p_order and product_id=p_product for update;
  if not found or p_quantity>line.ordered-line.received then raise exception 'quantity exceeds outstanding order'; end if;
  -- Allocate whole UZS cumulatively so all partial receipts sum to the quote.
  amount:=round(line.total*(line.received+p_quantity)/line.ordered)-round(line.total*line.received/line.ordered);
  if amount<1 then raise exception 'receive a larger quantity' using errcode='22023'; end if;
  payment:=case when p_paid then amount else 0 end;
  payable:=commerce_private.purchase_settled(p_business,p_store,p_request,purchase_order.supplier_id,
    'PO '||left(purchase_order.reference,78)||' / '||p_request::text,jsonb_build_array(jsonb_build_object('product_id',p_product,'quantity',p_quantity,'total',amount)),p_due,payment,p_method);
  if batch is not null then
    insert into commerce_private.stock_lots as lots(business_id,store_id,product_id,label,expires_on,quantity)
      values(p_business,p_store,p_product,batch,p_expiry,p_quantity)
      on conflict(store_id,product_id,label,expires_on) do update set quantity=lots.quantity+excluded.quantity;
  end if;
  update commerce_private.purchase_order_lines set received=received+p_quantity where order_id=p_order and product_id=p_product;
  insert into commerce_private.purchase_order_receipts values(p_business,p_request,auth.uid(),p_order,payable,intent);
  return payable;
end
$$;

create function commerce_private.purchase_orders_view(p_business uuid,p_store uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not commerce_private.purchase_order_access(p_business,p_store) then raise exception 'permission denied' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(o) order by o.created_at desc),'[]') from (
    select p.id,p.reference,p.created_at,c.name supplier,
      (select jsonb_agg(jsonb_build_object('product',l.product_id,'name',product.name,'ordered',l.ordered,'received',l.received,'total',l.total)
        order by product.name,l.product_id) from commerce_private.purchase_order_lines l join public.products product on product.id=l.product_id
        where l.order_id=p.id) items
    from commerce_private.purchase_orders p join public.contacts c on c.id=p.supplier_id
    where p.business_id=p_business and p.store_id=p_store order by p.created_at desc,p.id limit 100
  ) o);
end
$$;

create function public.create_purchase_order(p_business uuid,p_store uuid,p_supplier uuid,p_request uuid,p_reference text,p_lines jsonb)
returns uuid language sql security invoker set search_path='' as $$
  select commerce_private.create_purchase_order(p_business,p_store,p_supplier,p_request,p_reference,p_lines)
$$;
create function public.receive_purchase_order(p_business uuid,p_store uuid,p_order uuid,p_product uuid,p_request uuid,
  p_quantity numeric,p_due date,p_paid boolean,p_method text,p_batch text default null,p_expiry date default null)
returns uuid language sql security invoker set search_path='' as $$
  select commerce_private.receive_purchase_order(p_business,p_store,p_order,p_product,p_request,p_quantity,p_due,p_paid,p_method,p_batch,p_expiry)
$$;
create function public.purchase_orders_view(p_business uuid,p_store uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select commerce_private.purchase_orders_view(p_business,p_store)
$$;
revoke all on function public.create_purchase_order(uuid,uuid,uuid,uuid,text,jsonb),public.receive_purchase_order(uuid,uuid,uuid,uuid,uuid,numeric,date,boolean,text,text,date),
 public.purchase_orders_view(uuid,uuid),commerce_private.create_purchase_order(uuid,uuid,uuid,uuid,text,jsonb),
 commerce_private.receive_purchase_order(uuid,uuid,uuid,uuid,uuid,numeric,date,boolean,text,text,date),commerce_private.purchase_orders_view(uuid,uuid) from public,anon;
grant execute on function public.create_purchase_order(uuid,uuid,uuid,uuid,text,jsonb),public.receive_purchase_order(uuid,uuid,uuid,uuid,uuid,numeric,date,boolean,text,text,date),
 public.purchase_orders_view(uuid,uuid),commerce_private.create_purchase_order(uuid,uuid,uuid,uuid,text,jsonb),
 commerce_private.receive_purchase_order(uuid,uuid,uuid,uuid,uuid,numeric,date,boolean,text,text,date),commerce_private.purchase_orders_view(uuid,uuid) to authenticated;

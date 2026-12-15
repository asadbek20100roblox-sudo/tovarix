-- Run transactionally. A pre-existing UPC/EAN collision aborts the upgrade;
-- never pick a winner or rewrite existing product codes.
lock table public.products in share row exclusive mode;
create table public.product_barcodes (
  business_id uuid not null,
  product_id uuid not null references public.products(id) on delete cascade,
  secondary boolean not null,
  code text not null,
  lookup text generated always as (
    case when btrim(code) ~ '^0[0-9]{12}$' then substr(btrim(code),2) else btrim(code) end
  ) stored,
  primary key(business_id,lookup),
  unique(product_id,secondary)
);
alter table public.product_barcodes enable row level security;
revoke all on public.product_barcodes from public,anon,authenticated;
grant select on public.product_barcodes to authenticated;
create policy barcode_read on public.product_barcodes for select to authenticated
  using (commerce_private.can_access(business_id,'read'));

create function commerce_private.index_product_code() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and old.business_id<>new.business_id then raise exception 'immutable business'; end if;
  insert into public.product_barcodes(business_id,product_id,secondary,code)
    values(new.business_id,new.id,false,new.barcode)
    on conflict(product_id,secondary) do update set code=excluded.code;
  return new;
end $$;
revoke all on function commerce_private.index_product_code() from public,anon,authenticated;
create trigger index_product_code after insert or update of barcode,business_id on public.products
  for each row execute function commerce_private.index_product_code();
insert into public.product_barcodes(business_id,product_id,secondary,code)
  select business_id,id,false,barcode from public.products;

create function public.manage_barcodes(p_business uuid,p_products uuid[],p_remove text)
returns integer language plpgsql security definer set search_path='' as $$
declare item uuid; changed integer:=0; generated text; attempt integer;
begin
  if auth.uid() is null or not coalesce(commerce_private.can_access(p_business,'catalog'),false) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  if coalesce(cardinality(p_products),0) not between 1 and 100 or
    (p_remove is not null and cardinality(p_products)<>1) then raise exception 'invalid batch'; end if;
  for item in select distinct unnest(p_products) order by 1 loop
    perform 1 from public.products where business_id=p_business and id=item for update;
    if not found then raise exception 'product unavailable'; end if;
    if p_remove is not null then
      delete from public.product_barcodes where business_id=p_business and product_id=item and secondary and code=p_remove;
      if not found then continue; end if;
    else
      if exists(select from public.product_barcodes where product_id=item and secondary) then continue; end if;
      for attempt in 1..8 loop
        generated:='T'||lpad((('x'||substr(md5(gen_random_uuid()::text),1,12))::bit(48)::bigint % 10000000000)::text,10,'0');
        insert into public.product_barcodes(business_id,product_id,secondary,code)
          values(p_business,item,true,generated) on conflict do nothing;
        exit when found;
        if attempt=8 then raise exception 'barcode collision'; end if;
      end loop;
    end if;
    changed:=changed+1;
    insert into public.audit_log(business_id,actor_id,action,detail)
      values(p_business,auth.uid(),case when p_remove is null then 'barcode.add' else 'barcode.remove' end,jsonb_build_object('product',item));
  end loop;
  return changed;
end $$;
revoke all on function public.manage_barcodes(uuid,uuid[],text) from public,anon;
grant execute on function public.manage_barcodes(uuid,uuid[],text) to authenticated;

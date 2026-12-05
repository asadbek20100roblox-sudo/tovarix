create function commerce_private.export_debts(p_business uuid,p_kind text,p_search text,p_status text,p_sort text,p_from date,p_until date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb:='[]'; batch jsonb; offset_rows integer:=0;
begin
 loop
   batch:=commerce_private.debt_book(p_business,p_kind,p_search,p_status,p_sort,offset_rows,p_from,p_until)->'rows';
   select result||coalesce(jsonb_agg(value order by ord),'[]') into result
     from jsonb_array_elements(batch) with ordinality x(value,ord) where ord<=20;
   exit when jsonb_array_length(batch)<=20;
   offset_rows:=offset_rows+20;
   if offset_rows>100000 then raise exception 'export too large; narrow filters'; end if;
 end loop;
 return result;
end
$$;
create function public.export_debts(p_business uuid,p_kind text,p_search text,p_status text,p_sort text,p_from date,p_until date)
returns jsonb language sql security invoker set search_path=''
return commerce_private.export_debts(p_business,p_kind,p_search,p_status,p_sort,p_from,p_until);
revoke all on function public.export_debts(uuid,text,text,text,text,date,date),
 commerce_private.export_debts(uuid,text,text,text,text,date,date) from public,anon;
grant execute on function public.export_debts(uuid,text,text,text,text,date,date),
 commerce_private.export_debts(uuid,text,text,text,text,date,date) to authenticated;

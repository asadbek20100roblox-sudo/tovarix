-- Compare every user and financial table, including private ledgers and auth fixtures.
create function pg_temp.snapshot() returns jsonb language plpgsql as $$
declare r record; rows_count bigint; row_digest text; result jsonb := '{}'::jsonb;
begin
  for r in select n.nspname as schema_name,c.relname as table_name
    from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
    where n.nspname in ('public','commerce_private','auth') and c.relkind in ('r','p')
    order by n.nspname,c.relname
  loop
    execute format('select count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'''' order by md5(to_jsonb(t)::text)),'''')) from %I.%I t',
      r.schema_name,r.table_name) into rows_count,row_digest;
    result := result || jsonb_build_object(r.schema_name||'.'||r.table_name,
      jsonb_build_object('rows',rows_count,'digest',row_digest));
  end loop;
  return result;
end $$;
select pg_temp.snapshot();

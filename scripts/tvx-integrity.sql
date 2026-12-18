-- Run under the same read-only snapshot as pg_dump, and again after restore.
-- Order row hashes in C collation so host locale cannot affect comparisons.
set local timezone='UTC';
set local datestyle='ISO, YMD';
set local row_security=off;
select format(
  'select %L, count(*), md5(coalesce(string_agg(md5(to_jsonb(t)::text), '''' order by md5(to_jsonb(t)::text) collate "C"), '''')) from %I.%I t',
  n.nspname||'.'||c.relname,n.nspname,c.relname)
from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','commerce_private','auth') and c.relkind in ('r','p')
order by n.nspname collate "C",c.relname collate "C"
\gexec

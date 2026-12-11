-- Operator draft for Tvx zocckgjhgzaxzqoggjfe. This file is not a migration.
-- Execute only with explicit approval and after all managed grants have been delegated.
-- The script deliberately stops before CREATE ROLE if any grant is unavailable.
-- It leaves the role NOLOGIN and does not set a password.
begin;
do $backup_reader$
declare
  schemas constant text[] := array['public','commerce_private','auth','storage','supabase_migrations','extensions'];
  schema_name text;
  object_row record;
  blocked text[] := '{}';
begin
  if current_database() <> 'postgres' or current_user <> 'postgres' then
    raise exception 'Run only as the approved Tvx database operator';
  end if;
  if exists(select from pg_catalog.pg_roles where rolname = 'tvx_backup_reader') then
    raise exception 'Backup role already exists; review it separately';
  end if;
  if not exists(
    select from pg_catalog.pg_roles where rolname = current_user
      and (rolsuper or (rolcreaterole and rolbypassrls))
  ) then
    raise exception 'Operator cannot provision the backup role with BYPASSRLS';
  end if;
  if not pg_catalog.has_database_privilege(current_user, current_database(), 'CONNECT WITH GRANT OPTION') then
    blocked := array_append(blocked, 'database CONNECT');
  end if;
  foreach schema_name in array schemas loop
    if not exists(select from pg_catalog.pg_namespace where nspname=schema_name) then
      blocked := array_append(blocked, format('%I missing',schema_name));
    elsif not pg_catalog.has_schema_privilege(current_user, schema_name, 'USAGE WITH GRANT OPTION') then
      blocked := array_append(blocked, format('%I USAGE',schema_name));
    end if;
  end loop;
  for object_row in
    select n.nspname,c.relname,c.oid,c.relkind
    from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
    where n.nspname = any(schemas) and c.relkind in ('r','p','m','S')
    order by n.nspname,c.relname
  loop
    if not (case when object_row.relkind = 'S'
      then pg_catalog.has_sequence_privilege(current_user, object_row.oid, 'SELECT WITH GRANT OPTION')
      else pg_catalog.has_table_privilege(current_user, object_row.oid, 'SELECT WITH GRANT OPTION') end) then
      blocked := array_append(blocked,format('%I.%I SELECT',object_row.nspname,object_row.relname));
    end if;
  end loop;
  if cardinality(blocked) > 0 then
    raise exception 'Backup role cannot be provisioned with scoped grants'
      using detail = array_to_string(blocked, ', ');
  end if;

  create role tvx_backup_reader nologin noinherit nosuperuser nocreatedb nocreaterole noreplication bypassrls;
  alter role tvx_backup_reader in database postgres set default_transaction_read_only = on;
  grant connect on database postgres to tvx_backup_reader;
  foreach schema_name in array schemas loop
    execute format('grant usage on schema %I to tvx_backup_reader',schema_name);
  end loop;
  for object_row in
    select n.nspname,c.relname,c.relkind
    from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
    where n.nspname = any(schemas) and c.relkind in ('r','p','m','S')
    order by n.nspname,c.relname
  loop
    execute format('grant select on %s %I.%I to tvx_backup_reader',
      case when object_row.relkind='S' then 'sequence' else 'table' end,object_row.nspname,object_row.relname);
  end loop;
end
$backup_reader$;
commit;

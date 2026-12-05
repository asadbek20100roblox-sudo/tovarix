-- A usable restore must preserve RLS, policies, function properties and grants.
select jsonb_build_object(
  'schemas',(select jsonb_object_agg(n.nspname,coalesce(n.nspacl,pg_catalog.acldefault('n',n.nspowner))::text)
    from pg_catalog.pg_namespace n where n.nspname in ('public','commerce_private','auth')),
  'tables',(select jsonb_object_agg(n.nspname||'.'||c.relname,
      jsonb_build_object('rls',c.relrowsecurity,'force',c.relforcerowsecurity,
        'acl',coalesce(c.relacl,pg_catalog.acldefault('r',c.relowner))::text))
    from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
    where n.nspname in ('public','commerce_private','auth') and c.relkind in ('r','p')),
  'policies',(select coalesce(jsonb_object_agg(schemaname||'.'||tablename||'.'||policyname,
      jsonb_build_object('roles',roles,'cmd',cmd,'qual',qual,'check',with_check)),'{}'::jsonb)
    from pg_catalog.pg_policies where schemaname in ('public','commerce_private','auth')),
  'functions',(select jsonb_object_agg(n.nspname||'.'||p.proname||'('||pg_catalog.pg_get_function_identity_arguments(p.oid)||')',
      jsonb_build_object('definer',p.prosecdef,'config',p.proconfig,
        'acl',coalesce(p.proacl,pg_catalog.acldefault('f',p.proowner))::text))
    from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','commerce_private','auth'))
);

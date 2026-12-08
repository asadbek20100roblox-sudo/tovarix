# TOVARIX 0.7.0 security checks

- Tvx public schema has 19 application tables with RLS enabled. Anonymous callers do not have usage of the private business schema. Tenant access is based on Auth identity and membership. The service-role credential stays inside Edge.
- CONTROL requires a verified, unbanned administrator and a live session. Administrative operations require AAL2. The login Edge handler uses an allowlist, bounded request size, a generic denial and the existing server-side alias gate. Credentials and TOTP secrets are excluded from source and reports.
- Supabase Advisor reports 27 private tables with RLS and zero direct policies. That is expected for tables reached through restricted RPCs. It also lists provider-created `public.rls_auto_enable()` as executable by public roles. It is an event-trigger function, not an application RPC. Keep monitoring provider defaults. The warning for leaked password protection remains open.
- A scoped ExcelJS override upgrades unzipper to 0.12.5. The audit passes the high threshold. Five moderate findings remain in the archiver/glob chain.
- Public registration remains closed. Configure and verify hosted SMTP, exact Auth redirect URLs, password protection and a data residency decision before provisioning real merchants. Validate hosted restore and monitoring before production operation.

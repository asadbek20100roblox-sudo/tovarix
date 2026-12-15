# Data flow

1. HTTPS on Vercel serves Web, the PWA shell and the separate CONTROL bundle. Web and CONTROL call the selected Supabase project's Auth and PostgreSQL RPC APIs.
2. Retail requests carry a user session and tenant/store identifiers. RLS and transaction RPCs check scope before reading or writing. Offline sales use an account and tenant-specific queue and reconcile with their original operation IDs.
3. The account-privacy RPC receives only the action, authenticated account and requested preference values. The JSON export is generated in the browser from the RPC response, no aggregate store export is triggered.
4. CONTROL's optional trusted-device endpoint validates the active Auth token against Supabase. It returns a first-party sealed cookie through HTTPS. Legal and privacy administration uses existing AAL2 role checks.
5. Selected optional workflows can reach configured external providers through Edge Functions. Browser analytics and replay are not wired by this release. Site operator and provider agreements, processing locations, retention and international transfers require independent confirmation.
6. The Tvx backup workflow is separate from deployed apps. Real archives require encrypted access-controlled storage and an independently isolated restore.

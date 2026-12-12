# TOVARIX security

Report suspected exposure through the approved private operator channel. A public security contact is pending legal approval. Do not put financial records, customer data, secrets or recovery links in public issues.

## Boundaries

- Store roles and tenant checks live in PostgreSQL. Money, stock, returns and debt changes use existing atomic, idempotent RPCs.
- CONTROL requires a live, confirmed, unbanned SUPER_ADMIN session at AAL2. Keep device seal keys scoped to the exact environment. For production use the exact CONTROL HTTPS origin.
- Account privacy and legal administration use separate RPCs. Private tables have RLS and no client table grants. A privacy request requires the authenticated account and its own current session. CONTROL review writes and draft creation record audit events.
- Deletion review changes workflow status only. Draft revisions are append-only through the application; there is no publication RPC.
- Keep service-role keys, provider credentials, backup material and device sealing keys out of Vite, Android and version control.
- Preserve separate synthetic staging accounts and data. Approved production changes require backup restoration, migration rehearsal, release sign-off and a paired rollback target.

See [privacy architecture](docs/PRIVACY_ARCHITECTURE.md) and [incident response](docs/INCIDENT_RESPONSE.md).

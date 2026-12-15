# Security audit and release limits

Use only Tvx `zocckgjhgzaxzqoggjfe` for hosted TOVARIX verification. Staging preflight rejects other targets, requires matching approval and TLS, and operates read-only. Migration history for Tvx uses management-service stamps. Reconciliation uses exact filename identities plus order and rejects collisions. Neither production project was used for verification or changed.

New financial ledger, notification and configuration tables are private with RLS and no direct anonymous or authenticated read. Invoker RPC wrappers call pinned-search-path implementations, which validate identity, business, branch and operation-specific permission. Supplier orders and lot intake use scoped request keys. Credit, loyalty, stock, receipt and return mutations remain transactional. CONTROL operational counters require a live eligible AAL2 administrator. Telegram pairing uses a hashed expiring one-time token. Provider and dispatcher credentials are separate and server-only.

The 0.7 baseline's live CONTROL TOTP and cross-tenant sales are historical evidence. The new SQL catalog and financial assertions use disposable fixtures. A full device-assisted or hosted security review of 0.8 has not run. Dependency audit is judged at high/critical threshold and moderate findings must be reviewed before public rollout.

# TOVARIX v0.6.0 — backup and restore runbook

## Scope and safeguards

This is an operator procedure, **not** authorization to touch hosted Supabase. The local drill uses only synthetic data, a new PostgreSQL 17 container with `--network none`, two temporary databases, and a tmpfs data directory. Run `bash scripts/restore-drill.sh` without arguments. It refuses connection targets and removes its container on exit. It invokes `scripts/backup.sh`, checks `pg_restore --list`, rejects a truncated archive, restores into a separate empty database, compares row counts and content digests for every `public`, `commerce_private`, and fixture `auth` table, and compares financial totals plus RLS, policies, function properties and ACLs. The drill must be repeated after schema changes.

## Hosted backup preparation — approval required

1. Identify the **exact** isolated staging project and separately approve every remote action. Confirm the project ref and database target against the production ref `jkjexgcssglzweayztel`; stop if equal, missing, or ambiguous. Do not use production credentials for a staging drill.
2. Record a consistent snapshot point, deployment SHA, migration history, archive location, retention period, and restoration owner. Pause writes or use an approved platform backup/PITR mechanism when a transactionally consistent snapshot across managed services is required.
3. Obtain an encrypted, access controlled destination outside the repository, CI artifacts and client bundles. Supply database credentials through a secret manager or libpq service, never command history or logs. `TOVARIX_BACKUP_DB` may refer to that service. `scripts/backup.sh /secure/location/unique.dump` creates a custom-format database archive and verifies its table of contents; it refuses overwriting an existing output. Record a SHA-256 checksum and the archive size. Do not print the connection string.
4. A logical PostgreSQL dump is **not** a complete Supabase project backup: separately inventory Auth configuration, SMTP/redirect settings, Edge Function versions/secrets, Storage objects/policies, platform roles and Vercel environment settings. The script retains ACLs but uses `--no-owner` for portability; pre-provision the same roles and review function ownership/security-definer semantics before a managed restore. Check Supabase provider backup/PITR retention before promising an RPO.
5. Restore only to a new, isolated target with explicit approval. Never run `pg_restore --clean`, `db reset`, or `db push` against production or existing customer data. Validate migration history, RLS, function owners/EXECUTE grants, Auth login and account separation after a staging restore.

## Integrity and financial reconciliation

- A valid `pg_restore --list` proves only that the archive directory is readable. A successful restore plus table digests, financial checks, RLS/policy/EXECUTE grant comparison and security-definer owner review is required before marking a backup verified.
- Compare table counts/digests, tenant counts, sales totals split by cash/card/credit, returns and stock restoration, outstanding customer and supplier debts, repayments, cash expenses, purchase totals, cost snapshots and shift variance against an independently prepared pre-backup ledger. Investigate every mismatch before any application traffic reaches the target.
- Do not replay offline requests under a new UUID. Preserve unresolved IndexedDB requests for the original user/business/store and reconcile them against server request IDs before switching client traffic.
- For an approved hosted drill, record backup timestamp, last committed operation included, archive generation time, restore start and first successful verification. **RPO** is the age of the latest recoverable committed operation at incident time. **RTO** is elapsed time to a verified service, including Auth, data, Web/CONTROL and smoke tests. The tiny local fixture's times are not hosted-service RPO/RTO commitments.

## Local drill evidence

On 2026-12-05, `bash scripts/restore-drill.sh` passed on disposable PostgreSQL 17: 414,003-byte custom archive with ACLs; backup 372 ms; restore plus verification 839 ms. Two sales total 10,000 UZS with 3,000 cash and 2,000 card, 4,000 customer debt, 1,000 supplier debt, 1,000 purchase, 250 expense and 2.000 units of stock matched exactly. RLS, policies, function properties and effective grants matched. A truncated archive was rejected. This measures an RPO of zero **for the frozen synthetic fixture only**. No hosted backup or restore was attempted.

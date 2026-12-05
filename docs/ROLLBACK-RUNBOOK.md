# TOVARIX v0.6.0 — incident and rollback runbook

## Before a limited beta

Record the current Web and CONTROL deployment IDs, source SHA, Android build/version, migration history, verified backup/restore evidence, alert contacts and an approved release window. Keep the previous Web deployment available. No production rollback or deployment is authorized by this document.

## Detect and contain

- Check Web and CONTROL availability with public shell/health requests only; a successful HTTP response is not proof that Auth or financial RPCs work. Use an isolated synthetic account for protected smoke tests after staging approval.
- Monitor counts and rates, without tokens, names, phone numbers or transaction payloads: Auth failures, rejected/ambiguous RPC requests, queue conflicts, duplicate UUID mismatches, negative-stock attempts, shift variances, debt/return reconciliation mismatches, Edge 4xx/5xx, Service Worker update failures and backup age.
- On a financial discrepancy, stop new affected transactions through an approved feature gate or traffic control, preserve database and client outbox state, record request IDs and time range, and compare the immutable journal with sales, stock, debt and shift records. Never delete or rewrite posted ledger entries to make totals agree. Use audited corrective operations after root cause analysis.
- On suspected credential exposure, revoke the affected server secret/session through the authorized platform procedure, audit access, and rotate deployment credentials. Never paste tokens into incident tickets or third party monitoring.

## Application rollback

1. Have the release owner approve the rollback target and confirm its compatibility with the **current** additive SQL schema and persisted offline queue format.
2. Restore the previously verified Web/CONTROL deployment IDs or protected aliases through the hosting provider; do not alter hosted Supabase as a shortcut. Keep the incident deployment and logs for diagnosis.
3. Verify HTTPS shell, Auth, tenant denial, one synthetic checkout/retry, debt repayment/return, shift close and financial report on approved staging before resuming traffic. Reconcile in-flight UUIDs and pending offline operations using the server journal. Do not clear customer IndexedDB queues indiscriminately.
4. If the older client is incompatible with the migrated schema, keep writes paused and prepare a forward fix; **do not reverse financial migrations** or restore an old database over new posted transactions.
5. Log the deployment IDs, timestamps, user impact, reconciliation results and owner authorization. Resume gradually and watch error and variance rates.

## Database recovery

Only a separately approved disaster recovery operation may restore a database. Follow [BACKUP-RESTORE-RUNBOOK.md](BACKUP-RESTORE-RUNBOOK.md), begin with an isolated target, validate Auth/RLS/RPC grants and full financial reconciliation, calculate data loss against the immutable journal and only then plan controlled traffic cutover. Production reset, automatic migration repair, destructive restore and PR merge are outside this stage.

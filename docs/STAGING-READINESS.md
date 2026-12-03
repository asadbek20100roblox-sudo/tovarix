# TOVARIX v0.6.0 — staging readiness (inspection stage)

> Historical Stage 1 report (48 migrations). Stage 4 has 50 migrations and a stricter read-only preflight. Use [STAGING-INTEGRATION-REPORT.md](STAGING-INTEGRATION-REPORT.md) for the current procedure; the command below is superseded.

Scope: branch `codex/tovarix-commerce`, PR #1. This stage **prepares** an isolated staging upgrade. It does not migrate or change any hosted database, Auth setting, client account or deployment. The hosted staging project and its actual migration history have not been supplied or inspected.

## Changes in this stage

- Added `scripts/check-staging.mjs`, a read-only PostgreSQL preflight. It refuses the known production project ref `jkjexgcssglzweayztel`, requires the selected staging ref in the connection host or username, uses `BEGIN TRANSACTION READ ONLY`, and never prints credentials. It reports pending migrations, unknown versions, gaps, tables without RLS/policies, `SECURITY DEFINER` routines without pinned `search_path`, anonymous execution on sensitive RPCs and readable private tables. A nonzero exit means stop and investigate. This is catalog inspection, **not** a replacement for behavioral RLS tests or Supabase Security Advisors.
- Added `tests/staging-readiness.test.mjs`: validates target and migration-gap guards, boots all repository migrations in isolated PGlite, checks the final security catalog, and compares literal TypeScript RPC argument names against public SQL signatures. Spread/dynamic arguments are also exercised by existing retail integration tests; this static check alone cannot prove their shape.
- Updated transitive npm overrides and lockfile: `cross-spawn` to 7.1.2 and `tar` to 8.1.0. A fresh GitHub Web job exposed a critical/high npm advisory in the earlier lockfile; the updated local `npm audit --audit-level=high` reports **0 vulnerabilities**. This is a build-tool dependency change; Android sync/build must be checked because Capacitor CLI consumes `tar`.
- No SQL migration, subscription, authentication, frontend or financial algorithm was changed. The current isolated catalog inspection found no confirmed SQL/TypeScript argument mismatch or RLS/definer/grant defect requiring a code migration. Legacy `record_debt_payment` remains callable for compatibility; new UI uses branch-explicit `repay_debt_at_store`. Existing integrations using the legacy endpoint need separate drawer-attribution review before staging acceptance.

## Migration dependency order

The repository has **48** timestamped SQL files with unique versions. Local full-order migration bootstrap passed. The previous report's “39 applied” refers to an older observation, **not a fresh measurement of the intended staging database**. If and only if the selected staging history is exactly the first 39 files, the missing ordered sequence is:

| Order | Migration | Dependency introduced |
| --- | --- | --- |
| 40 | `20261127170000_debt_book.sql` | Customer/supplier ledger and debt RPCs |
| 41 | `20261127170100_credit_checkout.sql` | Credit checkout and debt-linked sales |
| 42 | `20261128090000_credit_reversal.sql` | Return/reversal ledger and shift cash helper |
| 43 | `20261129090000_credit_return_requests.sql` | Durable credit-return idempotency on 42 |
| 44 | `20261129090100_purchase_payables.sql` | Purchase-linked supplier debts on 40 |
| 45 | `20261129090200_debt_export.sql` | Paged debt export on 44's debt-book override |
| 46 | `20261129090300_mixed_checkout.sql` | Mixed tender and shift reconciliation on 42–44 |
| 47 | `20261129090400_beta_onboarding.sql` | Verified/idempotent onboarding on existing business/Auth functions |
| 48 | `20261129090500_beta_cash_accounting.sql` | Settled purchases, expenses, branch repayments on 44/46 |

Do **not** reapply migration 42 from the original Claude patch; it is already in source. The actual preflight output determines what is pending. Unexpected applied versions or a gap in the applied prefix block deployment until reconciled. Do not mark a mismatched history as applied merely to make the CLI green.

## Safe staging procedure — requires an approved isolated project

1. Owner selects an **isolated** staging Supabase project and supplies its project ref and a secure connection mechanism to the deployment operator. Do not put the DB URL/password in chat, source, shell history, CI logs or artifacts. Confirm the connection points to that project; never use the production ref above.
2. Take and test a staging backup/restore path. Freeze the staging schema for the migration window and record the prior client deployment ID. Obtain the staging project's actual `supabase_migrations.schema_migrations` history before any write.
3. Run the read-only preflight with a URL injected from a secrets manager:

   ```sh
   TOVARIX_STAGING_DATABASE_URL="$STAGING_URL_FROM_SECRET_STORE" \
     node scripts/check-staging.mjs --project-ref YOUR_20_CHARACTER_STAGING_REF
   ```

   This command does not apply migrations. Review every `pendingFiles` entry and all security findings. Stop on any unexpected version, gap, RLS/policy defect, anonymous sensitive RPC or exposed private table. If the project uses a nonstandard proxy identity, adapt the connection check in a reviewed change; do not bypass it ad hoc.
4. On an approved staging change window only, apply **exactly the pending timestamped files in ascending order** with the team's migration tool. Never reset, reseed, truncate or use a production link. Re-run the preflight; `pendingFiles` must be empty. Verify the tool's recorded checksums/history against the local files and check Supabase Security Advisors.
5. Configure staging public URL/publishable key and Auth Site/Redirect URLs. Keep global AI, automatic payments and public registration off until their separate test authorizations. Use synthetic users/data. Verify external SMTP delivery separately; local Mailpit evidence does not cover it.
6. Execute two-owner and revoked-staff isolation checks, idempotent onboarding, trial/FREE entitlements, purchases, mixed/credit sales, supplier/customer repayments, full/partial returns, cash expenses and shift-close reconciliation. Compare actual stock, ledger and report values; test retry after lost response and concurrent requests. Verify Android/PWA with the **staging-configured** build. Existing debug APK was built without hosted Supabase public configuration and is unsuitable for that acceptance test.
7. Record results and obtain a separate release decision. Do not open production registration, apply production migrations, switch the public deployment or merge PR #1 as part of this stage.

## Security and compatibility observations

- Isolated final-schema inspection: public/private tables all have RLS; public tables have policies; all `SECURITY DEFINER` functions in those schemas pin `search_path`; sensitive public RPCs are not executable by `anon`; private tables are not readable by `anon` or `authenticated`. `registration_open` is intentionally anonymous and read-only. These are **local catalog facts**, not hosted Security Advisor results.
- Direct literal React RPC keys match the locally migrated public function signatures. Dynamic/spread payloads are checked by existing financial and browser tests. Types are not generated from a hosted schema, so staging smoke tests remain mandatory.
- The preflight cannot prove policy logic or tenant isolation from metadata. Existing local multi-tenant tests are useful regression evidence; staging must repeat them with actual Auth/JWT and the intended schema.
- Migration 48 is additive but changes `record_debt_payment`, `shift_debt_cash` and `record_expense` behavior. Existing clients and reports should be acceptance tested against the staging copy. There is no automatic backfill of historical expense payment methods or drawer attribution.
- No destructive rollback of posted financial data is safe. If staging acceptance fails, stop traffic, preserve the database and investigate; restore the application build and use audited corrective migrations rather than deleting ledger rows.

## Verification and blockers

Results from this inspection stage:

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint` | PASS |
| `npm test` | PASS — 29 tests (27 existing, 2 new) |
| `npm audit --audit-level=high` | PASS after transitive dependency update — 0 vulnerabilities. First CI run for the preflight commit failed at audit before tests/build; it is not counted as a green CI run. |
| `npm run test:postgres` against disposable PostgreSQL 17 | PASS — concurrency and duplicate requests. First attempt was a test-harness setup error (`auth` schema initialized twice); removed the disposable DB and repeated on an empty DB successfully. |
| `bash scripts/test-beta-flows.sh` | PASS — isolated PostgreSQL/Auth with local email verification and recovery, plus retail browser E2E; cleans up the named containers and volumes. |
| Web/PWA and standalone HTML build | PASS as part of beta-flow script |
| `npm run build:control` | PASS; existing 501 kB minified JS chunk warning remains. |
| `npm run android:sync` | PASS after the `tar` override. A new debug APK build remains a GitHub Actions check; no physical device test was run. |
| Read-only preflight against a real staging project | **NOT RUN** — no approved staging project/ref/connection provided. Production ref rejection was locally verified. |
| Hosted Supabase Security Advisors, SMTP delivery, physical Android | **NOT RUN** — require the selected staging infrastructure/hardware. |

No hosted preflight, staging migration, hosted Auth change or production check has been run in this stage.

**Blocked:** the intended isolated staging project ref/connection and explicit staging migration window have not been provided. Production project `jkjexgcssglzweayztel` is deliberately rejected by the preflight. Legal/data-region review and real SMTP delivery remain external beta launch gates.

# TOVARIX v0.6.0 — Stage 6 release candidate report

Date: 2026-12-05. Product: TOVARIX by PIXELFORGE UZ. Branch: `codex/tovarix-commerce`. [PR #1](https://github.com/asadbek20100roblox-sudo/tovarix/pull/1) remains Draft. Implementation commit: [`4efe74946da693070307e5c8d4431d8dc655098a`](https://github.com/asadbek20100roblox-sudo/tovarix/commit/4efe74946da693070307e5c8d4431d8dc655098a). Package version remains `0.6.0`. No hosted deployment, Supabase migration, real account change, public signup, global AI or payment activation was performed.

## Confirmed issue and change

The existing `scripts/backup.sh` deliberately excluded object privileges. Such an archive could restore rows but not reproduce private table and RPC permissions. It now retains ACLs. `scripts/restore-drill.sh` tests this on a network-isolated disposable PostgreSQL 17 database: it builds all 50 migrations, seeds synthetic cash/card and credit sales, customer repayment, supplier payable and expense, takes a custom-format dump, rejects a truncated archive, restores to a second empty database, and compares all table row digests, financial totals, RLS flags, policies, function `SECURITY DEFINER`/`search_path` properties and effective ACLs. CI has a separate `restore-drill` job. Target roles and function ownership still require review before any hosted restore.

The dependency lockfile updates vulnerable development `minimatch` 11.0.9 to 11.0.10. Five moderate `glob` findings remain in the old ExcelJS/archiver dependency chain. `npm audit --audit-level=high` exits successfully but is **not** a zero-vulnerability result. A forced downgrade of ExcelJS would risk breaking XLSX export; do not use `npm audit fix --force` without an export replacement and regression tests.

Changed files: `.github/workflows/build.yml`, `package-lock.json`, `scripts/backup.sh`, `scripts/restore-drill.sh`, `tests/restore-seed.sql`, `tests/restore-snapshot.sql`, `tests/restore-finance.sql`, `tests/restore-security.sql`, `docs/BACKUP-RESTORE-RUNBOOK.md`, `docs/ROLLBACK-RUNBOOK.md`, `docs/RELEASE-CHECKLIST.md`, and this report. No financial RPC, tariff, Auth policy or client application code changed.

## Verification

| Check | Status | Evidence / limit |
| --- | --- | --- |
| TypeScript, ESLint | PASS | `npm run typecheck`, `npm run lint` after clean `npm ci` |
| Unit, SQL, RLS/RBAC and financial tests | PASS | `npm test`: 34/34 after clean `npm ci` |
| PostgreSQL concurrency | PASS | `npm run test:postgres` on disposable PostgreSQL 17: 1/1, including duplicate UUID, competing stock, return, payable, expense and shift close races |
| Backup and restore | PASS | `bash scripts/restore-drill.sh`: 414,003-byte archive, 372 ms backup, 839 ms restore plus verification in the final local run; full data/security comparison and truncated-file rejection |
| Restore target guard | PASS | Extra argument rejected before Docker/database access (`exit 2`) |
| Web/PWA and standalone HTML build | PASS | `npm run build`, including the Web build executed by `npm run android:sync`; existing large chunk warnings |
| CONTROL build | PASS | `npm run build:control` |
| Capacitor sync | PASS | `npm run android:sync`; local APK assembly was NOT RUN (no Android SDK here) |
| Standalone HTML offline | PASS | `npm run test:single`: Firefox `file://` test, 1/1, before browser cache cleanup |
| Deno Edge check | PASS | `npx deno check` on `control-login`, `tovarix-ai`, `payment-webhook` |
| Dependency audit | PASS with finding | High threshold: zero high/critical, **five moderate** transitive `glob` advisories remain |
| Built asset secret-marker scan | PASS (limited) | No `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `POSTGRES_PASSWORD` markers in generated Web/CONTROL/HTML/Android web assets; this is not a complete credential audit |
| Local Auth/retail browser E2E in this stage | BLOCKED | `scripts/test-beta-flows.sh` built successfully, then Docker failed creating its PostgreSQL container with “no space left on device”; no Auth/browser scenario ran locally. The same implementation SHA's CI beta-flows job passed. |
| GitHub Actions implementation SHA | PASS | [Run 47530057537](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47530057537): Web, Android debug APK, restore-drill and beta-flows all passed. This is CI evidence, not hosted staging or hardware acceptance. |
| Hosted staging, SMTP, real CONTROL MFA, hosted Edge and Security Advisors | NOT RUN | No approved isolated staging project or credentials; local unit tests do not establish hosted behavior |
| Physical Android, scanner, 58/80 mm printer, PWA update between releases | NOT RUN | No physical equipment or staged release pair |

The local restore fixture's frozen-point RPO was zero for already committed rows, and its restore verification elapsed 839 ms. These are **not** hosted RPO/RTO or production backup evidence. Browser package caches were removed after Docker exhausted the small workspace disk; source and built artifacts were retained.

CI artifacts for the implementation SHA: [Web](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47530057537/artifacts/15937295120), [Android debug APK](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47530057537/artifacts/15937230171), [CONTROL](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47530057537/artifacts/15937145506), and [standalone HTML](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47530057537/artifacts/15936289074). No production deployment was made.

## Architecture/security review and remaining limits

- Existing SQL tests cover tenant isolation, private table denial, RLS/RBAC, AAL2 admin RPC denial and sale idempotency. The restore drill checks metadata parity. Real hosted JWT/MFA, password, SMTP, Supabase Security Advisors and cross-tenant API behavior remain gated by approved staging.
- Offline sale requests retain UUIDs and scope by user/business/store in IndexedDB. Disposable account caches clear on sign-out. Shared-device storage is not encrypted; do not put production secrets on the client, and test account switching and device loss on staged hardware.
- Static Service Worker shell cache excludes Auth/REST/Edge API responses and authorized requests. PWA install/update across two hosted versions is still unverified.
- The Web build continues to emit warnings for the ~613 kB main JS, ~941 kB spreadsheet chunk and ~455 kB hardware chunk. Scanner/spreadsheet loading is deferred, but no low-end-device profile was made; no speculative performance refactor was applied.
- The archive contains PostgreSQL data/schema/ACLs, not a complete Supabase project. Auth configuration, storage objects, SMTP, Edge secrets, function owners and external deployments need separate recovery evidence. Never restore a logical dump over an active business database.
- POS transfer tender remains unavailable; reports are sale-cohort accounting, not a cash-flow statement. Existing financial rules were preserved, as required by [FINANCIAL-INTEGRITY-READINESS.md](FINANCIAL-INTEGRITY-READINESS.md).

## Readiness decision

| Level | Status | Reason |
| --- | --- | --- |
| Local developer testing | PASS | Unit/SQL, concurrency, builds and isolated restore passed. |
| Hosted staging acceptance | BLOCKED | Owner must select and approve an isolated project and migration/restore plan. |
| Limited public beta | BLOCKED | Hosted Auth/SMTP, CONTROL, financial reconciliation, backup restore and physical-device gates are outstanding. |
| Unrestricted production | BLOCKED | No hosted acceptance, legal/data-region sign-off, measured recovery objective or release authorization. |

Before a real launch, the owner must approve an isolated staging ref, review read-only migration history and backup procedure, authorize a synthetic-data migration/test window, arrange SMTP and device testing, review the remaining dependency finding and data-region/legal constraints, then approve the deployment and limited cohort separately. Follow [RELEASE-CHECKLIST.md](RELEASE-CHECKLIST.md), [BACKUP-RESTORE-RUNBOOK.md](BACKUP-RESTORE-RUNBOOK.md), and [ROLLBACK-RUNBOOK.md](ROLLBACK-RUNBOOK.md). Do not merge PR #1 or deploy production as part of this report.

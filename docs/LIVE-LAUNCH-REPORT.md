# TOVARIX v0.6.0 live launch

7 December 2026. PIXELFORGE UZ. **Mode: DEMO with browser-local persistence.**

- [Public Web demo](https://tovarix-retail-demo.vercel.app/) opens the existing demo workspace by default. [Standalone HTML download](https://tovarix-retail-demo.vercel.app/downloads/TOVARIX.html).
- Deployed source: [328826109400b31edb2961df6aa3da76166e277e](https://github.com/asadbek20100roblox-sudo/tovarix/commit/328826109400b31edb2961df6aa3da76166e277e), which includes RC implementation `4efe74946da693070307e5c8d4431d8dc655098a`. [Draft PR #1](https://github.com/asadbek20100roblox-sudo/tovarix/pull/1).
- Vercel project `tovarix-retail-demo`, deployment `dpl_AQ5hVV1r9Mrdafys8nN2HEWsPgAs`. The build downloaded the exact public GitHub commit, ran `npm ci` and `npm run build`, and published `dist`. The build verified the public Supabase config was empty and cleared the two Vite Supabase variables. Vercel declined Git integration because the connected account lacks a GitHub Login Connection. Subsequent builds require an explicit deployment, so branch pushes cannot silently replace this demo.
- The older Web and CONTROL URLs both returned HTTP 404. CONTROL was built locally. Public access remains blocked pending an isolated Supabase project and hosted verification of Auth, role, TOTP/AAL2 and administrative RPCs.

## Release evidence

| Check | Status | Evidence |
| --- | --- | --- |
| Public HTTPS, mobile viewport, JS and CSS | PASS | Headless Chromium with Pixel 7 profile. Final document and initial JS/CSS returned HTTP 200. No page exceptions or horizontal overflow at 320, 390, and 768 px in the tested view. |
| Demo sale and reload | PASS | Sold one unit of synthetic milk for 14,500 UZS. Stock went from 42 to 41. The sale and updated stock were read from browser storage after reload. No request went to Supabase. |
| TypeScript, ESLint, unit and SQL/RLS suite | PASS | 34/34 tests passed in this launch session. |
| Web, standalone and CONTROL builds | PASS | Local builds completed. Vercel built and served the Web demo. |
| Disposable PostgreSQL 17 concurrency | PASS | 1/1 after starting a fresh loopback-only PostgreSQL container. An earlier invocation stopped before database use because no disposable URL was supplied. |
| Disposable restore | PASS | All 50 migrations applied. Table digests, financial totals and security metadata matched after restore. Backup 351 ms and restore plus verification 1,170 ms for this synthetic fixture. |
| Local Auth and retail E2E | PASS | 1/1 Auth and 1/1 mobile checkout with a disposable Supabase-compatible stack and Mailpit. Verified confirmation, recovery, workspace isolation and offline checkout replay. Earlier local attempts stopped at browser discovery and port binding. |
| Android debug APK | PASS in CI | [Run 47530274827](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47530274827) passed on the deployed source SHA. |
| Deno Edge type checks | PASS | `control-login`, `tovarix-ai`, and `payment-webhook` type checked locally. |
| Dependency audit | PASS at high threshold | Zero high or critical findings. Five moderate transitive findings remain in the ExcelJS/archive dependency chain. |
| Supabase demo Auth, financial persistence and tenant isolation over HTTP | BLOCKED | The connector requires confirmation of the organization for creating a separate $0 project. No available project is identified as an isolated TOVARIX demo. |
| Hosted credit sale, repayment, return, supplier debts and shift reconciliation | NOT RUN | These are server workflows. The published browser-local demo covers catalog, product creation, stock, cash/card demo sales and reports. |
| Hosted CONTROL MFA, hosted SMTP, hosted backup/restore, hardware | NOT RUN | Separate staging and physical acceptance remain outstanding. |

The local Auth harness in `tests/integration/auth.mjs` now accepts the same optional `TOVARIX_CHROMIUM` executable path as the retail browser test. Existing CI uses Playwright’s bundled browser by default. The local PostgREST bridge in `tests/local-beta/compose.yml` and `tests/local-beta/gateway.mjs` accepts `TOVARIX_TEST_REST_PORT` for environments where port 53000 is unavailable. It remains bound to loopback.

## Production migration delta and rollout

The 7 December read-only Supabase listing returned 39 applied entries. All 39 filenames matched the local history after removing the hosted `tovarix_` name prefix. The ordered delta is 11 of the 50 repository files. File names and order establish history alignment only. Compare catalog definitions and independent deployment records for SQL-content parity.

| Pending file | Review on an isolated restore |
| --- | --- |
| `20261127170000_debt_book.sql` | Check debt links, due dates, ledger history and FREE access for eligible businesses. |
| `20261127170100_credit_checkout.sql` | Reconcile credit-sale links, public projections and cashier visibility. |
| `20261128090000_credit_reversal.sql` | Reconcile debt reversals, actual refunds, restored stock and repayment shifts. |
| `20261129090000_credit_return_requests.sql` | Verify exact replay behavior and that duplicate refund requests cannot create extra movements. |
| `20261129090100_purchase_payables.sql` | Verify atomic purchase receipt, payable references and partial tender allocation. |
| `20261129090200_debt_export.sql` | Verify filtered exports and customer/supplier tenant scoping. |
| `20261129090300_mixed_checkout.sql` | Check tender sums and changed-payload rejection across retries. |
| `20261129090400_beta_onboarding.sql` | Rehearse tenant bootstrap and trial creation, with public signup kept closed. |
| `20261129090500_beta_cash_accounting.sql` | Reconcile historical drawer attribution without guessing missing shift references. |
| `20261203090000_control_security.sql` | Verify AAL2, account and session eligibility in hosted CONTROL. |
| `20261203100000_financial_integrity.sql` | Reconcile branch-specific repayment, refund, expense and shift-close behavior. |

First configure a separate Supabase deployment with synthetic records and run the [staging test matrix](STAGING-INTEGRATION-REPORT.md). For a production proposal, record read-only baseline totals by tenant and currency, including drawer, stock, debts and payables. Take an ACL-preserving backup and verify an isolated restore against those baselines using [the recovery procedure](BACKUP-RESTORE-RUNBOOK.md). Any restore containing real data needs an authorized private environment, separate from public DEMO. Measure recovery time and data recovery point in that environment. Rehearse the exact migration sequence and reconcile the same totals after it. Verify hosted SMTP, Auth and CONTROL, financial workflows, monitoring, and the data residency/legal decision before real-customer access. Keep a last known compatible Web build available and use the [rollback runbook](ROLLBACK-RUNBOOK.md) if a gate fails. Production changes require separate owner authorization.

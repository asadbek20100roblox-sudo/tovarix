# TOVARIX v0.6.0 — Stage 4 staging and integration readiness

Date: 2026-12-03. Branch: `codex/tovarix-commerce`; PR #1 remains Draft. **Mode A:** no owner-approved isolated staging project ref or connection was supplied. No hosted database, Auth, Edge Function, Vercel deployment or client account was accessed or changed. Production ref `jkjexgcssglzweayztel` is forbidden by the preflight.

## Status and migration history

| Item | Status | Evidence |
| --- | --- | --- |
| Local migration files | PASS | 50 uniquely versioned SQL files; all apply in filename order to isolated PGlite and disposable PostgreSQL 17 fixtures. Latest: `20261203090000_control_security.sql`, then `20261203100000_financial_integrity.sql`. |
| Actual staging history | BLOCKED | No staging project selected. Missing/extra/conflicting **remote** versions cannot be reported. The earlier “39 applied” observation is not current staging evidence. |
| Local catalog RLS/definer/grants | PASS | `tests/staging-readiness.test.mjs` checks RLS, private table grants, anonymous sensitive RPC access, pinned `search_path`, and static client RPC argument names after all 50 migrations. |
| Hosted Supabase Security Advisors | NOT RUN | No approved staging target; local catalog inspection does not replace Advisors. |

`scripts/check-staging.mjs` is read-only and now requires an exact project URL/identity, password-protected TLS connection and **matching, separately supplied approval ref**. It rejects the production ref, deceptive host suffixes and weak TLS, starts the session with `default_transaction_read_only=on`, and runs catalog queries inside `BEGIN READ ONLY`. It reports ordered pending filenames with SHA-256, unexpected versions, gaps, and mismatched migration names. It never applies, repairs, resets or edits a migration. Its output does not include the connection URL or password.

Supabase migration history does not provide a trusted hash of the original local files. **Applied SQL content is not verified** merely because version and name match. Compare the staging schema and independently retained deployment checksums before approval. On any extra version, gap or name conflict, stop; preserve evidence and prepare a reviewed reconciliation plan. Do not use `migration repair` to hide a mismatch.

## Environment and secrets

| Component | Public configuration | Server-only configuration |
| --- | --- | --- |
| Web/PWA and CONTROL | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, optional `VITE_TOVARIX_AUTH_REDIRECT_URL`; the runtime `tovarix-config.json` may carry only the same public URL/key. | No service-role key, Gemini key or database password in the build. |
| `control-login` | Approved staging browser origin in `TOVARIX_ALLOWED_ORIGINS`. | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` in Edge secrets. |
| `tovarix-ai` | Approved staging browser origin in `TOVARIX_ALLOWED_ORIGINS`. | Same Supabase Edge secrets, `GEMINI_API_KEY`, optional `GEMINI_MODEL`. Keep global AI disabled. |
| `payment-webhook` | None. | Same Supabase Edge secrets; leave `TOVARIX_PAYMENT_RELAY_SECRET` and `TOVARIX_PAYMENT_PROVIDER` unset. Payment capture RPC remains revoked for `service_role`. |
| Read-only preflight | `--project-ref` and matching `TOVARIX_APPROVED_STAGING_REF` after owner approval. | `TOVARIX_STAGING_DATABASE_URL` supplied by a local secret manager; never store in Git, CI artifacts or shell history. |

The Edge `@supabase/supabase-js` import is pinned to the application version (`2.119.2`). No server secret was added to source. CI currently uses GitHub **variables** for public Vite settings, never secret database/service credentials. The disposable Auth test writes a local public anon token only under `/tmp`/ignored `dist`, then removes its containers and volumes. Do not reuse that token or enable its test-only signup flag on a hosted project.

## Auth, CONTROL and Edge review

| Scenario | Status | Boundary |
| --- | --- | --- |
| Signup, email confirmation, refresh, password reset, onboarding, second-owner isolation | PASS | Disposable GoTrue/PostgREST/PostgreSQL with Mailpit and browser E2E. |
| SMTP delivery outside Mailpit; hosted Site/Redirect URL configuration | NOT RUN | Requires approved staging SMTP and project settings. Mailpit proves only local receipt. |
| SQL denial: ordinary/lower-role/unconfirmed/banned/revoked admin, `aal1`, wrong tenant | PASS | Local SQL regression fixture after 50 migrations. |
| Real `control-login` password, alias, TOTP enrollment, `aal2`, session revocation over Edge/GoTrue | NOT RUN | No approved staging and no local Edge runtime wired into the Auth harness. Do not infer hosted login from SQL tests. |
| `control-login` source | PASS | Reviewed generic failure response, 2048-byte cap, approved-origin CORS, server-only alias lookup and GoTrue password verification. Exact dependency pinned; Deno check passed. Distributed brute-force limits still need staging review. |
| `tovarix-ai` source | PASS | Reviewed bearer-token `getUser`, bounded body, tenant-scoped RPC context/history, CORS, quota/budget hooks and guarded provider errors; Deno check passed. Real Gemini/network behavior was not exercised. |
| `payment-webhook` source | PASS | Reviewed HMAC/timestamp/UZS checks, dormant capture grant and no browser CORS. Fixed unbounded pre-signature body read: now rejects after 16,000 **bytes**. Unit test covers streamed and multibyte bodies; Deno check passed. Real provider remains disabled. |

## Local financial reconciliation

| Scenario | Status | Independent expected result covered by tests |
| --- | --- | --- |
| Sale tender, weighted rounding, same UUID replay, changed UUID payload, last-item concurrent sale | PASS | Server total equals accepted tender; one winning stock deduction; identical replay returns one sale. |
| Credit sale, partial repayment, partial/full return after repayment | PASS | Outstanding debt falls before any cash refund; stock returns once; tests assert exact ledger totals and drawer values. |
| Purchase-linked supplier payable and repayment, cash expense | PASS | Receipt/payment commit once; cash supplier payment and expense reduce expected drawer, card does not. |
| Shift close vs in-flight cash payment, two open branch shifts | PASS | PostgreSQL lock test prevents close from omitting a pending payment; SQL test rejects ambiguous legacy cash repayment and accepts branch-explicit one. |
| Browser offline retry after lost connection, duplicate tap, tenant denial | PASS | Durable request retains its UUID; unconfirmed sales are not shown as posted; tests exercise different owner/business denial. |
| Reconciliation on the intended hosted staging database | BLOCKED | No staging selected. Repeat with synthetic stores and independently prepared ledger after approved migrations. |

## Verification in this stage

| Check | Status | Result |
| --- | --- | --- |
| TypeScript / ESLint | PASS | `npm run typecheck`, `npm run lint` |
| Unit/SQL tests | PASS | `npm test`: 32/32, including preflight and bounded webhook body |
| PostgreSQL 17 concurrency | PASS | `npm run test:postgres` on disposable database |
| Local Auth/retail browser E2E | PASS | `scripts/test-beta-flows.sh`: Auth 1/1 and browser 1/1 on disposable loopback services; stack removed afterwards |
| Web/PWA + standalone HTML | PASS | `npm run build`; existing large-chunk warnings |
| CONTROL build | PASS | `npm run build:control`; existing large-chunk warning |
| Deno Edge typecheck | PASS | `npx deno check` on all three Edge function entrypoints |
| Dependency audit | PASS | `npm audit --audit-level=high`: 0 reported vulnerabilities |
| GitHub Actions for Stage 3 HEAD | PASS | [Build run](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47137647903) and [beta flow run](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47137632213) completed successfully. Stage 4 HEAD needs its own CI run after push. |
| Hosted staging tests and external SMTP | BLOCKED | No approved staging ref/credentials/configuration; no remote operation attempted. |

## Issues fixed in this stage

- `scripts/check-staging.mjs`: rejected staging URL substring spoofing and required an explicit approved ref, TLS, correct database, and startup read-only session. Added migration-name conflict reporting and pending-file digests.
- `supabase/functions/payment-webhook/index.ts` and `body.ts`: prevented an unbounded body allocation before HMAC verification; kept provider activation disabled.
- Three Edge entrypoints: pinned the Supabase client import version. No production Edge deployment was performed.
- `tests/staging-readiness.test.mjs` and `tests/webhook-body.test.mjs`: negative target tests and byte-limit regression.
- `docs/STAGING-READINESS.md`: marked the earlier 48-migration procedure as historical.

## Approved staging procedure (read-only first)

1. Owner identifies a **new, isolated, non-production** Supabase project and explicitly approves its exact 20-character ref. Supply the connection via a secret manager, not chat/Git/CI logs. Confirm the project URL and database user identify the same ref; use `sslmode=require` or stronger. Do not reuse production credentials or real customer data.
2. Record a staging backup/restore plan and current deployment ID. Configure protected staging origins, Auth Site/Redirect URLs and test SMTP. Keep public registration, global AI, payment relay and automatic billing disabled. Use invitation/synthetic users until separately authorized.
3. Run only the read-only preflight after approval, with the approved ref injected separately:

   ```sh
   TOVARIX_APPROVED_STAGING_REF="$APPROVED_STAGING_REF" \
   TOVARIX_STAGING_DATABASE_URL="$INJECTED_STAGING_DATABASE_URL" \
     node scripts/check-staging.mjs --project-ref "$APPROVED_STAGING_REF"
   ```

   Do not paste the secret URL into a shared shell history or transcript; the syntax shows variable roles only. Review `pendingFiles`, `unexpectedVersions`, `appliedHistoryHasGap`, `conflictingNames`, and security findings. Compare external migration checksums if available. Stop on any divergence.
4. **Do not apply migrations yet.** A separate owner approval is required for the ordered pending files. After approved staging migration, rerun preflight and Supabase Security Advisors. Seed synthetic data only. Exercise the Auth/CONTROL/financial matrix above, compare stock, debt, cash, card and report amounts against an independent ledger, and record evidence before Stage 5.

No destructive command, production deployment, real admin creation, payment activation, global AI activation or PR merge is part of this stage.

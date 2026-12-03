# TOVARIX v0.6.0 — CONTROL security, stage 2

Scope: development branch `codex/tovarix-commerce`, Draft PR #1. This is a **local code and disposable-database review**. No hosted Supabase, production accounts, platform-admin assignment, public-registration setting or deployment was changed.

## Confirmed findings and fixes

1. `commerce_private.control_eligible()` previously accepted any row in `platform_admins`, including the lower `ADMIN` role and unconfirmed/banned users. It also did not check whether the JWT's session still existed. The function now requires a confirmed, active `SUPER_ADMIN` with a matching live `auth.sessions` row. It deliberately does **not** require `aal2`: a confirmed owner needs eligibility at `aal1` to enroll and verify TOTP for the first time.
2. `platform_overview()` and `resolve_ticket()` previously checked only eligibility plus the JWT `aal` claim. A lower-role admin could read platform-wide counts/tickets or resolve tickets with an `aal2` token. Both now use the common `is_super_admin()` predicate.
3. `is_super_admin()` previously checked email confirmation, role and JWT `aal2`, but not user ban or session revocation. It now composes the strengthened eligibility predicate with `aal2`. This also protects `control_platform`, AI Control and promo control without changing their public RPC signatures.
4. The manual-subscription admin branch had a duplicated, weaker admin predicate. It now uses `is_super_admin()`; owner-scoped subscription requests keep their existing behavior. The function body was copied from the latest existing migration with only the admin predicate replaced, to preserve transitions and prices.

**New additive migration:** `supabase/migrations/20261203090000_control_security.sql` (49th repository migration). It uses `CREATE OR REPLACE` on existing routines, keeps argument lists and grants unchanged, pins `search_path=''`, creates no admin, and changes no stored business data. Apply it only after the earlier 48 files, and only in an explicitly selected isolated staging project after history comparison.

## Login and authorization review

- `control-login` is intentionally public (`verify_jwt=false`) because it is the password entry point. It accepts only POST, limits request bodies to 2048 bytes, restricts browser origins, and returns one generic 401 response for invalid alias/password or unavailable credentials. The service-role key is read only in the Edge Function; no key is returned to the browser. The function returns a normal Supabase session after GoTrue password verification, before the required TOTP step. All privileged database reads/writes require a live `aal2` session after this migration.
- `ADMIN63` is a database-bound alias, never an email-to-admin mapping in client code. `control_login_target` and `control_password_verified` are callable only by `service_role`. The alias lookup permits at most eight attempts per existing alias in a five-minute window. Unknown aliases receive the same Edge response; they do not create a per-alias counter. GoTrue password and broader abuse limits must be reviewed in staging. The existing UI also permits email/password login, which still reaches the same MFA and server authorization gates.
- `public.control_platform` and its private implementation keep authenticated `EXECUTE` grants, as required by the client. The function itself checks `is_super_admin()` on every invocation. Ordinary users, lower roles, missing MFA, banned admins and deleted sessions cannot use direct RPC calls. `platform_admins` has RLS and no authenticated `INSERT` grant; a user cannot assign their own role through this table or CONTROL. Self-suspension is rejected.
- Session revocation removes rows from `auth.sessions`; the new common check denies a previously issued `aal2` JWT after that deletion. This was tested in an isolated SQL fixture. Previously fetched UI data may remain visible in an already open browser until it refreshes or signs out; the server refuses new privileged reads/writes.

## Changed files

- `supabase/migrations/20261203090000_control_security.sql`: authorization fix.
- `tests/control-security.test.mjs`: negative role/email/MFA/ban/revocation/direct-RPC and cross-business tests.
- `tests/control-alias.test.mjs`: wrong alias, service-only grants and bounded repeated lookup checks.
- Existing CONTROL/AI/subscription test fixtures: now provide real synthetic session IDs when expecting admin access; ordinary-user fixtures clear stale JWT claims when switching identities.
- `tests/staging-readiness.test.mjs`: expects the new 49th migration.
- This report.

## Verification

| Check | Status |
| --- | --- |
| Local SQL regression tests, including new negative cases | **PASS** — 30 tests in `npm test`; targeted alias/direct-RPC negative tests rerun after their last edit: 2/2 pass. |
| TypeScript / ESLint | **PASS** — `npm run typecheck`, `npm run lint`. |
| CONTROL production build | **PASS** — `npm run build:control`; existing 501 kB JS chunk warning remains. |
| `npm audit --audit-level=high` | **PASS** — 0 vulnerabilities. |
| PostgreSQL concurrency/integration test | **PASS** — `npm run test:postgres` on disposable PostgreSQL 17; this covers checkout/debt concurrency and parsing all 49 migrations, but is not a hosted CONTROL login test. |
| Real `control-login` Edge Function with wrong password, TOTP and Auth JWT | **NOT RUN**: no isolated Edge Function/Auth test harness or hosted staging access selected for this stage. Existing `tests/integration/control.mjs` is available for a disposable stack but was not presented as proof of hosted behavior. |
| Production Supabase authorization, real ADMIN63 account/MFA | **NOT RUN** and not modified. |

## Remaining risks and staging gate

- Deploy the 49th migration **only after** checking the intended staging project's applied history and testing with synthetic confirmed `SUPER_ADMIN`, lower-role `ADMIN`, ordinary user and revoked session. The known production project must remain untouched.
- Review Edge/GoTrue rate limits for distributed password attempts and unknown aliases. The local SQL test proves the per-account 8-per-5-minute lookup, not an end-to-end network throttle. Do not claim brute-force immunity from that test alone.
- Perform a real Edge login, wrong-password and MFA challenge test in isolated staging. Check that stale `aal2` tokens fail after global sign-out, suspension and session deletion. Verify audit rows and UI recovery states.
- Keep PR #1 Draft; do not appoint a real administrator, alter `texnooptom@gmail.com`, expose secrets, open public registration, apply hosted migrations or deploy without a separate decision.

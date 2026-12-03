# TOVARIX v0.6.0 — Codex handoff

## Source status
- Base: GitHub branch `codex/tovarix-commerce` ZIP, package version `0.5.4`.
- Applied Claude commit patch `b2548b78b5aef1e1db17efb1bc656718755f76f6` using `git apply --check` then `git apply` successfully.
- Added `supabase/migrations/20261128090000_credit_reversal.sql` and `tests/credit-reversal.test.mjs`.
- The reported later Claude credit-return UI work is NOT included because it was not provided.
- No npm installation, typecheck, lint, tests, database migrations, or build were run on this handoff archive.
- No production changes were made.

## Release constraints
- Preserve all existing functions, approved prices, UI language and multi-tenant isolation.
- Verify prior migrations before applying credit reversal migration; use staging only.
- Do not bump version to 0.6.0 until all acceptance criteria pass.
- Commit changes in development branch and report test evidence; no production deployment without explicit approval.

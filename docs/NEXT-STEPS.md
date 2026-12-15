# TOVARIX v0.6.0 Public Beta — continuation

Branch: `codex/tovarix-commerce`, existing PR #1. Read [current evidence](V0.6.0-READINESS.md) and the [beta scope and rollout runbook](V0.6.0-PUBLIC-BETA.md) first. Do not reapply the Claude credit-reversal patch.

Completed in source: mixed checkout, full/partial credit returns, purchase-linked supplier payables, complete debt export, verified/idempotent onboarding, branch-aware repayments, paid purchases/expenses, durable financial retries, shift-close locking and the offline shell cache fix. Local financial/Auth/browser/build evidence is recorded in the readiness report.

1. Application commit `4ceddc3` passed GitHub Actions Web, beta-flow and Android jobs: https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/46244663417 . The debug APK was downloaded successfully. Local assembly could not download Gradle, so use the verified remote artifact. Verify installation on a physical device before distributing it to stores.
2. Provision or explicitly select an isolated staging environment. Compare migration history and apply only missing files in the runbook's order. The repository has 48 migrations; the two new beta files are `20261129090400_beta_onboarding.sql` and `20261129090500_beta_cash_accounting.sql`. No production migrations have been applied by this work.
3. Configure staging client public settings and existing Edge Functions without exposing secrets. Verify Auth Site URL/Redirect URLs, real SMTP delivery and recovery. Local tests use actual Auth email verification through a disposable SMTP inbox, not external inbox delivery.
4. Obtain approval to open signup on staging for a synthetic acceptance test. Run two-owner isolation, confirmed signup/onboarding, FREE/trial expiry, purchase → sale → debts/payments → returns → cash expense → shift close/report reconciliation. Test duplicate requests and permission revocation. Keep global AI off and automatic payments disabled.
5. Run staging Security Advisors and resolve critical findings. Review the region/privacy/legal prerequisites before real retail personal data. Verify physical Android/PWA behavior and any equipment promised to beta stores.
6. Prepare deployment identifiers, database backup/restore evidence, monitoring and rollback procedure. Request separate explicit approval for production migrations, application deployment and public-registration opening. Do not merge the PR or launch automatically.

Optional work (not a beta launch prerequisite): advanced AI, CONTROL expansion, official original PNG and derived brand assets, advanced inventory costing and provider integrations. Existing owner/admin permissions, agreed subscription prices and limits are unchanged.

Reproduce isolated flows with `bash scripts/test-beta-flows.sh`. It accepts no hosted DB URL, enables signup only inside its own loopback test database and cleans up that named Docker test project afterward. Never clear an ambiguous financial request just to unblock a form: reconcile the operation against server history first.

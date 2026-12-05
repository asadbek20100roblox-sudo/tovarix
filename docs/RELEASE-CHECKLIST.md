# TOVARIX v0.6.0 — limited beta release checklist

Status vocabulary: **PASS**, **FAIL**, **BLOCKED**, **NOT RUN**. A local PASS does not imply hosted acceptance.

| Gate | Current status | Required evidence before limited beta |
| --- | --- | --- |
| Source, PR and versions | PASS | Draft PR #1, branch `codex/tovarix-commerce`, package 0.6.0. Keep PR unmerged. |
| Local TypeScript, lint, SQL/unit and parallel PostgreSQL | PASS | Re-run on release SHA and review failures. |
| Disposable backup and restore | PASS | `scripts/restore-drill.sh`: archive restore, full row digests and financial totals matched. |
| Hosted staging target and migration history | BLOCKED | Owner approves exact non-production ref; run read-only preflight; resolve missing/extra/conflicting migrations before any separately approved apply. |
| Staging backup and restore | BLOCKED | Restore from a protected staging backup to a separate target; record measured hosted RPO/RTO and reconcile ledgers. |
| Hosted Auth and SMTP | BLOCKED | Confirmed email, recovery, redirect URLs, external delivery and account isolation with synthetic users. |
| CONTROL and Edge | BLOCKED | Real staging ADMIN alias, TOTP/AAL2, revoked sessions, admin-only RPC denial, Edge CORS/auth and Security Advisors. No real admin assignment here. |
| Financial end-to-end on staging | BLOCKED | Independently reconcile cash/card/mixed/credit sales, debts, returns, purchases, expenses, parallel last stock and two-branch shifts. |
| PWA, Android and equipment | BLOCKED | Staging PWA update/restart and offline retry; physical Android, scanner and 58/80 mm printer tests. |
| Implementation SHA CI | PASS | [Run 47530057537](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47530057537): Web, Android, beta-flows and restore-drill passed. |
| Dependency review | BLOCKED | Five moderate `glob` findings remain in ExcelJS/archiver; resolve or accept with a documented export-path assessment. |
| Legal/data region and beta terms | BLOCKED | Owner/legal approval before real Uzbekistan customer personal data in the configured hosting region. |
| Public registration, AI, payments | PASS | Remain closed/disabled. Do not change during beta preparation. |
| Owner rollout authorization | BLOCKED | Separate approval for hosted migrations, deployment, cohort opening and rollback owner. |

**Ready for local testing:** PASS. **Ready for hosted staging:** BLOCKED until an approved isolated project exists. **Ready for limited beta:** BLOCKED until every staging, restore, legal, device and owner gate above is evidenced. **Ready for public production:** BLOCKED; a limited beta does not establish unrestricted production readiness.

See [RELEASE-CANDIDATE-REPORT.md](RELEASE-CANDIDATE-REPORT.md), [BACKUP-RESTORE-RUNBOOK.md](BACKUP-RESTORE-RUNBOOK.md), and [ROLLBACK-RUNBOOK.md](ROLLBACK-RUNBOOK.md).

# TOVARIX v0.7.0 cloud candidate

**Status: hosted invite-only candidate.** Published Web and CONTROL use [Tvx Supabase](https://supabase.com/dashboard/project/zocckgjhgzaxzqoggjfe). Application and dependency revision: `13e3d211b932c05e55668af3a283cab92c65fe72`.

- [Web](https://tovarix-cloud.vercel.app/) · Vercel deployment `dpl_CF7JYB2H7xbqbcN7iL8MAggj8rxJ`.
- [CONTROL](https://tovarix-cloud-control.vercel.app/) · deployment `dpl_FSvn9iAak5ibNwvZ1HwCaewWuQ1W`.
- [GitHub Actions](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/48134282652) · [Android debug APK artifact](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/48134282652/artifacts/16200923414).
- [Draft PR #1](https://github.com/asadbek20100roblox-sudo/tovarix/pull/1) remains on `codex/tovarix-commerce`.

## Evidence

| Check | Result |
| --- | --- |
| Tvx migration/privacy baseline | 50 migrations applied in order. 19 application tables with RLS. Anonymous private-schema usage denied. All three Edge Functions are active. |
| Hosted mobile Web | A synthetic business and product opened at stock 42. Cash tender of 12,500 UZS reduced stock to 41. Reload and a distinct browser context read the same persisted Supabase sale. Tested 320, 390 and 768 px with Chromium's Pixel 7 profile. |
| Mobile login accessibility | axe 4.14.1 found zero violations in its tested WCAG A/AA rules on both login screens. This scan does not establish whole-product conformance. |
| Hosted financial and tenant flows | Credit checkout and repayment replayed idempotently, credit balance moved 12,500 → 11,500 → 0 after a refund, stock was restored, shift reconciled to 12,500 UZS with zero variance and foreign-tenant sales/stock were inaccessible. |
| Hosted CONTROL | HTTPS login page, synthetic alias login, AAL1 denial, actual TOTP challenge and AAL2 dashboard access passed. Ordinary user denied. |
| Local tests | TypeScript, ESLint, unit/SQL/RLS 36/36, mocked Gemini retry, and Web/CONTROL builds passed. Deno type checks passed for all three Edge Functions. |
| CI | All four jobs passed for the deployed commit: Web with PostgreSQL concurrency, local Auth/retail E2E, Android debug build, and synthetic restore. |
| Dependency audit | Passed the high threshold after upgrading unzipper. Five moderate findings remain. |
| Gemini hosted gate | Unauthenticated and unapproved-origin requests were denied. Authorized Tvx request returned 503 `AI provider not configured`. Global AI is off. No provider call or billable test ran. |
| External mail and physical equipment | Not verified. Mailpit evidence is local. No external email delivery, physical Android, scanner or printer acceptance was performed. |

The hosted E2E passed on the published aliases after the dependency, catalog and contrast changes. Four synthetic Auth accounts were suspended and two temporary CONTROL aliases were cleared after testing. Synthetic financial records remain available for authorized audit. Vercel Git integration requires the owner's GitHub Login Connection. Deployments currently build a pinned source archive. The old production and school Supabase projects were outside the deployment target.

## Commercial launch gates

Keep access invite-only while establishing a real administrator, configuring and testing invitation/recovery email and Auth redirects, resolving data residency requirements for Sydney, and setting and measuring hosted recovery procedures. Complete merchant-device checks before wider onboarding. Real payment integrations remain off. Load Gemini credentials as a Tvx Edge secret and verify API billing and quota before enabling a controlled, synthetic AI pilot. The report does not claim a public signup or a production rollout.

See the [audit](V070-AUDIT.md), [implementation](V070-IMPLEMENTATION.md), [security](V070-SECURITY.md), [UX](V070-UX-REPORT.md), [AI](V070-AI-REPORT.md), [business features](V070-FEATURES.md) and [performance](V070-PERFORMANCE.md) notes.

# TOVARIX release readiness

**NO-GO for the first real shop.** This audit covers v0.8.0-rc.2 and the release fixes on `codex/tovarix-commerce` on 2026-12-09. Public Web and CONTROL both still report v0.7.0. No hosted migrations, Auth settings or public aliases were changed.

## Evidence

| Area | Verified | Still open |
| --- | --- | --- |
| Instant registration, recovery, branch, cash register, FREE | Local mobile Chromium E2E uses GoTrue, PostgreSQL and Mailpit. It verifies an immediate session, one FREE tenant on retry and recovery. | Tvx's public registration gate remains closed and mailer autoconfirm remains off. No separate Auth branch, native hosted CAPTCHA or hosted rate-limit test for instant signup. |
| CONTROL, assisted shops, MFA, Trial | Local invitation activation, owner password, first product, FREE/Trial, TOTP, session revocation and AAL2 tests. Current hosted CONTROL preflight paths deny unauthenticated operations. | The existing owner email is confirmed. The ADMIN63 binding awaits independent approval. Hosted SMTP delivery, end-to-end setup, exact customer redirect allowlist and real MFA remain unverified. |
| Tenants and RLS | Hosted public tables all have RLS. Hosted stock references products by tenant and product ID. Read-only check found zero foreign-tenant stock rows. Automated RLS and cross-tenant tests cover the financial paths. | Repeat approved synthetic staff/store E2E on the candidate schema. |
| Catalogue and inventory | Creation, editing, receipts, stocktake, transfer and lots have automated coverage. Cursor regression verifies a catalogue above 1,000 records. Stock-adjust retries require a matching payload. | Catalogue archiving/hard deletion needs a designed lifecycle and historical record retention. Full-catalogue hydration needs a large-tenant benchmark before rollout. |
| Sales, refunds, profit, offline | SQL and browser tests exercise mixed tender, competing sales, refunds, persisted offline sale recovery and idempotency. Actual historical hosted v0.7.0 evidence is recorded in the rc.2 report. | No new hosted store write tests in this audit. The Dashboard with partial returns defers profit figures to the full server reports. Dashboard sales remain limited to the 250 visible sales. |
| Barcode, receipts, mobile | Existing camera decoder, keyboard input, generated label and non-fiscal browser receipt. Chromium checks software paths and mobile layouts. | Physical Android, USB/Bluetooth HID, printer transport/output, PDF sharing and fiscal integration remain unverified or outside scope. |
| Edge Functions | Hosted CONTROL and AI unauthenticated requests denied, unknown CONTROL origin denied, payment webhook unavailable and former invite helper returned 410. | Provider and tenant-specific authenticated checks against the complete candidate, Telegram delivery and the new exact origin/redirect matrix. The earlier live Gemini pilot does not validate the entire candidate. |
| Migrations and backup | The 52 hosted names match the first 52 files in order. Disposable PostgreSQL restore checks table fingerprints, financial data and security metadata. | No authorized Tvx archive or backup connection for a hosted-data restore drill. Twelve files are pending after the owner-access changes. A hosted list does not prove historical SQL hashes. |

## Fixed during the audit

- The POS, catalogue export and stock snapshot read keyset pages until exhaustion. This handles a server row cap smaller than the requested page size and leaves the last complete snapshot available when a subsequent page fails.
- The stock-adjustment UI persists a request ID and exact intent. The new SQL RPC serializes matching requests, returns the original result after a lost response and rejects changes to the payload. The existing tenant/product foreign key remains in force. Legacy stock adjustment callers retain their previous contract.
- Branch Dashboard profit is omitted when the local snapshot lacks the returned cost for partial refunds. The existing server report stays the source for accurate authorized profit.
- The camera callback settles once and keyboard input ignores held Enter and composition events. Receipt browser checks cover 58/80 mm layout and the non-fiscal label.

## Test results

[GitHub Actions 48393835622](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/48393835622) passed all four jobs on `c15f89f`. TypeScript, ESLint, Deno, dependency audit, 53 unit/SQL tests and PostgreSQL concurrent integration passed. Chromium beta E2E exercised confirmed-email recovery, instant registration, CONTROL shop invitations and TOTP, sale replays, offline restart and resynchronization, and the 58/80 mm browser layout. The disposable restore, Firefox standalone, Web/PWA, CONTROL and Android debug builds passed. See [protected Preview links](TOVARIX-V09-IMPLEMENTATION.md).

## Before GO

1. Reuse the confirmed owner Auth identity, obtain independent approval of the exact UID, then bind ADMIN63 and test TOTP/AAL2 in the approved protected CONTROL environment. See the [private owner-access procedure](CONTROL-OWNER-ACCESS.md).
2. Establish isolated Auth with native Turnstile, server rate limits, SMTP and exact callbacks. Verify invitation and recovery links in controlled mailboxes.
3. Restore and reconcile a Tvx backup in an isolated environment. Verify the pending migrations and financial invariants in order before any hosted application.
4. Run a synthetic end-to-end shop lifecycle on the reviewed hosted candidate, including offline recovery, returns, cashier roles and physical Android/scanner/printer checks. Confirm data processing and fiscal deployment requirements before real use.
5. Approve the pilot and roadmap independently. Keep public registration closed and public aliases on v0.7.0 while NO-GO holds.

See [commercial launch checks](COMMERCIAL-LAUNCH-CHECKLIST.md), [backup runbook](BACKUP-RESTORE-RUNBOOK.md) and [next phase roadmap](NEXT-PHASE-ROADMAP.md).

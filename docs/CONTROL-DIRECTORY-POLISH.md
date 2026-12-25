# CONTROL directory polish — isolated candidate

Base: acd69082, no production changes.

## New functions

1. User directory: current-page last-login triage (last seven days, older, never signed in, unavailable timestamps); counts are not global account totals. Server query, status and pagination stay unchanged.
2. Current visible-page selection: select or clear at most 25 displayed account IDs. Changing the recency filter clears selection. No hidden or lookahead row is selected. All existing AAL2, protected-account, audit, reason and destructive-confirmation guards remain. No new bulk write/export operation.
3. Shop invitation review: page-scoped count/filter for failed delivery or expired invitations that are not activated, plus an explicit retryable refresh. Existing send/resend operations and server access checks are unchanged.
4. Legacy subscription term editor: choose 7/30/90 calendar days from today in Asia/Tashkent, see the exact proposed and previous expiration, or revert to the original paid timestamp when changing plans. Presets only change the form; server reread, confirmation, shortening warning, audit, and result verification remain mandatory. No new payment or refund behavior.

## Bug fixes and safety

- Shop search/filter/page changes invalidate stale actionable cards immediately. Superseded or rejected reads cannot overwrite the current page. Malformed replies show the existing retryable failure, rather than a hanging or crashed list.
- Malformed optional shop dates display an em dash rather than throwing.
- User directory validates array replies, handles rejected linked-shop reads, and shows an explicit unknown/never-signed-in state instead of rendering an invalid date.
- Strict calendar validation rejects rolled-over dates and preserves the original timestamp exactly on a paid-to-paid plan switch without an explicitly selected expiry.
- New controls are localized UZ/RU/EN, page-scope copy clarifies counts, and checkbox labels provide larger touch targets.
- No migrations, role changes, credential changes, customer records, outgoing delivery, or deploy. No new persistence of PII.

## Verification

Five targeted pure tests passed after failing initial assertions:
```sh
node --experimental-strip-types --test tests/control-directory-view.test.mjs
```

Component fixture (no live endpoints; uses synthetic accounts and shop metadata):
```sh
TOVARIX_CHROMIUM=/path/to/chromium node --test tests/integration/control-directory-polish.mjs
```
The fixture covers stale actionable cards, request errors, invalid date handling, page-scoped triage, clearing hidden selection, invitation attention filtering, term preview without write, and widths 320/390/768/1440. Initial Chromium baseline reached the rows once but screenshot capture failed; a retry crashed under heavy shared-browser contention. Run after integration sequentially; visual/browser success is not claimed from the isolated agent run.

# CONTROL revision audit — synthetic data only

Baseline: release CLIENT 30 / CONTROL 27 source snapshot. No production database, accounts, secrets, messages, payments, settings or deployment affected.

## Reproduced bugs
1. Desktop deep scroll on Security → Finance left the user 2174 px down the new section (expected top). `before/navigation-scroll.log`.
2. Businesses search left a row from the old search visible while the new request was held. `before/navigation.log` / `before/navigation-direct.log`.
3. Failed Smart Business read (flags route) made the module disappear completely (test timed out finding heading + alert). `before/smart-control.log`.
4. Malformed privacy account-request response failed the entire section rendering instead of preserving the privacy page and allowing a read retry. `before/privacy-malformed.log`.

## Changes
- `ControlConsole.tsx`: section top + focus, previous page/search invalidation and read generation check, valid response shape guard, retry is read-only (no automatic mutation replay), clear distinct loading/error UI; section child render recovery with existing navigation and auth guards outside. Dashboard distribution checks avoid unsafe shape handling.
- `ControlUI.tsx`, `control-night.css`: clearer mobile Sections control, item count and current-category emphasis, accessible visible retry, Smart Business status layout. Visual iteration corrected fixed-width mobile caption wrapping.
- `SmartControl.tsx`: explicit loading/error/retry, valid data shape, catches and blocks ambiguous/repeated mutations.
- `ControlPrivacy.tsx`: guards wrong-shape responses, safe reload resets rows, catches read/bundled file failures, disables server saving after a failed read.
- `tests/integration/control-navigation-revision.mjs`: compiled build served via Playwright route fulfillment; all external requests blocked except synthetic mocked API; all 15 menu routes, width/geometry, scroll, stale search, failed/invalid responses, Smart and privacy recoveries. Default 390 and 1440; `TVX_REVISION_WIDTHS=320,390,768,1440` extends.
- `tests/integration/control-layout.mjs`: optional `TVX_LOCAL_CONTROL_BUILD=dist-control-revision-v3` serves compiled assets via mocked route under network sandbox; optional `TVX_CONTROL_WIDTHS`; default behavior retains existing full matrix. Smart Business synthetic response included to cover flag module.

## Verification status
Build 1 and TypeScript check succeeded. Browser 320px 15-route sweep with first three core fixes passed; first screenshot revealed narrow caption wrap, corrected in follow-up. Baseline and final screenshots are synthetic. V2 full multi-width rerun experienced timeout clicking Shops under concurrent browser load; repeated 320 test continued through Shops after timeout increased. V3 comprehensive rerun pending; report not a release gate until final logs are reviewed.

Do not ship screenshots, logs or local browser binaries as application source. Never claim live admin login or real customer operations verified from mocked tests.

### Audit log refinement
Activity log formerly displayed every large raw payload inline. The focused browser test failed waiting for a collapsible detail summary on V4 (`before/audit-disclosure.log`). V5 introduces localized native Event details disclosure closed by default and full formatted JSON when opened. Existing populated layout test opens the disclosure explicitly and checks wrapping. No payload or server permission changes.

V3 15-route sweep confirmed 320, 390 and 768 px so far; V4 320 px Smart card size, caption geometry and read recovery passed and screenshot inspected. V5 audit targeted green pending.

### Verified results, 02:29 UZT
- V3 compiled CONTROL: 15 actual routes passed at 320, 390, 768, 1440 px, including route-scroll reset, stale search, network + malformed page reads, Smart and Privacy read recovery; no unexpected calls or JS errors.
- V4 populated original `control-layout` full-route regressions passed at 390 and 1440 px. Covers mock account suspend/restore/revoke, term preview/cancel/confirmation/conflict/uncertain result, payment confirmation, privacy controls, theme/language, menu/dialog flows and wrapping. V4 compact Smart card recovery + geometry at 320 px passed; visually checked screenshot.
- V5 build passed. Focused audit disclosure 390 px passed: full raw details hidden by default, formatted payload accessible when expanded, no horizontal overflow, closes again. `after-v5/390-event-details.png`, visually inspected. V5 320/1440 full sweep and updated populated 390 workflow running to confirm last UI-only delta.

### Final verified V5 result
- `after/navigation-v5.log`: PASS 320 and 1440 all 15 sections, scroll, stale search, retries, malformed reads, Smart/Privacy recovery; no writes.
- `after/layout-v5.log`: PASS 390 populated full-layout regression after audit disclosure change (mock account actions, subscription confirm/cancel/error paths, privacy/forms, dark theme/navigation).
- `after/audit-disclosure.log`: PASS 390, raw JSON only when requested.
- Scoped ESLint exit 0; TypeScript exit 0 on V3, V5 full build exit 0. Root integrated latest-source typecheck/full suite remain final release gate.

Final code changed: `src/ControlConsole.tsx`, `src/ControlUI.tsx`, `src/control-night.css`, `src/SmartControl.tsx`, `src/ControlPrivacy.tsx`, `tests/integration/control-navigation-revision.mjs`, `tests/integration/control-layout.mjs`. Root's `ScreenRecovery.tsx` is shared and not altered here. No real hardware/admin/production access, no database changes; synthetic only.

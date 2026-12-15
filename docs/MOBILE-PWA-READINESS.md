# TOVARIX v0.6.0 — Stage 5 Mobile, PWA, Offline & UX

Date: 2026-12-03. Scope: development branch `codex/tovarix-commerce`; PR #1 stays Draft. No production Supabase, remote migrations, financial RPCs, tariffs, public registration, global AI, payments, or release deployment were changed.

Implementation commit: `94fb158238932d090c432b59b90b324030891372`.

## Changes

- `src/PWAUpdate.tsx`, `src/main.tsx`, `vite.config.ts`, `src/style.css`: the installed PWA checks for updated workers and offers a localized, explicit update button. It does not reload a form on its own. The worker activates on request, claims clients, and excludes authorized requests and Auth/REST/Edge API paths from cache interception. Its cache contains only the static shell and public configuration.
- `src/Workspace.tsx`, `src/account-cache.ts`: pending offline sales now appear individually in synchronization history with the same request UUID, amount, and a clear pending/confirmed/review status. Stock and price conflicts use localized messages rather than raw server text. A transient sync error clears after a successful retry. On sign-out or account switch, disposable catalog and permission-hint caches for the former user are removed. Unresolved financial intents remain durable and can only be opened under their original user/business/store scope for reconciliation.
- `src/HardwareDiagnostics.tsx`, `src/style.css`: localized camera/popup errors, selectable 58/80 mm test print width, wider mobile touch controls and compact 320 px header. The existing ZXing camera scanner and keyboard/HID input remain unchanged. A printable page is prepared for browser printing; no printer protocol or hardware driver was added.
- `tests/mobile-pwa.test.mjs`, `tests/integration/browser.mjs`: cache isolation, worker message/private API handling, offline queue status and retry, install manifest/cache contents, account cache cleanup, 58 mm selector, and mobile overflow checks on key retail screens.

## Local verification

| Check | Status | Evidence |
| --- | --- | --- |
| TypeScript | PASS | `npm run typecheck` |
| ESLint | PASS | `npm run lint` |
| Unit and SQL | PASS | `npm test`: 34/34, including worker and account-cache tests |
| Web/PWA and standalone HTML build | PASS | `npm run build` as part of the local beta harness and `npm run android:sync`; Vite emitted existing large-chunk warnings |
| CONTROL build | PASS | `npm run build:control` |
| Local Auth and Chromium retail E2E | PASS | `scripts/test-beta-flows.sh`: confirmed email Auth 1/1 and retail browser 1/1 on disposable loopback services; offline reload, retry, duplicate tap, stock conflict, receipt, and sign-out checks |
| Responsive layout | PASS | Chromium checks overview, POS, customer debts, settings at 320, 360, 390, 430, 768 and 1024 px; existing retail E2E checks language/theme and wider desktop layout |
| Dependency audit | PASS | `npm audit --audit-level=high`: 0 reported vulnerabilities |
| Capacitor Android asset sync | PASS | `npm run android:sync`; generated Web assets copied into the Android project |
| Standalone local HTML | PASS | `npm run test:single`: Firefox opened `dist-single/TOVARIX.html` offline from `file://` without adjacent assets |
| Local Android APK assembly | NOT RUN | Android SDK/build-tools are not installed in this workspace |
| GitHub Actions for Stage 5 source and report | PASS | [Run 47193910920](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47193910920): Web, Android and beta-flows jobs successful; Android job assembled the debug APK |
| Physical Android install, camera, HID scanner, 58/80 mm printer | NOT RUN | No test device or printer connected. Print CSS and barcode formats are preparation, not a compatibility claim. |
| Hosted staging, Supabase and production | NOT RUN | No staging or production changes authorized for this stage. |

The [debug APK artifact](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47193910920/artifacts/15769910533), [Web artifact](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47193910920/artifacts/15770385968), and [standalone HTML artifact](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/47193910920/artifacts/15770351052) are CI outputs, not physical-device acceptance. The first E2E attempt failed because the new test did not expand the existing Hardware section. The second attempt reached offline reconciliation but expected the old untranslated stock message. Both test expectations were corrected and the subsequent full Auth/retail run passed.

## Remaining limits

- The pending-sale outbox is intentionally stored in IndexedDB under user/business/store scope so ambiguous server outcomes can be retried with the original UUID. It is not an encrypted store. Shared-device policy and physical device security need acceptance testing; clearing it on sign-out would lose unreconciled operations.
- Browser print output depends on the installed printer service, paper profile, and WebView popup support. Physical 58/80 mm printing and scanner formats require device tests.
- A real PWA update across two deployed versions, Android resume/restore, low-memory performance, and long offline sessions require staged device tests. The worker protocol and local offline restart are covered by automated tests.
- Large `spreadsheet`, `hardware`, and main JavaScript chunks remain in the Web build. The heavy scanner and spreadsheet code is loaded on demand, but measured performance on low-end Android is still required.
- A staged rollout must recheck tenant isolation, Auth, cashier shift and financial flows using synthetic stores before a public release. This stage did not alter SQL or server behavior.

## Follow-up release gate

Keep PR #1 Draft. After CI passes, test a debug APK and PWA installation/update on Android hardware, plus a real 58/80 mm printer and scanner. Confirm offline sale recovery after app termination and account switch. Do not publish or change production settings as part of this stage.

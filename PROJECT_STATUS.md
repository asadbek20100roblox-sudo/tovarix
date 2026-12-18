# Smart Business
Branch codex/v1.3.0-smart-business from 191df7c1ec5c4f9c6a2f6ddd89ef8d215dde50b2. Verified starting production v1.2.2 Client dpl_D8MqyexriYVx8aQWjMPMeh18wvBk and CONTROL dpl_Fs2muoCmjqykoySv3auQZWNXaR5u READY. Owner confirmed installed icons. Baseline 81 tests. Read-only Tvx inventory 52 recorded migrations, 0 public tables without RLS. Repository baseline 71. Next implement and verify compatible updates, isolate schema extensions.

Implemented local scoped notification history, update guards, release news, desktop plan comparison, AI error mapping, CONTROL announcement preview/confirmation and health readout. AI OPTIONS 204. No live generation. Pending checks and isolated planning extensions.

Planning RPC 72 staged locally. VITE_SMART_PLANNING_72 defaults off. Owner-only dashboard uses full server sales, returns, calendar and velocity. Upgrade from 71, replay, stock math and isolation pass synthetic tests. No production migration. Notification layout tested with synthetic demo across ten light/dark sizes. AI enabled at read-only check, global daily request cap 1000, zero requests observed today. Shop access varies. No live generation.

First CI run 49988019211 exposed duplicate AI text in a closed sheet. Unmount closed content and test detachment. Calendar recurrence batches and revision history added. Isolated leap-day, request mismatch and replay tests pass.

6ac84cc corrected the closed-panel regression. CI 50010475685 reached desktop plans and exposed the obsolete universal carousel expectation. Keep touch centering through 1024 and test all six cards in a 3×2 comparison at 1440 and 1920. Chromium v1.2.2 upgrade preserved the synthetic pending sales record, local storage and offline shell.

## Published 2026-12-17 · partial Smart Business release
Both applications report 1.3.0. Release source 5384676cd100fbca55115cbe6aca1bf03ffd2bfc on codex/v1.3.0-smart-business. GitHub Actions 50011164840 passed web, beta-flows, Android debug and synthetic restore. Local 83/83 tests passed plus recurrence, migration replay, PWA and notification checks. Earlier failing browser runs are superseded.
- Client https://tovarix-cloud.vercel.app/ — dpl_8yE2UxqwF3CNsfx33qyCeFU5Z1Mn
- CONTROL https://tovarix-cloud-control.vercel.app/ — dpl_aGYp3ru6esg2nF2VaeMej5tKK1qm
- Demo https://tovarix-retail-demo.vercel.app/ unchanged. Previous v1.2.2 rollback IDs above.
- Direct Vercel file uploads from committed sources using existing app-specific routing. Verified all upload hashes including Vercel configs. Public login screens, Tvx origin and release markers checked. No suspect key patterns in checked assets. Chromium installability and icon MIME/dimensions passed on both production domains. Client offline 200, CONTROL offline 503 with empty Cache Storage. Demo-mode bell opens on Client. No production login, payment, send, data or schema changes.
- 72 repository migrations vs 52 normalized live, 20 pending. VITE_SMART_PLANNING_72 off on both deployments. No physical Android run, live Gemini generation or real encrypted restore. Next see KNOWN_ISSUES.md and ROADMAP.md. Verify production backup in isolation, reconcile migration gaps, get separate owner approval before any production schema change.

## Retail & Automation
Branch codex/v1.0.1-retail-automation based on 063f459 with production code 5384676. Public 1.0.1, internal 1.3.1, Android build 17 follows 16. Verified live checkout_with_debt allows only kg fractional quantities. Telegram tables absent. No production migrations authorized.

Retail checkpoint. Compact authenticated header, settings sections, logout warning, action menu, unit selector, product preview, markup, copies, multilingual search, label units, weight and cash calculators implemented. Local TypeScript, lint and web build passed. CI must verify navigation and sales flows. Fractional units other than kg remain disabled on hosted builds.

### Retail validation
Code 1d00b597ddd180220849a114905c16bcdf04d7b4. CI follow-up 2a4cc1e3f51f7c5dac9938aa66c56bb10922529e changes tests only. First runs exposed label duplication, ambiguous employee navigation, a dismissed logout conflict and a race while creating the initial shop. Wait for the menu before testing the header. Verify CI 50057508107. Preview Client dpl_7QkqseaSJ7gcQ4qwrEQp6koEbKWv and CONTROL dpl_6fFNR755NQV7BTqaSzzSC7hbsJ6T. Uploaded source inventories match 109 and 103 files. Isolated filled upgrade, offline kg/retry, PWA update from 1.3.0, eight viewport checks and mock Telegram passed. See docs/screenshots/1.0.1 for synthetic UI examples. 73 repository migrations vs 52 matched by original name on Tvx, 21 pending. No production migrations, no real sends.

### Published compatible frontend subset · 2026-12-17
Both production domains serve displayVersion 1.0.1, internalVersion 1.3.1, buildNumber 17, releaseId retail-20261217-17. Branch codex/v1.0.1-retail-automation. GitHub Actions 50057508107 on 2a4cc1e3f51f7c5dac9938aa66c56bb10922529e passed all four jobs. 87 unit and SQL checks, PostgreSQL concurrency, TypeScript, lint, Deno, builds, browser checkout, offline kg, authentication, CONTROL, synthetic restore and Android debug passed. npm audit still reports five moderate findings. Same frontend inputs as the previews at 1d00b597ddd180220849a114905c16bcdf04d7b4, uploaded from tracked sources with app-specific Vercel routing. All 109 Client and 103 CONTROL uploaded hashes matched.
- Client https://tovarix-cloud.vercel.app/ READY dpl_B4WTceaUYe71brUjqiBm5yo691Ue. Previous 1.3.0 dpl_8yE2UxqwF3CNsfx33qyCeFU5Z1Mn.
- CONTROL https://tovarix-cloud-control.vercel.app/ READY dpl_2PpaDcAf7T2hJP5WTeaeWyYJEcs4. Previous 1.3.0 dpl_aGYp3ru6esg2nF2VaeMej5tKK1qm.
- Demo unchanged, HTTP 200. Public Chromium checks passed both manifests, icons, MIME, dimensions, standalone installation criteria, login forms and responsive widths. Client offline 200. CONTROL offline 503 and empty Cache Storage. No suspect secret patterns found in inspected assets. No live customer sign-in, financial operations or production database/Edge changes.
- Continue with KNOWN_ISSUES.md. Before authorizing schema changes verify an encrypted production backup restore in isolation and test all 21 pending migrations on it. Finish owner rule management, refund allocation and Telegram consent before activation. Physical Android and hardware checks outstanding. Preserve deployment IDs until the next verified rollout.

## 1.0.2 Balance & Subscriptions · stage 1
Branch codex/v1.0.2-balance-subscriptions from 3588a11. Production 1.0.1 IDs above reconfirmed. Tvx has 52 migrations and no wallet table. Migration 74 isolated only. Filled synthetic upgrade, 500000 UZS credit, START, STANDARD, correction, refund, insufficient funds, replay, role checks and renewal passed in PGlite. PostgreSQL race test added to CI. No live financial writes.

### 1.0.2 validation
Build source 7bbcafa9aa7cf9df3f0f9970261805b91faf1b38. Test-only 4b8031e5d76eb20f28eaa21824557741ba9381ab fixes nested history timing. Previous failures exposed a legacy grant guard regression, an unacknowledged manual confirmation, and a race in the wallet UI test. See Actions 50070741927 for the rerun. Both Vite targets built with wallet flags off and on. Compatible production assets contain none of the new RPC names. Preview Client dpl_85nHhwhhwUEHpSGD4gaAeMfccGH1 and CONTROL dpl_DbJQda79SGNRwYwFRywMvKybLxJK READY, 111 and 105 uploaded hashes matched. Chromium local update 1.0.1 → 1.0.2 retained synthetic pending sale, preferences and offline app shell. Isolated browser screenshots in docs/screenshots/1.0.2 use synthetic data, not customer accounts. Confirmed 52 of 74 migration names match, 22 pending, no public tables without RLS. Production wallet remains unavailable. No scheduler or migrations deployed.

### Published 2026-12-17 · compatible UI only
Client and CONTROL display 1.0.2, internal 1.3.2, Android code 18, balance-20261217-18. Branch codex/v1.0.2-balance-subscriptions. All jobs passed https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/50070741927 on 4b8031e5d76eb20f28eaa21824557741ba9381ab. 88 unit/SQL checks plus real isolated PostgreSQL races, Deno, TS, lint, browser wallet and POS, Auth, CONTROL, Android debug and synthetic restore. Five moderate audit warnings remain. Physical Android not tested.
- Client READY dpl_4NZhgFimMUrMk2JQhe2yR5C4Y62Q. Rollback 1.0.1 dpl_B4WTceaUYe71brUjqiBm5yo691Ue.
- CONTROL READY dpl_F2mL83ZQehdFaPTYmbhBTwEsHSii. Rollback 1.0.1 dpl_2PpaDcAf7T2hJP5WTeaeWyYJEcs4.
- Both upload inventories matched previews, public version, login, PWA installability and icons verified. Client offline 200. CONTROL empty Cache Storage and offline 503. Demo HTTP 200. No real transaction, secret or production DB changes.
- Next follow docs/BALANCE_102.md. No live wallet, credit, proration, automatic renewal or new SQL available before approved schema rollout. Preserve these aliases until another verified release.

### Retail and balance follow-up · build 19
Continued from a5b8c0a. Production build 18 reconfirmed, 52 migrations, no wallet tables. Encrypted Tvx archive, approved backup connection and GPG recipient absent from this workspace. No production migrations. Added exact UUID lookup through the legacy subscription directory, manual verification guard, extra count units, branch popularity from recent net receipts, label templates and separate AI/unit routes. Pending CI and deployment.

### Isolated verification · 7e9ed31
75 migration files, Tvx still at 52 with no wallet or retail_policy and zero public ordinary tables missing RLS. No writes to Tvx. Preview Client dpl_BkzPkAG5xc7cptu4FcFarV2kHK8z (114 files) and CONTROL dpl_GvofswYdarzhg5hFZg1wKR3o1o2u (108 files). Both matched the upload and served different manifests, all icons, worker and build 19. Local upgrade from build 18 preserved pending IndexedDB entry and localStorage offline. Local SQL, browser wallet and owner pack editor passed using isolated PGlite. Synthetic 390px wallet screens in docs/screens/19. No physical Android or external Telegram delivery. Keep VITE_BALANCE_74, VITE_RETAIL_POLICY_75 and VITE_FRACTIONAL_UNITS_73 off until the migration and restore gates are met.

### Published 2026-12-17 · 1.0.2 build 19, internal 1.3.3
Release source 7e9ed31f8bd88df81cbc4b008bc0d064a2d6c449 on codex/v1.0.2-balance-subscriptions. CI https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/50075834526 passed all four jobs including 91 unit/SQL checks, PostgreSQL races, browser flows, Android debug and synthetic restore. Real backup recovery is unverified.
- Client dpl_H1GDjybk2sZUCuC2qoW2KCNA6SN5 READY. Rollback dpl_4NZhgFimMUrMk2JQhe2yR5C4Y62Q.
- CONTROL dpl_GWESRwU3TpNsNnwnwHh7kryoohhg READY. Rollback dpl_F2mL83ZQehdFaPTYmbhBTwEsHSii.
- Both public aliases matched uploaded hashes, public entry screens, release metadata, PWA installability, icons and ten widths verified. Client offline 200. CONTROL Cache Storage empty at login and offline 503. Demo HTTP 200.
- Next obtain an encrypted Tvx backup on the approved backup host and verify recovery in isolation. Follow docs/BALANCE_102.md before requesting separate migration approval. No production schema changes, wallet activation or automated charges.

### CONTROL 1.0.2.1 · build 20 candidate
Branch codex/v1.0.2.1-control-premium from e25a655. Production baseline CONTROL dpl_GWESRwU3TpNsNnwnwHh7kryoohhg. Client remains build 19. Synthetic before/after screens in docs/screens/20. Separate optional directory and summary RPCs require migration 76 and VITE_CONTROL_DIRECTORY_76=1. Do not enable before restore verification and explicit migration approval. Legacy RPC handles block, restore and session revocation. Archive is a directory classification only.
Build 20 verification found a numeric-only UUID matching the phone pattern. UUID matching now runs first. The expanded synthetic Chromium fixture covers all 15 routes with TVX_ALL=1, duplicate submit, account actions, filters and no-results search. The 390px regression rerun passed. Tvx read-only check confirms 52 migrations and legacy account, shop, manual subscription and AI RPCs. Extended directory, wallet and integration health are absent.

### Published CONTROL 1.0.2.1 · 2026-12-17
Source a57e65eb5fa05cb857a3adbc83093fda751ad253, internal 1.3.4 build 20. Preview dpl_DjggD7BtqDZEqh9tVBP3qrCzZvTC and production dpl_Ebfcz3EtNg7RiSCJ2SsYpicoFuUZ matched 111 upload hashes. Rollback dpl_GWESRwU3TpNsNnwnwHh7kryoohhg. Client unchanged on 1.0.2 build 19.
- All 4 jobs passed https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/50131175808 including 92 unit/SQL, PostgreSQL concurrency, auth/TOTP, Android debug and Firefox standalone. Local Chromium file navigation blocked by environment policy. TVX_ALL=1 synthetic layout passed 320/360/390/412/430/768/1440 including both themes and 15 routes.
- Public CONTROL returned build 20, Chromium installation checks passed, no cache at login, offline navigation 503 by design. Client login and demo HTTP checked. No real administrative mutations, financial calls or schema writes. No physical device test.
- 76 migrations in Git, 52 applied. Keep advanced directory and wallet capabilities disabled. Rehearse the 24 pending migrations on a verified isolated restore before requesting separate authorization.

### 2026-12-18 CONTROL 1.0.2.1 · build 21
codex/control-1021-account-hotfix at 0f8068e73ca1a238a80c0e6b5a65eeb1ac124e92. Preview dpl_HeKwWumPfHHA9HuWm63Yxi5Ch4TD and production dpl_LFzXvuCSTcvA8zWGjp9fUyvfg8E1 matched all 111 upload files. Rollback dpl_Ebfcz3EtNg7RiSCJ2SsYpicoFuUZ. Public Chromium login, PWA installability and offline checks passed. Client unchanged.
CI 50222992540 passed all jobs including 92 unit/SQL tests, isolated Auth token denial on product reads, refresh denial, re-login, suspension/restore and archive persistence. Local tests/integration/control-accounts-ui.mjs used Chromium and migrated PGlite for two synthetic records across reloads. Legacy mobile fixture passed seven widths. No live account mutations. No video attachment available.
Tvx has 52 applied migrations out of 76. The pending directory migration 20261217183000_control_directory_v2.sql was updated in place. Rehearse from a verified real backup, get separate owner approval, verify AAL2 endpoint grants and provision only synthetic server markers before enabling VITE_CONTROL_DIRECTORY_76. Do not enable against an earlier draft.

### Account rollout rehearsal · 2026-12-18
Tvx rechecked read-only, 52 migrations, no directory_state or wallets and no Supabase branches. Production CONTROL unchanged at build 21. The latest pending directory migration can now be tested against the 52-file baseline without financial migrations. control_summary returns null until wallets exist. Full-schema tests retain ledger checks.
Local PostgreSQL 17 restore drill passed with a one-use OpenPGP key and synthetic database. Verified table digests, security metadata, directory-only transaction on a separately restored database, financial reconciliation and full upgrade. PGlite tests passed both schemas and Chromium mobile archive/restore/purge after reload on the reduced baseline.
Remaining gate: obtain the approved encrypted Tvx dump and verify a real isolated restore and migration rehearsal. No archive, libpq credential file or verified recipient was available here. Never reuse the drill key. Obtain separate owner approval before applying any production migration. Do not run a blanket push. If the directory migration is approved separately, record its version in the migration ledger and reconcile skipped versions before any later upgrade. Keep VITE_CONTROL_DIRECTORY_76 disabled on Tvx until the updated RPCs and AAL2 grants are live.

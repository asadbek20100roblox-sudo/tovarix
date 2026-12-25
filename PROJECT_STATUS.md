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

### Local recovery tooling · publication deferred
See docs/TVX_RECOVERY.md. Backup capture now records source integrity and ciphertext digests against one read-only exported snapshot. The new isolated verifier checks a supplied archive before rehearsing the directory migration. PostgreSQL 17 synthetic roundtrip passed with disposable OpenPGP credentials. Truncated ciphertext and incorrect source digest were rejected. Test clients used local container shims. No production host, verified key recipient, PGPASSFILE or encrypted Tvx archive available in this workspace. Real recovery remains unverified. No production changes or publication.

### Client registration · local only
Branch codex/client-signup-polish. Responsive storefront illustration, persistent labels, optional password visibility and language switching without losing inputs. No server signup or rollout changes. TypeScript, lint and Client build passed. Chromium checked seven widths × three languages × two themes and required fields with synthetic registration availability. Run Vite on 127.0.0.1:4312 and node tests/integration/signup-layout.mjs. No real signup, production deployment or physical device test. Screens in docs/screens/signup.

## Signup entry and voluntary PREMIUM · local only
Branch codex/client-signup-polish. Sign-in always shows free registration in UZ/RU/EN. Tvx registration_open returned false on inspection. The entry explains invitation access and allows retry. No change to registration policy.
Migration 20261218060000_signup_choice.sql adds an eligibility check and replay-safe choice on first business creation. After verified backup restoration, upgrade testing and separate owner approval, apply the reviewed migration before building the client with VITE_TRIAL_CHOICE_77=1. With flag off, existing automatic trial rules remain. Preview self-signup remains separate. Eligible users can accept 720 hours or continue FREE via X, Escape or skip. No billing changes.
Local checks passed: typecheck, lint, builds with and without flag, 4 PGlite/readiness tests and Chromium signup-layout (stubbed availability, 42 registration layouts, isolated dialog interactions). No live signup, deployment or production database changes. Screens in docs/screens/signup.

## 2026-12-18 · Client signup entry released
Client 1.0.2 web patch a815cbd71a4382e5edb0fc901c9295d0b28e98ee. CI 50264194472 passed all four jobs. Preview dpl_6J6yGBEKV7BesycS3T5SwNhnKZi7 lacked production-only Supabase env. Production dpl_2zZoqiFFCR4Yi1NzzRdTvCmNkQFC READY, 119 source hashes matched. Rollback dpl_H1GDjybk2sZUCuC2qoW2KCNA6SN5. Verified production in Chromium at 360px, login and invite-only signup entry, no installability errors. Manifest, service worker and sampled icons matched local build. Trial choice remains disabled pending migration and approval. No production database, CONTROL or registration policy changes.

## Public DEMO and presentation
Branch codex/demo-presentation is based on the published Client signup update. DEMO uses local fictional catalog, receipts and debt balances. It reuses dashboard, navigation, notification, settings, plan and label components. Cash, card and debt are simulated. Demo AI displays local metrics and explains connected-shop availability. The dedicated Vercel project uses vercel.demo.json as vercel.json, with a demo-only build and same-origin connection policy. Public presentation has six five-second scenes, screenshots of the application, local skip/replay state and registration and demo links.
Published frontend source 559aad3. GitHub Actions 50684738611 passed. Preview Client dpl_3U9xT8HNuro3Ur5hBSBcoEg67qfY and DEMO dpl_AdsCPAqA77tkL4Uj8VGsUaCf9Xqe. Production Client dpl_6PFh7xJLCt2bpuwT7YQST7DLuFKL and DEMO dpl_26h8njzW3RJw9meM6zcD36igtvjK verified. Rollback Client dpl_2zZoqiFFCR4Yi1NzzRdTvCmNkQFC and DEMO dpl_AQ5hVV1r9Mrdafys8nN2HEWsPgAs. Chromium verified local demo persistence, presentation controls, Client registration and standalone autoplay guard. Live DEMO had no external requests in the checkout flow. Live Client forms were opened without creating an account. CONTROL and Tvx data were outside the deployment.
## CONTROL feature status hotfix
b23c281 on codex/control-feature-status. CI 50285470577 passed. Mocked authenticated Chromium checks passed on seven widths (320–1440). Preview dpl_8ouQef7FS2qob7sPJxXVWVPtfoRr and production dpl_3MJW8QC4NYS77kymCKfaRa5NLYGM matched 111 source hashes, reusing the existing CONTROL deployment inputs except ControlConsole.tsx and premium.css. Prior dpl_LFzXvuCSTcvA8zWGjp9fUyvfg8E1. Verified live bundle, manifest, icons and worker. Tvx read-only check found invite-only registration and enabled AI. No policy change or database writes.

## CONTROL subscriptions · FREE hotfix
codex/control-free-hotfix 53868ee. GitHub Actions 50291903397 passed. Preview dpl_447D77qKEFPojUJfAPrLPVXAeDqr, production dpl_EHCdhsyjYsKFVhdinzYaxDkgbQwx. Rollback dpl_3MJW8QC4NYS77kymCKfaRa5NLYGM. Verified public assets. No production subscription writes. Legacy editor uses an explicit confirmation, rereads the current row before and after, and separates trial ending from paid cancellation. Active paid cancellation is immediate without automatic refund. No atomic compare-and-set in existing RPC, avoid concurrent edits to the same shop. AAL2 tests on synthetic Tvx and full schemas passed, mocked Chromium checks on 320–1440px passed. Registration mode branch remains separate.

## Protocol 77 legal center
Draft bundle 1.0 dated 21.12.2026 integrated as thirteen public Uzbek document pages with localized RU/EN summaries and language navigation. The internal checklist lives in the authenticated CONTROL privacy section with personal details omitted. Aliases cover AI policy and DPA. No effective date is assigned. The old legal-center.html URL remains available. Signup links to the drafts while retaining the existing pilot acceptance revision. Trial information reflects the existing eligible-shop trial and absence of automatic payment. Tvx read-only catalog check found no privacy_account, control_privacy_requests or control_legal_drafts RPC. Browser cookie preferences remain local. Account requests have a Telegram contact path. CONTROL offers a Markdown editor and download when server draft storage is unavailable. Production migrations require the separately approved restore process.

### Protocol 77 production verification
Release source 70b716e72634325e149af0a380be65b1f8e05382 on codex/legal-center-77. [Actions 50692757770](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/50692757770) passed. TypeScript, ESLint, builds, 96/96 local tests, mobile light/dark layouts, offline legal route and synthetic CONTROL/browser privacy checks passed. No physical Android test or live account mutation. [Mobile legal center](docs/screenshots/legal-center-uz.png).

Production deployment IDs recorded on submission and previous rollback candidates respectively. Recheck alias mappings before any rollback as Vercel requested reauthentication on follow-up.
- Client dpl_FTQLuCTbXnmuaQRM1giGayv5KxRw / dpl_6PFh7xJLCt2bpuwT7YQST7DLuFKL
- CONTROL dpl_DT29DFYSVD2acELw9X2ZwqGaTXEY / dpl_EHCdhsyjYsKFVhdinzYaxDkgbQwx
- DEMO dpl_9wCfVAMB3KoYfZTwfZ5r8W2x23pz / dpl_26h8njzW3RJw9meM6zcD36igtvjK

Verified production via Chromium on Client and DEMO at 320px. All 13 documents and both aliases loaded on each. Client signup links and trial notice passed. CONTROL production bundle contains the checklist route. Authenticated CONTROL interactions tested with mocks only. All three domains served standalone manifests, 12 correctly sized PNG icons and workers (/control-sw.js on CONTROL, /sw.js elsewhere). No production migrations. Full RU/EN body translations and legal approval remain pending.

## 1.0.3 Smart Business release candidate
Branch codex/v1.0.3-smart-business from 846fb6c. Display version 1.0.3, internal 1.3.6, Android 22. No production writes. Added personalized shortcuts, expiry and loss handling, Telegram reports and CONTROL switches plus local DEMO previews. VITE_SMART_103 is off on hosted builds until the schema and dispatch path pass approval. Tvx read-only check found 52 migration records, no stock_lots or telegram_accounts. Do not infer migration mapping from timestamps. Local isolated PostgreSQL 17 concurrent writes and PGlite populated upgrade passed. Publication needs Vercel reconnection.

### 1.0.3 verification
Release code 46fd979bebd4a59dadcb81e3ca9ba7da9af971ac on codex/v1.0.3-smart-business. [GitHub Actions 50737301573](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/50737301573) passed all four jobs, including 98 tests, PostgreSQL concurrency, browser beta flows, Android debug and synthetic restore. Supersedes 50736723721, which exposed the stale 77-migration assertion and a Maven Central rate limit. The Actions artifact names still contain the legacy v1.0.0 prefix. Use the run SHA and release.json. Standalone artifact 17410947946. Local TypeScript, ESLint, Deno checks, Client, DEMO and CONTROL builds, Chromium standalone PWA and offline tests and Firefox file test passed. Managed system Chromium blocked file URLs. Firefox verified that scenario. The separate smart-admin and smart-schedule integration tests passed locally. They use fixture authentication with actual SQL and a stub scheduler/HTTP transport respectively. See [activation notes and screenshots](docs/SMART_103.md).

Tvx matches the first 52 migration names. 26 pending, one new for this release. No production writes, live Telegram dispatch, physical Android test, real backup restore or migrations. The three public origins returned HTTP 200 and still reported Client and DEMO 1.0.2 (19), CONTROL 1.0.2.1 (21). Vercel requires reauthentication. Reconfirm active aliases and rollback IDs before preview and promotion. No release date asserted.

## 1.0.4 · Smart AI & Commerce · release candidate only

Branch codex/v1.0.4-smart-ai-commerce from a076d47. Code commits 9fac68b, b344134 and d3c7044a6038dd32e3bb21bd9cab107adea92ae0. Public candidate 1.0.4, internal 1.3.7, Android build 23. Actual public release.json still shows Client 1.0.2, CONTROL 1.0.2.1, DEMO 1.0.2. HTTP 200 on all three home pages. Deployment aliases and rollback IDs need fresh verification after Vercel reconnect. No production write, live Gemini request or physical Android check.

Tvx read-only baseline 52 of 80, 28 pending including two new. Synthetic baseline restore and isolated PostgreSQL concurrency passed, including a race for the last AI request. Local 101/101 tests passed, TypeScript, ESLint, Deno, standard and flag-enabled builds, standalone offline Firefox, both PWA installability checks, DEMO/CONTROL interaction and mocked Edge OCR passed. UZ, RU and EN screenshots under docs/screenshots/smart104. First CI encountered a daily quota notice mismatch. d3c7044 restores the explicit period and extends CI to isolated AAL2 settings, posted sales forecast and simulated provider errors.

Next steps and feature gates in docs/SMART_104.md. Reconnect Vercel, capture current rollback targets and preview default-off builds. Verify the actual backup restore and obtain approval separately before any Tvx migration. No release date assigned.

[GitHub Actions 50756885647](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/50756885647) passed all four jobs on d3c7044 including Android debug and beta flows. [Standalone DEMO artifact](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/50756885647/artifacts/17419286595) uses the historical workflow artifact name.

### 2026-12-21 · 1.0.4 compatible frontend published

Client, CONTROL and DEMO now serve 1.0.4 (internal 1.3.7, build 23). Vercel reconnected. Release source d3c7044a6038dd32e3bb21bd9cab107adea92ae0. Uploaded frontend sources verified by file digest with target-specific Vercel config and release metadata. Include supabase/functions/tovarix-telegram/message.ts for both Client and DEMO builds. Preserve api/control-device.mjs for CONTROL. Preview checks covered public entry, manifest, worker and release metadata. Production uses existing environment configuration.

| Domain prefix | Preview | Production READY | Previous verified alias target |
| --- | --- | --- | --- |
| tovarix-retail-demo | dpl_7kp8NeGhUz4nrDjdVEziHPuqSD4B | dpl_AHiuJ9rvg571PtQmFCZLtvNokMeh | dpl_9wCfVAMB3KoYfZTwfZ5r8W2x23pz |
| tovarix-cloud | dpl_C5kK9K5jX9GtUb7Aasj6S4rFKyiX | dpl_8JccwViFS18hZs4ZWDbLWKmgqres | dpl_FTQLuCTbXnmuaQRM1giGayv5KxRw |
| tovarix-cloud-control | dpl_8HNngKhNSrCJGag91RX2AuCTHZM3 | dpl_3whc1ueLMWWqJEk1KbCXKcXsHqC3 | dpl_DT29DFYSVD2acELw9X2ZwqGaTXEY |

Post-deploy checks passed on all three aliases. Chromium mobile checked both PWAs for manifest identity, icon dimensions/MIME, installability and offline reload (CONTROL returns the private no-store offline fallback). Public DEMO passed draft editing and discounts without Supabase or Gemini traffic. No authenticated user mutations, migrations, Edge deployment, live Gemini call or physical device test. New server capabilities remain gated.

## CONTROL 1.0.4 · paid subscription correction · build 24

Branch codex/control-paid-term-fix at 7b4abe5c0b2b815ab4f9d903a42e98304a3b699b. Tvx migration list confirmed 52. No production SQL write or account operation. Existing AAL2 control_platform grant-plan accepts a replacement plan. The previous frontend rejected it before making a request. The paid-to-paid admin editor now keeps the exact server timestamp unless explicitly extended. An activated payment links to the current subscription without modifying or activating the receipt again. Leave the different-plan payment guard in place because activation alone resets the paid period on this schema.

Local TypeScript, ESLint, CONTROL build, seven targeted tests, 320–1440px layout fixture and mobile paid-term.mjs passed. Synthetic AAL2 test posts a PLUS payment, switches to STANDARD, reloads and verifies the same end timestamp and one audited grant. Run with TOVARIX_CHROMIUM=/usr/bin/chromium node --test tests/integration/paid-term.mjs. Preview dpl_51fFwuY8sJwf7mzwYfNLjuExkvRR.

Production dpl_Ff2D3KLDrnv8TNoZm4KSCk4ePW8i READY, rollback dpl_3whc1ueLMWWqJEk1KbCXKcXsHqC3. Verified public build 24, login screen, standalone Chromium installability, icons and offline fallback. GitHub Actions 50780657088 web, beta flows and restore passed. First Android debug job hit dependency download HTTP 429 and was retried. No Android, Client or DEMO deployment.
Retry succeeded. All four jobs passed on 7b4abe5. Live CONTROL bundle includes the edit link and the new no-charge notice.

## CONTROL 1.0.4 · build 25 · explicit paid expiry

Branch codex/control-custom-expiry, source d0fa0feceb7ba2f291e47cef66de243a64ec71c3. The build 24 UI still rejected earlier dates. The editor now shows a warning and requires an explicit shortening action while retaining AAL2, a reason, reread checks and audit. No billing adjustment or refund is issued. The existing five-year ceiling and future-only rule remain. No database changes. The wallet migration caveat in KNOWN_ISSUES.md still applies.

Local TypeScript, lint, CONTROL build and layout checks on seven widths passed. On a synthetic AAL2 shop using Tvx baseline SQL, UZ STANDARD expiring 18 Jan 2027 17:48 → PREMIUM expiring 25 Dec 2026 23:59:59 Tashkent passed, including cancel, confirm and reload. The permanent tests use relative dates. Preview dpl_C9DrpgVD3p4Etrcikig3hUH41ySP verified entry, release metadata, manifest, worker and no-store headers.

GitHub Actions 50846587695 passed all four jobs. Production dpl_GfGt9nU3QfaPoknpMxHZmPcV8qHy READY. Rollback dpl_Ff2D3KLDrnv8TNoZm4KSCk4ePW8i. Verified release.json, new action in public JS, login page, PWA icons, installability and offline fallback. No live account or subscription was modified.

## Smart Retail 1.0.5 · build 26
Branch codex/v1.0.5-smart-retail. Source b98a5deaf871e436355a62508574c2928d9ad3cf includes the printer accessibility fix after CI 50852262675. Preview checks returned 200 on root, release.json and manifests for Client, CONTROL and DEMO. Local PostgreSQL 17 concurrency, synthetic restore, populated 80 → 81 upgrade with receipt replay and AAL2 feature controls, TypeScript, ESLint, builds, mobile import, XLSX round trip, price confirmation, 58 mm print layout, PWA and offline retry passed. Tvx read-only snapshot 52 applied out of 81, 29 pending. Production migration not authorized. Next steps and device limitations in docs/SMART_105.md.

GitHub Actions 50853003821 passed all four jobs including 104 unit/SQL tests, real disposable PostgreSQL concurrency, Deno, browser workflows, Android debug and synthetic restore. 2026-12-21 production frontend rollout READY. Public Chromium checks passed Client and CONTROL installability, icon MIME and dimensions, offline behavior and CONTROL cache isolation. Production DEMO passed synthetic XLSX, CSV, pricing, sale, print layout and isolation checks.
- Client dpl_GMYywuPoDXrrJqkRxXN9f9xgWYny, rollback dpl_8JccwViFS18hZs4ZWDbLWKmgqres
- CONTROL dpl_8beYJXheVeYVFUyGeua3ZXDecTf7, rollback dpl_GfGt9nU3QfaPoknpMxHZmPcV8qHy
- DEMO dpl_Ai4tHWxuEwZz4oXXKC8RLy6BoMEn, rollback dpl_AHiuJ9rvg571PtQmFCZLtvNokMeh

## AI P0 candidate following 1.0.5 build 26
Based on f59b7d8. Client release.json already advertises build 26. No AI release, Tvx migration, tariff, credential or customer data change. The 21 December window (16:51–16:55 UTC) has three Edge POST 200 logs and one saved turn. The runtime logs do not identify the other two terminal events. The deployed provider omitted finish checks, silently truncated text, and reported generic SSE failures after ai_context had already charged usage.

Local checks covered disposable PostgreSQL concurrent last-slot allocation and duplicate completion, PGlite on the first 52 and full 82 migrations, tenant permissions, a stalled loopback HTTP stream, 24 synthetic Edge cases, Chromium preview/retry/reload, and Retail 105 import/printing. The first suite run failed the 81-file assertion. Both catalog tests passed after updating it to 82 and checking anonymous access to the new RPCs.

Release remains blocked on live Gemini verification and the existing Tvx restore and migration gates. Use tests/integration/ai-live.mjs only with a test provider key. Verify the complete authenticated chain on staging. Drain the old Edge before switching to the new quota RPCs. Keep SMART_AI_104 and catalog write capabilities off until their own migrations and access checks pass. The 52-migration test is a compatibility test only. Applying 82 out of sequence would conflict with the intervening ai_user_window migration. Do not run the backlog as part of an AI hotfix without review.

## 2026-12-22 · AI parity hotfix on 1.0.5
Branch codex/client-smart-parity from a5908e7 (codex/p0-ai). Verified source 5de29ad33cf7047fce22234afd8f265cc9fff8e5. CI 51003559121 passed four jobs including 108 tests, disposable PostgreSQL, Deno, beta flows, builds and Android debug. After a plist high finding on 51003172432 the new lockfile audited clean. Locally tested the baseline week report with sale, refund, permission rejection and unchanged usage. The synthetic AI matrix exercised FREE, START, STANDARD, PLUS, PRO and PREMIUM. Gemini provider transport tests were synthetic. Tvx had four saved Gemini responses with output tokens over the preceding week. No live prompt sent. Physical Android not tested.

Published Client build 27 dpl_BguhZwUTFkahNnBcfVsurEhkCxC6 (rollback dpl_GMYywuPoDXrrJqkRxXN9f9xgWYny) and DEMO build 27 dpl_2fJjHP2uuj75KFppUTb33BmFZiEb (rollback dpl_Ai4tHWxuEwZz4oXXKC8RLy6BoMEn). CONTROL unchanged at 26. Client Chromium persistent profile transitioned from 26 to 27 with a synthetic pending IndexedDB entry, local storage and changed shell cache. Public installability, icons and offline reload passed.

Tvx remains at 52 of 82 migrations, 30 pending. No production Edge deployment, migration or manual allowance adjustment. Do not apply 82 standalone. Follow docs/SMART_104.md before enabling the smart flags. Full server parity and live failed-request accounting remain unresolved.
Public DEMO on build 27 passed preview warning, mock drafts, promotion calculator, network isolation, CSV/XLSX, retail pricing and receipt layout.

## 2026-12-23 · Retail Organic design candidate · Client build 28
Owner selected Retail Organic and approved five user-selectable themes (green, blue, red, gray, black) and requested publication without a separate Codex task. Branch dot/retail-organic-theme based on verified deployed build 27 source plus status b9bf105. Existing Client production dpl_BguhZwUTFkahNnBcfVsurEhkCxC6 is the rollback target; CONTROL and DEMO public aliases are unchanged. No schema, Auth, billing, provider, tariff, customer data, API or offline queue changes. Retains existing navigation/permissions, live computed metrics, optional system/light/dark and reduced motion. New palette is device-local. Client display version remains 1.0.5, build 28. Initial local typecheck, lint, web build and 110 tests passed. CI and preview verification required before Client promotion. Browser binary was absent in the first local run.

## 2026-12-23 · Client accessibility candidate · build 29
Owner requested that color choices live in Settings → Appearance only, with comfortable use across ages, and fixes for the mobile AI screen clipping its own content. Candidate removes dashboard picker, adds text-labeled larger color choices, readable palette boundaries and navigation, simplifies the AI tools panel, distinguishes server availability from plan/permission locks and leaves the composer in normal page flow. Existing AI gating, data, sales/queue and permissions remain unchanged. Existing independent screen mode and reduced motion are retained. Client release metadata only: 1.0.5 build 29, rollback to released Client build 28 (dpl_9CCeQfwU1nVrMFZ3WY7uWBaWAfBW). No CONTROL or database deployment. Browser integration assertions updated; physical device, hosted browser, server migration/extended AI availability remain unverified and must not be implied.

Build 28 was promoted on 2026-12-23 from commit e7545196e01b48baf91e88a6cb41ab5c5619b8d0; CI 51313353989 passed all four jobs. For build 29, independent reviewer added keyboard focus contrast in the drawer, 48 px controls, larger motion label, and three-language/four-width and server-gated AI geometry regressions. Final local typecheck, lint, build, and 110/110 automated tests passed. Chromium unavailable locally; require browser CI before publishing. Android versionCode 29 is build metadata only, not an Android release. Tvx read-only count remains 52, no live schema changes.

## 2026-12-25 · Integrated retail release candidate (not deployed)
The five changes were reviewed together against the retail-accessibility baseline: checkout receipts, analytics, employee accounts, mobile ledger/finance layout and shared themes. Employee breakdowns now show authorized display names or localized fallback labels rather than technical IDs. The disposable CI workflow now includes Chromium checks of all five client palettes, electronic/paired-USB receipts, scoped report visualizations, and customer/finance screens at narrow widths and large text.

Release gate: run the complete disposable GoTrue/PostgREST workflow and restore rehearsal, then follow docs/STAFF-ACCOUNTS.md for migration 83, the restricted staff-account function and post-deployment verification before enabling employee onboarding. A frontend with the server flag off is not a complete release of employee account creation. Browser receipt tests simulate USB; no physical printer, fiscal receipt certification, real Android hardware, production account, sale or database change is claimed.


## 2026-12-26 · Night UX candidate (not deployed)
Based on acd69082; 6 parallel agents, 20 new workflow features plus mobile warehouse priority, plan presentation, and sync status. Completed integrated TypeScript, ESLint, both local builds, 175/175 full tests before the final presentation changes, 43/43 final targeted tests, and synthetic browser workflows. More details and limits in docs/NIGHT_UPGRADE_REPORT.md and docs/TARIFF_MATRIX_NIGHT.md. Owner explicitly prohibited publication. No live data, billing, AI provider, production schema or deployment changes.

### 2026-12-26 · 3D PLUS / printer follow-up (not deployed)
Owner selected PLUS+PRO+PREMIUM. Additive migration 85 staged locally only (5/20/20 slots, 100 global, 5 MiB each); private Storage and role checks retained. Device chooser/search/test and system-print fallback added; physical Android/POS/printer not verified. Full 193/193 tests, TS, lint, both builds and focused 3D/printer/browser regressions passed. No published version or live changes. See docs/HARDWARE_3D_FOLLOWUP.md.

### 2026-12-26 — Essential shop workflows
Four additional workflows merged and target-tested. Owner approved release at 01:01 UZT; publication gated on aggregate tests and hosted configuration validation. Default GitHub branch now contains an independent backup setup; do not replace it. Separate release source branch from dot/pro-product-3d.

## Quality revision candidate · 2026-12-26
Separate test candidate derived from released CLIENT30/CONTROL27 source `6ae3de2` (not backup-only main). CLIENT31 / CONTROL28 candidate metadata. Post-release user report of inaccessible sections led to localized scope-safe read/retry, navigation, field and POS fixes, explicit status of rollout-disabled features, financial partial-return safety, and old-tab PWA asset recovery. No production authorization or rollout yet. See docs/revision/REPORT.md and docs/revision/ROLLOUT_FLAGS.md. Real encrypted restore and physical printer are still unverified.

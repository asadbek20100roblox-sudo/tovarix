# Changelog

## 2026-12-26 · Night UX candidate (not released)

- CONTROL and CLIENT: ten practical local or authorized-workflow features each, professional light/dark styling, accessibility and regression fixes.
- Optional warehouse-first mobile layout, truthful six-plan comparison, explicit local sale synchronization status, larger disclosure controls and localized units.
- Subsequent local candidate adds PLUS 3D via additive migration 85 (5 slots; PRO/PREMIUM 20 retained), improved model validation and printer selection/test/fallback. No production migration, tariff change or deployment. See [night verification](docs/NIGHT_UPGRADE_REPORT.md) and [hardware/3D](docs/HARDWARE_3D_FOLLOWUP.md).

## 1.3.0 · Smart Business · compatibility release

- Client adds a scoped notification sheet, release history, optional update deferral and desktop plan comparison. Updated Uzbek AI prompts and service error feedback.
- CONTROL adds announcement review with account count and confirmation, AI quota display and a health summary.
- Migration 72 and owner planning views are for isolated testing only. Do not enable on the current production database.
- Preserves v1.2.2 PWA identities, assets, pending sales and subscription terms.

## 1.2.2

- Distinct Client and CONTROL install icons with versioned assets and offline checks.

## 1.0.0 candidate

- Carries forward the reviewed Smart POS, Inventory, Barcode, Receipts and CONTROL release work, the CONTROL MFA recovery and mobile navigation fixes, and CODE 76 behavior already present in the app.
- Adds an unpublished legal index in Uzbek Latin, Russian and English. CONTROL keeps translated documents as audited draft revisions.
- Adds browser choices and authenticated account privacy settings with consent history, account export, deletion requests and AAL2 review in CONTROL.
- Prepares `20261212100000_privacy_account.sql`. Production rollout remains gated by verified working-database restoration and owner sign-off.

[Release operations](docs/V1.0.0-RELEASE.md) · [Compliance coverage](docs/COMPLIANCE_MATRIX.md)

## 1.0.1 · Retail & Automation · build 17
- Single internal toolbar, device appearance, language and settings sections, pending operation logout confirmation, role-aware shortcuts and release history.
- Unit selection, SKU, localized product matching, duplication without unique codes, markup and margin, price per unit on labels. Local shop presets suggest units and label sizes. Additional shop types use the existing server category "other".
- Measured POS dialog, kg tare presets, amount targeting, cash tender, change and shortfall. Optional EAN-13 scale mask with checksum and explicit confirmation. Preview accounts for cumulative line rounding.
- CONTROL version in diagnostics. Authentication and PWA identity unchanged.
- Local only, pending review and approval — migration 73 for additional fractional units, private price rules, unit snapshots, price audit and Telegram authorization. Telegram Edge retry requires that RPC. No automatic campaign activation.

## 1.0.2 · build 18
Compatible Client subscription summary and application review. CONTROL displays business IDs, confirms financial changes with more context and prevents accidental paid term shortening in the legacy grant form. Client and CONTROL retain original PWA identities. Isolated migration and gated interfaces cover paid and bonus funds, adjustments, top-up inbox, self-service purchases, consent, plan conversion, suspension, gifts, Trial and refunds.

### 1.0.2 · build 19
- Fixed the unit settings shortcut. Added personal shop units, recent branch favorites by sales volume and three label templates.
- CONTROL supports exact shop UUID lookup and checks the current term before manual verification and activation.
- Isolated schema tests cover owner pricing, checkout snapshots, reversals and operator privacy. Wallet and retail policies remain disabled in hosted builds.

### 1.0.2.1 · CONTROL only
- Compact header and accordion sidebar with profile, preferences and logout. Dashboard plan distribution and weekly registration comparison.
- Account sheet, ID copy, scoped selection, activity, filters, shop drilldown, independent suspension and session actions. Native dialog elements replace browser prompts in CONTROL workflows.
- Gated directory and summary migration, isolated tests and synthetic screenshots. No billing, PWA identity or Client deployment changes.

### CONTROL 1.0.2.1 · build 21
- Reject empty and mismatched action responses. Separate neutral session feedback from verified status changes.
- Prepared checked server receipts, atomic archive, restore and test-only purge, plus mobile reload tests. These require the updated migration 76 and VITE_CONTROL_DIRECTORY_76=1.

## 1.0.3 Smart Business · release candidate
- Personal quick action order and favorites scoped to the active workspace, plus an isolated retail demo.
- Batch provenance, FEFO visibility, expiry reminders and confirmed stock losses using migration 20261222090000.
- Telegram opt-in categories, schedules, aggregate reports and test requests. AAL2 controls and aggregate diagnostics.
- See docs/SMART_103.md for deployment gates, existing-schema behavior and report definitions.

## 1.0.4 Smart AI & Commerce · compatible frontend published 2026-12-21

Added scheduled percentage and fixed discounts alongside 2+1, pricing suggestions for creation and editing, shared AI quotas, CONTROL configuration and diagnostics, forecast and advisor modes, editable product and invoice photo drafts and a synthetic DEMO. Corrected the distinction between weekly and daily quota notices. Deployment gates are documented in docs/SMART_104.md.

## CONTROL 1.0.4 · build 24

An administrator can correct an active paid plan without entering a new expiration date. Activated payment requests link to the subscription editor. A new payment for a different plan must still be reviewed separately. No automatic debits or refunds.

## CONTROL 1.0.4 · build 25

Allow an administrator to set an earlier future end date for active paid access, with a dedicated confirmation showing the shop, old and new terms and no automatic refund. A blank date on a paid-to-paid switch retains the original expiry. The date is interpreted as 23:59:59 Asia/Tashkent.

## 1.0.5 Smart Retail · build 26
- Branch XLSX export, template, CSV/XLSX validation and synthetic DEMO import and bulk pricing.
- Saved device profiles, receipt logo and contacts, 58/80 mm print dialog, optional printing after confirmation, change and reprinting.
- Staged migration and provider interfaces for plan gates, price batches, GS1 serial claims, receipt branding, mixed settlement and returns, CONTROL diagnostics and toggles.
- No production database changes or live merchant connections.

## Unreleased · AI completion and chat recovery
- Reserve shop and pilot allowances until history commits, with expiration, replay protection and separate global cost controls.
- Check Gemini termination and SSE errors, increase input and output capacity, restore the current chat on reload, and offer retries.
- Recognize Uzbek and Russian demo requests in chat and open the local review list before any catalog write.

## 1.0.5 build 27 · Client and DEMO
- Added plan and server availability to TOVARIX AI with routes to both existing review flows when enabled. Added on-demand weekly comparison from the authenticated shop RPC.
- Clarified simulated capabilities in DEMO, protected unsent prompts and scans during shell updates, and retained the legacy Edge input bound.
- Updated the Capacitor plist dependency after the npm audit finding. No tariff, subscription, trial, billing or production schema changes.

### 2026-12-26 — Essential workflows (CLIENT build 30 / CONTROL build 27 candidate)
- Integrated exact receipt lookup/export, replenishment checklist, purchase workbench and cash counting, in addition to the night UI, tariff, 3D and printer improvements. No automatic purchases, cash submits or inventory changes.

## Next candidate — 2026-12-26 quality revision
- CLIENT/CONTROL navigation, accessible empty/error states, scoped results and retries, menu/section refinements.
- Prevent incomplete partial credit returns from becoming full returns; validate reconciliation report and retain request on ambiguity.
- Preserve purchase draft amounts, stock form/pack editor input and authorization boundaries; localize audit detail.
- Protect AI drafts and update/reload workflow, contain failed dynamic sections, preserve one previous public static shell.
- No new production flags, financial/tariff rules, schema writes or release.

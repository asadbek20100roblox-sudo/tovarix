# TOVARIX Smart Business 1.0.3

## Build and activation

Client, DEMO and CONTROL use public 1.0.3, internal 1.3.6 and build 22. The release date stays null until publication. Build Client with npm run build, CONTROL with npm run build:control and DEMO with VITE_DEMO_ONLY=1 npm run build using vercel.demo.json. Keep existing origins, Auth configuration, manifest IDs, service workers and storage. Check previous aliases and store their deployment IDs before promotion. Do not publish over newer sources.

Without VITE_SMART_103 the hosted client gets personalized shortcuts subject to current permissions and capabilities. Count requires the existing stocktake RPC and VITE_RETAIL_SCHEMA_67. DEMO simulates stock and expenses locally and previews Telegram text without a network request. Only the synthetic demo has sample batches. The label shortcut needs the web label studio. DEMO scanning accepts a keyboard scanner. Do not treat the preview as an actual delivery.

Tvx read-only inventory on 2026-12-21 matched 52 of 78 repository migrations by exact name, with 26 pending including 20261222090000_smart_business. Never apply this last migration alone to the 52 baseline. First verify an encrypted production backup by restoring it in an isolated environment. Reconcile the migration plan by name, rehearse upgrade, compare financial totals, stocks and RLS, and obtain separate owner approval. The disposable Docker drill covers synthetic data only. Do not connect another project.

After approval, test in the restored clone with VITE_SMART_103=1 for both apps. The two server flags default to false. Enable the corresponding feature through CONTROL → Funksiya holati using a live AAL2 super administrator. Flag changes are audited. Disabling Smart Expiry preserves existing FEFO allocations, returns and legacy intake. Do not roll back physical inventory by deleting rows. To suspend delivery stop the scheduler, switch off reports and inspect outstanding work. An accepted provider request cannot be recalled.

## Batches

The identity is business, product, label and expiry. Production date and supplier text follow that identity through inter-store transfers. Reuse with inconsistent metadata is rejected. Existing receipt UUIDs and aggregate stock locks remain in use. Quantities have three digits for physical measures and integer base units for counts. Registered unexpired lots sell by earliest date. Legacy untracked stock retains the previous behavior. The expiry date itself remains valid in Asia/Tashkent. The bell groups the nearest 30, 7, 3, 1, today and expired thresholds. Discounts of 10, 20 or 30 percent are suggestions only.

Only owners can confirm the write-off of the entire expired balance of a lot. Stale quantities fail. The transaction records the actor, timestamp, request, quantity and estimated cost loss using the current product cost, rounded to UZS. Unknown cost stays unknown. History shows the latest 50 events. This estimate does not create an expense or modify a past receipt. Review consistency for very large lot lists before broad rollout.

## Telegram

Use the existing tovarix-telegram function. Set TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET and TELEGRAM_DISPATCH_SECRET only in Supabase → Tvx → Edge Functions → Secrets. Use independent random secrets. Follow docs/ULTIMATE-UPGRADE-REPORT.md for the private Telegram webhook. Pair through a private /start command with the 10-minute single-use code. Linking clears delivery consent. Choose categories and save to opt in. Test sends are explicit, limited to one per five-minute bucket and bypass quiet hours. The UI acknowledges queue submission only. The queue checks owner, chat, current permission and category before delivery. Rebinding invalidates previous pending messages. Ambiguous attempts are not automatically repeated.

After consent and verification configure a trusted scheduler to POST to /functions/v1/tovarix-telegram/dispatch every minute with the X-Tovarix-Dispatch-Secret header, using secret storage. Never expose it to the browser, a public URL, logs or git. Test with a dedicated bot and isolated chat first. Keep scheduling disabled until the owner authorizes the database rollout. Each call claims up to ten pending deliveries with row locks. Review backlog and uncertain deliveries in CONTROL. Provider outages can delay a report. The current dispatch computes reports due on the current Tashkent date and does not backfill missed days.

Daily reports cover yesterday. Monday covers the previous Monday through Sunday. Day one covers the prior calendar month. Sales use the original sale date, exclude full reversals and deduct partial returns known when the report runs. Average ticket uses net sales and receipt count. Profit is revenue less known sold cost and recorded period expenses. Any incomplete cost history yields an unavailable amount. Customer debt is the outstanding balance when generated, excluding supplier debts. Expiry notices run at the selected time and low stock on threshold crossings. Review privacy notices and retention for bot identifiers, merchant metrics and queued messages before activation.

## Checks

Use npm test, npm run typecheck, npm run lint, deno check supabase/functions/*/index.ts and npm run test:postgres against an empty disposable PostgreSQL instance. Run tests/integration/smart103.mjs after building and tests/integration/smart-admin.mjs on its own with Playwright. The latter uses real migrated SQL with fixture authentication and transport. Run scripts/restore-drill.sh with and without --tvx-baseline. Never pass a live database URL to a test.

### Optional scheduler on existing infrastructure

Use one dispatch scheduler only. scripts/smart-report-schedule.sql is a separate opt-in template for existing pg_cron, pg_net and Vault installations. No extension is installed by it. Confirm the target is Tvx and that the scheduler role alone can read the relevant secret and network queue. Configure Vault tovarix_dispatch_secret through the dashboard. Only after separate authorization and bot testing, set the session variable tovarix.scheduler_approved to the verified Tvx project reference for the setup transaction. The guard is an operator interlock, not an identity check. The named job skips dispatch while reports are disabled or no account is connected. Unschedule tovarix-smart-dispatch before changing providers. No production scheduler was created.

### Mobile screenshots

[Actions](screenshots/smart103/actions-light.png) · [Dark](screenshots/smart103/actions-dark.png) · [Lots](screenshots/smart103/lots.png) · [Report preview](screenshots/smart103/report.png)

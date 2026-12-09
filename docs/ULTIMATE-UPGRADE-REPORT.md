# TOVARIX 0.8.0-rc.1 implementation and verification

The release candidate builds on the 0.7.0 cloud baseline. Its target is Tvx `zocckgjhgzaxzqoggjfe`. The current live versions remain the previously verified 0.7.0 Web and CONTROL deployments.

| System | Implemented in this candidate | Remaining work |
| --- | --- | --- |
| Finance and offline POS | Rejected sale correction with atomic replacement, customer credit limits, loyalty earnings and discounts for paid cash/card sales, refund proportional adjustments, tenant-scoped notes and groups | Earning from later debt repayments and expanded customer purchase history |
| Purchasing and stock | Supplier orders, partial receipts, exact UZS cost allocation, batch intake, expiry, FEFO, restocking on returns and batch-preserving transfers | Manual lot selection and batch-aware stocktake/disposal, branch thresholds, barcode aliases and variants |
| Catalog and receipts | CSV/XLSX mapping and validation, atomic import with duplicate policies and safe replay, richer non-fiscal receipt, existing camera/HID paths | Product images/private Storage, validated native printer and drawer adapters |
| Reporting | Date presets and custom date ranges, comparable prior period, average receipt, CSV/XLSX summaries, branch comparison and permission-aware profit | Dedicated branch filtration and drilldown for all metrics |
| AI | Period-aware context and freshness, per-user rate cap layered over existing budgets | Live Gemini, new structured product drafts, richer pricing/inventory models and forecast acceptance |
| Telegram | Owner pairing, preferences, quiet hours, daily and weekly totals, stock/debt/discount/refund/shift events, delivery counters in CONTROL | Live delivery, overdue reminders, customer consent and receipt delivery |
| UX, onboarding and subscriptions | Localized changes to existing mobile layouts and themes, server-backed onboarding checklist and isolated demo entry | Full redesign and device profiling, additional employee approvals and alerts, automated renewal reminders and grace policies |
| CONTROL | Read-only integration health under AAL2 and existing audit-backed operations | Verified hosted backup status and operational monitoring integration |

The 50 hosted migration names were read again and matched the first 50 repository filenames in exact order. Tvx assigned different server timestamps. The preflight resolves exact filename stems, rejects duplicate and out-of-order histories and reports aliases. It cannot verify historical SQL checksums. Nine migrations are pending.

| Local migration | Change |
| --- | --- |
| `20261208190000_ai_rate_and_period` | User request window and period context |
| `20261208190100_telegram_notifications` | Pairing, preferences and delivery queue |
| `20261208190200_catalog_import` | Atomic catalog import and replay |
| `20261208190300_customer_credit_profiles` | Customer profiles and debt opening limit |
| `20261208190400_inventory_lots` | Lot intake, FEFO, restocking and transfer |
| `20261208190500_loyalty_checkout` | Loyalty configuration and sale/refund accounting |
| `20261208190600_control_integration_health` | Operational counters |
| `20261209090000_purchase_orders` | Supplier orders and receipts |
| `20261209090100_onboarding_progress` | Main workflow progress |

## Telegram configuration and acceptance

In the approved Tvx Edge Function secrets, set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` and `TELEGRAM_DISPATCH_SECRET`. Use two distinct random secrets of at least 32 characters. Deploy `tovarix-telegram` with gateway JWT verification disabled because Telegram calls it without a Supabase JWT. The handler authenticates the provider secret before parsing. Register `https://zocckgjhgzaxzqoggjfe.supabase.co/functions/v1/tovarix-telegram` with Bot API `setWebhook` and its matching `secret_token`. Store the dispatch secret in the approved scheduler and POST to the same endpoint plus `/dispatch` every five minutes with `X-Tovarix-Dispatch-Secret`. Use a private test bot and chat before enabling any owner delivery. Review uncertain deliveries manually to avoid duplicate sends. Account linking, duplicate updates and single dispatch claims passed in local tests. Hosted delivery has no evidence.

## Equipment

| Feature | Web/PWA | Android |
| --- | --- | --- |
| Camera, EAN/UPC/Code 128/QR/Data Matrix | ZXing in secure context, user opens scanner | Camera permission declared, physical devices untested |
| Hardware barcode scanner | Keyboard emulation when OS exposes HID | Same when keyboard device is supported |
| 58/80 mm | Browser print layout, select paper width in printer driver | WebView/device print flow requires acceptance |
| Direct Bluetooth/USB or cash drawer | No certified adapter | No tested native adapter |

The debug APK is a test artifact. Its build does not verify a printer or fiscal issuance.

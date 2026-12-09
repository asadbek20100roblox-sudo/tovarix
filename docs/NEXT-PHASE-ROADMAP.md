# TOVARIX · Next development phase

This roadmap reuses the current React, PostgreSQL and Supabase architecture. Start the broad v0.9 feature work only after the release gate is GO and the roadmap has separate approval. Estimates are engineering effort for one contributor and exclude vendor reviews or hardware procurement.

## P0 · Safe pilot and existing modules

| Work | Existing foundation | Dependencies, effort and risk |
| --- | --- | --- |
| Hosted pilot | CONTROL invitations, instant Preview signup, RLS, MFA and release scripts | Verified ADMIN63, isolated Auth, CAPTCHA and SMTP settings, backup restore and exact redirects. 3–5 days once access is available. High identity and data risk. |
| Smart POS transaction integrity | POS with mixed tender, check-level discounts, favorites, shifts, checkout and return RPCs, durable offline replay | Hosted two-register rehearsal, cashier roles, stock and request locks. 3–5 days. High financial risk. Treat cancellation as an audited reversal, including shift reconciliation. |
| Smart Inventory and discrepancies | Per-branch balance, purchases, stock adjustments, stocktakes, transfers, lots and expiry | Reconcile accounting and expiry history and certify migration order and retry semantics before adding event types. 3–5 days. High data integrity risk. |
| Profit and reports | Server reports preserve return COGS and role boundaries | Use canonical report aggregates for branch Dashboard and reconcile at the Tashkent date boundary. 2–4 days. High risk of presenting misleading totals or restricted cost. |
| PWA and Android pilot | Capacitor debug build, PWA worker and IndexedDB queue | Device restart and network interruption tests on a low-memory Android, installation and update tests. 2–3 days. High offline risk. |

## P1 · Retail workflow depth

| Work | Existing foundation | Dependencies, effort and risk |
| --- | --- | --- |
| POS checkout and shifts | Draft request queue, POS favorites and server-side shifts | Named carts by cashier/register, line discounts with deterministic allocation, deposit and withdrawal ledger and indexed sales history. 7–12 days. High money and authorization risk. Use separate append-only movements and audited replay IDs. |
| Inventory catalogue and Excel | Products, price and unit fields, imports, Excel export and stock views | Archive rather than hard-delete sold SKUs, indexed server search and page cursors, configurable minimums, auditable price history and bulk edits. 6–10 days. Medium-high risk of catalogue or historical data loss. |
| Smart Barcode | ZXing camera, exact scan-field lookup, generated Code 128 and label printing | Verify camera symbologies and Android hardware independently, add stock-entry scanning and deliberate de-bounce. 3–5 days. Medium device fragmentation risk. |
| Smart Receipts | Receipt preview, reprint and browser layouts for 58/80 mm | Persist branch print preferences and a versioned receipt snapshot, add electronic receipt sharing and PDF, test physical paper margins. 5–8 days. Medium privacy/compatibility risk. Fiscal receipts need a separate approved integration. |
| Staff, branches and customer records | Role and branch checks, scoped staff, customer profiles and purchase history | Device handoffs, least-privilege role matrix, controlled cashier permissions and lifecycle audits. 4–7 days. High access-control risk. |
| Purchases, suppliers and outstanding balances | Existing purchase orders, receipts and supplier entities, partial settlements and debt module | Certify split receiving and linked supplier settlements. Functional changes to the debt notebook are out of scope. 3–5 days for integration tests and shared contracts. High financial reconciliation risk. |

## P2 · Provider integrations and optional hardware

| Work | Existing foundation | Dependencies, effort and risk |
| --- | --- | --- |
| Bluetooth and USB printing | Browser print and hardware interfaces | Add a bounded ESC/POS adapter per transport only after testing models and permissions on Android/Capacitor. Keep browser print as the fallback. 5–10 days. High platform and encoding risk. |
| Telegram notifications | Pairing, deduplication and dispatch backed by SQL | Approved bot, protected webhook, tenant rate limits and delivery/unsubscribe rehearsal. 3–5 days. Medium privacy and provider risk. |
| Gemini | Authorized Edge chat, provider history and budget controls | Repeat tenant-scoped pilot with the reviewed migration set and limits. 3–5 days. High data privacy and cost risk. |
| Loyalty and customer base | Existing points, redemption, credit profiles and discounts | Validate trial/plan boundaries, reversals and clear opt-in before marketing features. 3–6 days. Medium-high correctness/privacy risk. |

Implement financial changes behind new, explicitly authorized RPCs. Use exact NUMERIC quantities and integer UZS, a durable request ID for each operation, and a tenant/role check before replay. Preserve the existing sale and payment records. Coordinate cross-branch stock locks deterministically. Reconcile pending offline intents before any schema cutover. Validate backup and restore, then run PostgreSQL concurrency, cross-tenant tests and a hosted browser rehearsal before a promotion.

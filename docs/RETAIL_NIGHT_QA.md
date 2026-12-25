# Retail workflow candidate (2026-12-25)

Scope: the existing CLIENT retail workflows only; this candidate does not change deployment, pricing formulas, POS cart/checkout arithmetic, role checks, tariffs, server migrations, fiscal claims, or other stores. All UI labels are provided in Uzbek Latin, Russian and English.

1. Cash tender: cashiers can replace or accumulate received notes, clear the input, or use the exact due amount. Existing received-cash field and due/shortfall/change calculation remain in place; increment arithmetic cannot exceed the existing 15-digit entry limit. Mode lives in memory, not a new account preference.
2. Quantity calculator: one button fills the available **net** stock (clears tare, switches out of money mode) and retains existing rounding/validation. Invalid amount or insufficient stock are explained inline. No sale is submitted by filling the field.
3. Bulk price editing: multilingual transliteration search; Select visible adds only visible items until the existing 500-row limit; hidden selections are explicitly counted, can be cleared, and remain included in confirmation. Impact summary reports increase/decrease/unchanged and below-cost counts, not estimated profit. Server request still uses the same retail_prices RPC and optimistic price/cost checks. The submission ref prevents a duplicate concurrent request, and editable controls are disabled during submission. Existing feature and owner gates remain.
4. Product batch panel: chronological expiry list, per-product All / Within 7 days / Expired filters, actual returned count and explicit refresh. A failed read is separate from intake errors and clears on successful refresh; only the latest read can win. Server returns at most 100 nonempty batches; the UI does not represent that capped result as a complete inventory. Existing intake operation identity and RPC arguments remain unchanged, with a synchronous submission lock in the form.

Files: src/RetailPOS.tsx, src/RetailPrices.tsx, src/InventoryLots.tsx, new src/retail-workflow.ts and src/retail-workflow.css. New scoped styles preserve the current palette tokens and existing application shell.

Synthetic checks:
- node --experimental-strip-types --test tests/retail-workflow.test.mjs: 4/4 passed after expected missing-implementation failure.
- TOVARIX_CHROMIUM=/tmp/chromium node --test tests/integration/retail-workflow.mjs: fixture intercepts all external requests; the first baseline browser test proved missing explicit insufficient-stock and refresh controls. Initial green run suffered concurrent renderer crashes/ERR_ABORTED. Batch scenario passed failed read, refresh, chronological order and week filter before the renderer crashed. Sequential aggregate rerun is still required; do not treat that run as a pass.
- Optional synthetic mobile screenshots: TVX_RETAIL_SHOTS=/tmp/retail-shots on the browser command. Fixture exercises all three languages, light/dark, 320–1440 px, doubled text and Escape. Complete browser result pending.
- No physical Android, USB printer, live checkout, inventory write, real retail-price update or production tested.

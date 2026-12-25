# Retail/warehouse follow-up — 26 December 2026

All interactions below used local Chromium against synthetic fixture data or isolated PGlite migrated SQL. No production accounts, financial rows, device, AI calls, schema edits or network-provider calls were used.

## Reproduced defects and corrections

| Area | Before (red regression) | After |
|---|---|---|
| POS weighted quantity | Enter 1.125 kg gross and 0.125 tare; tap the already-selected **By quantity** button. Inputs reset to blank. `retail-red.log` | Already-selected mode is a no-op; actual mode switches preserve existing deliberate reset behavior. Existing stock check, use remaining stock, tender addition/replacement and clear pass. |
| Smart purchases draft | Accept suggestion containing product Tea, quantity 3.25, total 32500; only product selected, qty/total blank. `draft-red.log` | Both values prefilled and editable. A new confirmed suggested draft remounts form intentionally; removing an added row does not reset earlier fields or write data. `draft-before.png` / `draft-after.png`. |
| Purchase form mobile | 320px supplier select occupied <95% of parent, truncation risk. `purchase-layout-red.log` | Full-width labeled controls, one-column mobile fields, three-column desktop; grouped touch controls. |
| Purchase line editing | Extra mistakenly-added line had no remove control. `purchase-remove-red.log` | Remove last line, preserve previous quantity and no RPC from draft editing. Removed suggested lines cannot silently resurrect if re-added. |
| Purchase permissions | After revoking receive permission, receive details still shown for open order. `receipt-permission-red.log` | Optional `canReceive` prop (linked by navigation agent to actual permission) hides receive forms, explains required permission and guards handler. Permitted read/create remains. |
| Promotion packages | Enter one pack; new quote discarded focused editor. Backspace after quote set blank to numeric zero. `policy-focus-red.log`, `policy-red.log` | Raw editor text preserved (blank effective zero), same-product/same-payload presentation metadata retained during quote fetch, checkout still waits for current authorized quote. Exact isolated SQL regression 3000→0→3000 UZS. |
| Inventory lots | Filter 'Within 7 days' with existing expired and distant batches shows 'No batches' even while count is 0/2. `lot-empty-red.log` | Localized 'No batches match this filter' only when loaded list has items; true empty remains 'No batches'. |

## Checks
- `tests/integration/purchase-workbench.mjs`: final 1/1, actual fixture UI includes permission revocation, view/create and receive-once, read failure, retries, stale branch response, three languages, 320px.
- `tests/integration/retail-workflow.mjs`: final 6/6, real components UZ/RU/EN, light/dark, 320/360/390/768/1440 px, 200% text, modal Escape, POS quantities, tender, bulk pricing, expiry, true empty/filter distinction; no external requests.
- `tests/integration/retail-policy-ui.mjs`: 1/1, isolated SQL and real Chromium, package focus, clearing, exact quote arithmetic; no production writes.
- `replenishment-night`, `shift-cash-count`, `receipt-search-workspace`, `printer-followup`: 1/1 each. Synthetic printer confirms selection/test/detach and mocked system print only, not physical printer.
- Product model owner test reached WebGL model-loaded state before optional screenshot timeout under restored Chromium; rerunning without optional screenshot. No real upload/provider account used.
- All modified files: `src/PurchaseOrders.tsx`, `src/purchase-workbench.css`, `src/RetailPOS.tsx`, `src/RetailPolicy.tsx`, `src/InventoryLots.tsx`, `tests/integration/purchase-workbench.mjs`, `tests/integration/fixtures/purchase-workbench.jsx`, `tests/integration/retail-workflow.mjs`, `tests/integration/fixtures/retail-workflow.jsx`, `tests/integration/retail-policy-ui.mjs`. No shared global styles changed.

## Additional verification limits
The no-screenshot owner rerun passed upload, replace and remove assertions, then Chromium timed out navigating to the capacity case (25 seconds); the employee test exceeded its 120-second timeout amid concurrent browser/build load. This is not a passing 3D run; no product-model code changed. There was no observed assertion-only product failure before the timeouts. Redundant targeted SQL + typecheck were cancelled at integration owner's request to free CPU for the full integrated suite. A fresh integrated test result is required before release.

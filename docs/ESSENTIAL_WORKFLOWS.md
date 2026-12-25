# TOVARIX — daily shop workflows (26 Dec 2026)

Four additional tools in the integrated release candidate:

1. Sales history: exact printed UUID lookup, scoped to the signed-in business and selected branch, honoring current date, amount, payment and sale-status filters. Invalid IDs never query; missing or other-branch results are indistinguishable. Filtered Excel export and explicit copy.
2. Warehouse: per-SKU replenishment checklist from the loaded snapshot, real floor and exact thousandths, unknown vs known zero, local selection and clipboard export. No automatic order or stock mutation and no mixed-unit totals. See REPLENISHMENT_NIGHT.md.
3. Purchases: loaded authorized orders, local search and filters, completed lines/total lines, per-line remaining quantity and existing idempotent receive flow. Explicit retry and stale branch response rejection. No automatic purchase. See night-sprint/purchase-workbench.md.
4. Shift: local UZS cash count with denominations, exact amounts, explicit Apply before the existing manual shift submit. Blank differs from deliberate zero; no automatic opening or closing. Previous closed-shift amounts correctly labeled; unknown is not zero. References: [CBU banknotes](https://cbu.uz/en/banknotes-coins/banknotes/), [cash register sessions](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/cash-register-management/register-sessions-in-shopify-pos).

Targeted 17/17 pure tests, four isolated Chromium scenarios green (receipt on actual Workspace, stock list, purchase orders, cash count). Synthetic rows and mocked transfers only. Aggregate TypeScript and ESLint passed; same candidate client and control builds passed before the release metadata-only bump. Full sequential test suite in progress at this checkpoint. No real cash, printer, customer or order requests performed in tests. No commercial-readiness claim.

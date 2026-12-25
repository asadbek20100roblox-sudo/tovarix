# CLIENT receipt history – exact ID search

A cashier or analytics-authorized user can paste the complete printed receipt UUID in the sales history screen. UUID format is 8-4-4-4-12 hexadecimal characters with hyphens. Uppercase and surrounding whitespace are normalized, and malformed, partial, wildcard or URL inputs never trigger a lookup. The active ID is separate from the draft and from date/payment/status/amount filters; resetting those retains the ID, clearing the ID retains the other filters. Re-submitting an ID retries the exact read.

For an active ID, both displayed history and XLSX export use one read-only sales_access request with explicit business_id, store_id and id equality and limit(1), plus the existing date and amount server bounds. Payment/status filtering uses the existing saleMatch; date interpretation is Asia/Tashkent (inclusive start, exclusive following midnight). The view is security_invoker with existing authenticated grants and underlying RLS. The response is also checked against the exact scope and ID; absent/out-of-scope IDs all produce the same empty-message behavior. Export requests only existing summary columns, not receipt items, cost or operator. No search fallback to broader history while the ID filter is active, no query parameter in URL, no ID saved in preferences, no automatic printing/refund. Request abort and key guards prevent an outdated response from being rendered after a new selection.

Existing history actions and ordinary list/export remain unchanged; authorized rows now display the complete receipt ID and an explicit copy-to-clipboard button. Manual selection is possible if clipboard permission fails.

## Verification
- tests/receipt-search.test.mjs: 6/6 synthetic unit tests passed after RED, covering UUID validation, no-query rejection, scope and limit, absent/other shop or branch, mismatched response, date/amount + local method/status, export columns and abort.
- Focused TypeScript check of receipt-search.ts and ReceiptSearch.tsx passed.
- tests/integration/receipt-search-workspace.mjs + fixtures/receipt-search-workspace.jsx: actual Workspace synthetic client; browser verifies malformed input, one lookup, same-ID retry, exact scope, date filter, Excel workbook row, no results, copy and clear at narrow widths. Syntax checked; browser not run in isolated task, requires parent sequential QA.
- No live Supabase query, account, sale, refund, server changes, publication or physical device test.

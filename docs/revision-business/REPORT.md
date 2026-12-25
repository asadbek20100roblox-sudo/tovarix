# Overnight TOVARIX business/finance revision — synthetic QA
Scope: CLIENT business subcomponents, SupportDesk and Balance shared with CONTROL. No production access/writes, no real AI provider or customer data, no schema, entitlement, tariff or billing-rule changes.

## Reproduced and fixed
1. SupportDesk briefly displayed the prior shop's ticket during a new shop read (scope-keyed remount, explicit loading/failure/retry/empty).
2. SupportDesk double submit in a single JavaScript turn performed two inserts (synchronous lock; clear uncertain-write notice; no automatic retry).
3. Balance reused prior shop values and pending quote after a scope change (shop/admin/top-up request key; loading disables refresh; no old quote, failure alert, theme-native balance cards).
4. Debt ledger left stale debt rows actionable during 180 ms search/filter debounce (query-keyed results; old rows and exports withheld; date range validation; retry).
5. Previous customer contact choices leaked into a supplier debt's add form until supplier contacts loaded (clear synchronously on open; explicit loading/empty UI; save disabled).
6. Login allowed reset/resend transitions while a sign-in was in flight (disable pending auth mode changes).
7. AI history message retry replaced the unsent prompt silently, new chat/history also discarded draft/attachment (explicit localized confirmation; no AI requests from these actions; reset stale report period).
8. Planning initial query returned null UI, leaving no loading hint and failure required leaving page (localized visible loading and retry; keep server entitlement and no auto-save).
9. Credit-return selector used the same empty value for full and partial. User selecting “Partial return” could submit full sale return. Separated mode and product selector; require eligible remaining line, valid quantity, reason, method, and no RPC for incomplete partial form. Existing request/idempotency transport retained.

## Testing
- Browser red logs: red.log (actual scope/auth/customer assertions; initial two tests hit runtime launch issues), red-retry.log (explicit 3 fails), red-ai-draft.log, red-planning.log, red-credit.log.
- Browser green: green.log (6/6 initial), green-ai-draft.log (existing business suite strengthened; prior baseline passed), green-planning.log (1/1).
- Full scenario green rerun is owned by root, credit focused rerun separately; see green-credit.log.
- Existing mobile ledger layout passed 320 and 360 widths; 390 click timed out during congested parallel run. This run is not claimed as success; root can rerun after others finish.
- All test transports synthetic and external requests blocked; screenshots are labeled fixtures, not live customer data or physical hardware.
- Source: AccountAccess.tsx, Balance.tsx, balance.css, SupportDesk.tsx, business-revision.css, CustomerDebts.tsx, AIChat.tsx, SmartPlanning.tsx, CreditReturns.tsx.
- Regression tests: tests/integration/business-revision.mjs (8 cases), tests/integration/client-business-night.mjs (additional AI prompts).

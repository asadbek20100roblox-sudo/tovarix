# TOVARIX v0.6.0 — Financial integrity, Stage 3

Scope: local source and disposable test databases only. No hosted Supabase migration, production data change, deployment, tariff change, or PR merge was performed.

## Confirmed findings and fixes

1. **Rapid checkout taps:** `Workspace.submit()` relied on React's asynchronous `busy` state. Two invocations before a render could create two different sale request UUIDs. `src/Workspace.tsx` now takes a synchronous ref lock before saving the durable sale intent and releases it in `finally`. The existing IndexedDB queue and server idempotency remain unchanged. Browser regression checks two taps in one task produce one pending sale.
2. **Ambiguous legacy cash debt repayment:** `public.record_debt_payment` has no store parameter; the private implementation chose the newest open shift. With two shifts for one operator, cash could be attributed to the wrong branch. Migration `20261203100000_financial_integrity.sql` makes the legacy public RPC reject this ambiguous case. The existing `public.repay_debt_at_store` remains the supported branch-explicit route. Existing one-shift callers remain compatible. The migration grants the public wrapper only to `authenticated`; private table permissions and RLS are unchanged.
3. **Test fixture:** the first new two-branch SQL test failed because the fixture had a one-branch plan. The fixture now explicitly sets a disposable PLUS subscription. The targeted test then passed.

Changed files: `src/Workspace.tsx`, `supabase/migrations/20261203100000_financial_integrity.sql`, `tests/credit-reversal.test.mjs`, `tests/integration/postgres.mjs`, `tests/integration/browser.mjs`, and this report.

## Financial invariants reviewed

| Area | Invariant and existing mechanism | Verification |
| --- | --- | --- |
| Sale | Integer UZS tender equals server-recomputed line total less discount; weighted lines round individually. Cash/card/credit cannot be negative. Duplicate request UUID with identical payload returns the same sale; changed payload fails. Guarded stock decrement prevents negative quantity. | SQL tests, PostgreSQL parallel clients, browser offline retry |
| Debt | Repayment is at most the locked remaining balance; request IDs are unique. Cash collection is attached to an open shift. Modern repayment explicitly selects branch. | SQL tests including two branches; PostgreSQL parallel clients |
| Credit return | Outstanding debt is reversed first; only previously collected money is refunded. Repeated full/partial returns reuse one request and stock is restored once. | Existing credit reversal SQL tests and parallel full return test |
| Purchase/expense | Settled purchase, supplier debt and payment commit in one RPC; expense/payment requests are keyed by actor and payload. Cash moves through shift ledger, card/transfer stay outside expected cash. Purchase cost is not also written as a generic expense. | Existing beta SQL tests and PostgreSQL duplicate requests |
| Cost/profit | Sale stores a cost snapshot. Gross profit subtracts returned revenue and returned snapshot cost. | Existing cost isolation and credit return tests; no FIFO change |
| Shift | Expected drawer is opening cash + sale cash − cash refunds + customer collections − supplier cash repayments − cash expenses. In-flight cash operations hold a shift lock against close. | PostgreSQL close-vs-payment test, browser shift close |

## Checks actually run

| Check | Result |
| --- | --- |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm test` | PASS, 31/31 on full rerun; first run had one test-fixture plan-limit failure, fixed before rerun |
| Targeted `node --test tests/credit-reversal.test.mjs` | PASS, 3/3 after fixture correction |
| `npm run test:postgres` on disposable PostgreSQL 17 | PASS, parallel requests and shift close test |
| `scripts/test-beta-flows.sh` on disposable PostgreSQL/Auth/PostgREST/Mailpit | PASS, local Auth and browser E2E |
| `npm run build` | PASS, Web/PWA and standalone HTML; Vite chunk-size warnings |
| `npm run build:control` | PASS; Vite chunk-size warning |
| `npm audit --audit-level=high` | PASS, 0 reported vulnerabilities |

## Remaining risks and staging checks

- **POS transfer tender is not implemented** in the existing checkout RPC/UI. Transfers are available for debt repayments, purchases, expenses, and credit refunds. Cash received and change due are not independently recorded: the checkout records the exact cash applied to the sale. These need a separate product/accounting design before claiming support.
- The legacy cash repayment RPC still has no branch parameter. It now rejects multiple simultaneously open shifts, but branch-explicit `repay_debt_at_store` should be used for all new clients. During a concurrent opening of another shift, a legacy caller may still be ambiguous; staging should exercise this race and plan eventual deprecation of the legacy RPC.
- Reports group sales by sale date and incorporate later returns into the originating sale cohort. They are **not** a cashflow-by-event-date statement. Do not interpret report revenue as cash collected or gross profit as net profit.
- Tests used synthetic data and local services. No production financial history or hosted PostgreSQL was inspected. Browser E2E covers one mobile viewport; hardware drawers, bank terminals, and real network loss require staging/device validation.
- Apply the new migration **only to an isolated staging clone** after comparing migration histories. Confirm function owner and `EXECUTE` grants, repeat same-UUID/changed-payload requests, two-branch debt repayments, close-vs-payment contention, credit return after partial repayment, price/stock conflicts, and tenant denial. Reconcile report and shift figures with an independently prepared ledger before any production rollout.

The Draft PR remains unmerged. Production rollout is not authorized by this stage.

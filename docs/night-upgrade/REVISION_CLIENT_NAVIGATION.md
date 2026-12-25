# Client navigation and access revision
Scope: release CLIENT30 / internal 1.3.8; synthetic local data only. No production writes, no flags enabled, no migration or price changes.

## Reproduced in Chromium (previous release snapshot)
- FREE supplier page exposed an active create form although the restrictive supplier_plan_write RLS policy denies writes.
- FREE Purchases exposed an order workbench and called purchase_orders_view despite purchase_order_access requiring paid purchases.
- Upgrade link opened general Settings instead of Balance and subscription, requiring an undiscoverable second tap.
- All tools called the Settings card "Plans"; searching "Настройки" returned no match.
- Staff with analytics permissions could see an expense creation form despite expense_paid requiring owner authorization. Subscription UI also exposed an owner-only RPC.
- Catalog search carried its filter into stock and POS. A search that returned nothing appeared to break unrelated screens.
- Unit RED verified that branch creation remained visible without the documented "stores" permission and FREE supplier navigation lacked a plan label.

## Corrections
- Match existing database permission and plan checks on mutation controls, preserve existing permitted read/history paths, show plan/access explanation and direct upgrade link. Unknown features show loading or retry instead of enabling writes. Staff subscription management and billing overview are not requested.
- Settings cards retain accurate titles; upgrade directly opens Balance and subscription. Settings history identifies its own instance to restore back/forward section safely.
- PurchaseOrders retains view/create for authorized inventory/supplier/cost staff, and receipt controls additionally require customer permission and all branches (purchase_settled). Do not enable feature flags; describe intentionally deferred workbench and keep supported manual purchase available.
- Clear text search when switching sections, retaining input on same section; no cart or transaction mutation.
- Third-party root ScreenRecovery wired to lazy 3D, labels and AI sections and initial app rendering; normal adjacent sections remain available after a child error. Startup config errors expose retry.
- Restriction notices use existing theme variables, wrapping language and touch-safe actions.
- Regression tests use synthetic isolated read-only fixture: tests/revision-client-navigation.test.mjs and tests/integration/revision-client-navigation.mjs. Production-flag matrix uses same fixture with a synthetic nonloopback URL, models/staff/Smart AI flags only; all outbound browser network blocked. Physical device and authenticated hosted user sessions are not verified.

## Final verification
- Navigation access unit regression: 2/2 passing.
- Targeted Chromium navigation: 8/8 scenarios (9/9 total Node test entries), exit 0.
- Production-like flag matrix: all 16 routes at 390px and 1440px, 32/32 route opens, no recorded document overflow, no page errors, no outbound requests. Synthetic single product and stock, receipt, contact and financial fixtures. Before and after proof files in revision-nav-before/ and revision-nav-after/; production screenshots in revision-nav-prod/.
- Initial browser run hit a resource-related 5-second page load/click timeout; final rerun uses 30s DOMContentLoaded + explicit UI readiness and higher action deadline. No assertion was relaxed.
- Activity log: 36 known action labels in Uzbek/Russian/English, neutral unknown actors (no raw actor UUID prefix), known display names retained, original quantity change/reason/time retained, read rejection handled with explicit retry. Chromium 4/4 scenarios (5/5 total test entries), exit 0. Prior baseline reproduced misleading title in all locales and uncaught rejection. New test tests/integration/revision-audit-activity.mjs.
- Branch list now shows the actual accessible locations and current branch, explicitly labeled add form. Employee and supplier lists distinguish loading, failed retry, and real empty lists. Procurement explains when supplier creation is required. Flag-off stock adjustments and promotions are explicitly described as not enabled, rather than a possibly inaccurate missing server migration claim.
- Context-only Chromium regression: 1/1 scenario (2/2 Node test entries), exit 0 after final state declaration correction. Baseline failed because Branches did not present current branch at all. Final screenshots branch-context.png, staff-context.png, supplier-context.png in revision-nav-after/. The full production-like matrix preceded this final small context/audit refinement; final candidate broad tests are run by the release coordinator.

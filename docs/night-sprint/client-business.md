# CLIENT business sprint – scope and test plan

User requested a practical product for real merchants, delegated to technical team. Four features, no newly required backend or paid API. Use real, server-authorized existing data only. All improvements UZ/RU/EN, accessible on mobile.

1. AI prompt library: categorized question starters available at all stages of the conversation. Insert into drafts only, no auto-send, explicit append/replace choice for non-empty drafts. Stable language-independent period identifiers fix old index-driven misrouting. Preserve AI plan/feature bans and quotas. No persistent local prompt data.
2. AI context comparison: current and previous seven-day revenue/profit using existing authorized report RPC, plus expense (current only) and deltas where valid. Missing previous values and zero denominators do not invent percentages. Cancel/discard stale requests on scope/unmount/close, and derive language presentation from raw data. Existing API call only on explicit open/retry.
3. Analytics breakdown: search and change order of already authorized local product/branch/staff rows, default existing server order. Do not expose UUIDs; no exported or persisted report data. Keep counts and no-match/empty states distinct.
4. Dashboard daily details: selectable daily chart points, best day from displayed period only, accessible scrollable 44px targets, signed amounts including negative net sales. No extrapolations; respect existing visibility. No new financial actions.

Checks: unit tests for query selection, nullable comparison values, ratio calculations, sorting and signed chart geometry; browser fixture for all features including actual controls and no unexpected outbound events; prior integration regressions (ai-tools, analytics-layout); typecheck and lint if dependencies available. Local fixture only. No push, deployment, live account, production migration or requests to paid AI providers.

## Verification checkpoint

Five targeted feature/helper tests were run RED: all five failed at missing exported behavior. GREEN: all passed after implementation; combined existing analytics-stats and feature tests: 9/9 passed. Integration fixture syntax checked; root will run actual browser after CPU contention subsides. Baseline ai-tools and analytics-layout browser regression attempt failed on Chromium page/target crashes concurrent with other agents. No screenshots captured or mobile claim yet. Typecheck/lint initiated; root must include final combined type/lint/build/test run.
Lint completed with no diagnostics (npm's non-project http-proxy warning only). Typecheck was intentionally stopped while still running, to release CPU for root's integrated check; no result claimed. The isolated supplemental browser fixture remains unrun because root will sequence browser tests. No deployment, production data, or live AI provider access.

# TOVARIX visibility and feature flags • 26 December 2026

Reviewed the live deployment metadata and schema catalog read-only, without customer records or credentials. Live CLIENT 30 / CONTROL 27 both READY. The three explicitly configured client flags are `VITE_PRODUCT_MODELS_84`, `VITE_STAFF_ACCOUNTS`, `VITE_SMART_AI_104`. The other below are not present in current production env metadata (not synonymous with a failing section). Every statically named RPC from current frontend inventory exists and grants authenticated execute; this does not establish per-shop permission, correct response shape, provider availability, or rollout safety. All 13 directly referenced ordinary tables have RLS; the three directly referenced views use security_invoker and disallow anon SELECT.

| Gated group | Existing functionality not yet activated in production build | Gate before enablement |
|---|---|---|
| RETAIL_SCHEMA_67 | stock correction/transfer/receiving, purchase orders, catalog import, owner onboarding, customer profile | role/tenant and stock conservation rehearsal against restored data |
| CATALOG_OPENING_68 / BARCODE_REGISTRY_70 / CATALOG_TOOLS_71 | initial import, alias barcode registry, customer balance/catalog enhancements | import idempotency, alias collision/legacy formats, read-only preview and role limits |
| INSTALMENTS_69 / FRACTIONAL_UNITS_73 | installment plans, additional fractional units | financial/weighted inventory and offline replay regression |
| SMART_PLANNING_72 | planning recommendations and draft order creation | owner-only, explicit review, no automatic order or transaction |
| BALANCE_74 | wallet/manual top-up flows | separate owner approval and verified real encrypted restore, billing reconciliation |
| RETAIL_POLICY_75 / COMMERCE_104 | pack/tier and promotion quotes | quote, checkout/returns, offline compatibility, no false pricing |
| CONTROL_DIRECTORY_76 / TRIAL_CHOICE_77 | expanded account directory and trial choice | AAL2, account authorization, trial continuity; approval before enabling |
| SMART_103 | batches/expiry, Telegram reports | private bot and consenting account verification; no outgoing messages during audit |
| RETAIL_105 | advanced retail, scale/marking, bulk writes | hardware/process/replay verification; never falsely claim fiscal or payment integration |
| AI_COMPLETION | expanded chat behavior | server quota/provider configuration, real provider test separately authorized |

Do not enable these simply because the DDL appears present. `docs/SMART_103.md`, `SMART_104.md`, `SMART_105.md`, `PROJECT_CONTEXT.md` describe readiness gates. No paid services, provider calls, production migrations, or feature flags changed by this audit. The candidate explains inaccessible paid/disabled paths and avoids showing unauthorized write controls. Exact device/printer, authenticated live store workflows, and encrypted backup restore remain independent release gates.

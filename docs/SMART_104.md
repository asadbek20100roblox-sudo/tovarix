# 1.0.4 · Smart AI & Commerce

Frontend d3c7044, internal 1.3.7, build 23. Published 2026-12-21. Deployment IDs and rollback targets are in PROJECT_STATUS.md.
Start from codex/v1.0.4-smart-ai-commerce. Keep the three existing Vercel targets separate. Record the live aliases, source SHAs and rollback IDs again immediately before publishing.

## Compatibility

- With both Vite flags absent the markup suggestion is available in product creation and, with cost access, editing. The proposed markup starts at 20%. Applying it changes the draft only. No automatic repricing.
- In DEMO open TOVARIX AI for independent synthetic forms, sample analysis and a promotion calculator. No server authentication or actual AI usage. Screenshots in screenshots/smart104.
- Never enable a flag against Tvx at migration 52. Local migrations 79 and 80 follow 78. Rehearse the entire remaining upgrade on a verified isolated restore of a real backup, inspect financial totals and RLS, then obtain explicit owner approval. Local synthetic tests alone do not authorize the production upgrade.
- Validate the existing feature prerequisites for products, purchase_settled, store permissions, existing AI settings and ERP analytics. Use an isolated test shop and verified role fixtures. No change to billing, trial, provider keys or platform budget.
- After schema readiness, VITE_COMMERCE_104=1 enables the owner policy editor and server quotes on all plans. Percentage and whole UZS reductions per unit and 2+1 use Tashkent dates inclusive through the final day. Packaging and tier quotes take precedence. Discounted SKUs require separate checkout and cannot stack with points or manual discounts. Confirm old queued receipts, returns and offer expiry before enabling. Quotes require connectivity.
- Deploy tovarix-ai with existing server secrets and SMART_AI_104=1 only after testing the new RPCs. Verify an authenticated synthetic call, 403 on restricted modes, cancellation, duplicate UUID, over-limit, disabled platform and controlled provider errors. Then build Client and CONTROL with VITE_SMART_AI_104=1. Check active subscriptions and staff scopes in each. Keep flags off on the incompatible deployment.
- For rollback disable new clients first. Leave the compatible Edge endpoint in place for installed clients. Use the emergency stop if provider safety is in doubt. Do not delete quota, historical sale or offline data.

## Limits and data

All modes share one allowance per business. FREE 1 and START 3 reset Monday at midnight in Tashkent. STANDARD 5, PLUS 5, PRO 20 and PREMIUM 50 reset daily. PLUS uses the STANDARD default pending commercial review. An AAL2 super administrator can lower availability within the plan ceiling or change counts. The global switch and provider budget remain hard stops. Global request attempts and provider reservations are distinct from completed shop requests. CONTROL displays token estimates and reservations, not a reconciled Gemini invoice.

Forecast and advisor start at STANDARD. Net quantities exclude returns. A 30-day window supplies a seven-day estimate for up to 60 prioritized products. Require seven active sales dates for the business and three for an item. Missing sales history is not zero expected demand. The estimate excludes supplier lead time, incoming orders and historical stockouts. Advisor compares the last seven calendar days including today with the preceding seven. Recommendations require human review.

PRO and PREMIUM allow photo review. Only send redacted documents. Scanner input is JPEG, PNG or WebP. The client removes metadata and compresses images. Invoices must be UZS, up to 20 rows, with a positive unit cost. Match each existing catalog product once. Correct the draft, choose a supplier and explicitly submit through the normal purchase workflow. A product draft requires a unit and validated code if present. There is no automatic inventory or financial write.

## Reproduction

- npm run typecheck, npm run lint, npm test, npm run build, npm run build:control
- VITE_DEMO_ONLY=1 node_modules/.bin/vite build --outDir dist-demo
- deno check supabase/functions/*/index.ts
- deno run --allow-env tests/integration/ai-edge104.mjs (isolated process, mocked upstream transports)
- node --test tests/integration/forecast104.mjs
- node --test tests/integration/smart-admin.mjs
- node --test tests/integration/smart104.mjs
- npm run test:postgres with disposable PostgreSQL only
- bash scripts/restore-drill.sh --tvx-baseline

## 1.0.5 build 27 · Client and DEMO parity
The previous paragraph on deployment flags remains mandatory. Tvx has 52 migrations and the repository now has 82. Production tovarix-ai version 2 invokes ai_context before generation. Keep VITE_AI_COMPLETION, VITE_SMART_AI_104 and VITE_COMMERCE_104 off on this schema. A build flag cannot substitute for server enforcement. The compatible Client enforces the deployed 2,000 character limit, preserves conversation history and loads ai_analytics_context on explicit expansion. That read neither generates text nor consumes a Gemini request. Sales and gross profit compare current and previous seven days. Expenses are available for the current seven days only. Authorization stays on the RPC.

When an isolated production backup has been restored and checked, test the entire ordered migration chain. Do not cherry-pick 82 into production. Confirm owner approval before any schema rollout. Validate AI reserve, hold expiration, cancelled generation, failed OCR, interrupted streaming, provider throttling, duplicate settlement and storage failure on the approved target. A successful saved turn consumes shop allowance once. Global attempt and provider cost caps remain separate. Verify a real authenticated synthetic Gemini call with dedicated test credentials. Drain legacy traffic, deploy the compatible Edge before enabling client flags. Enable VITE_AI_COMPLETION only when the 16,000 character contract is deployed. Enable SMART_AI_104 on Edge and verify smart_ai_access and smart_ai_operation before VITE_SMART_AI_104. Recheck CONTROL and open clients after switching. Remove the DEMO preview warning only for verified live capabilities.

Client tool routes use the existing catalog and purchasing review forms, never direct writes. On the legacy host, the tools explain the minimum tier or the missing server module. Screenshots in screenshots/ai27 use an isolated FREE fixture. Smart Promotions remains part of the product policy editor and requires server quotes at checkout. Smart Pricing is available from product creation and editing with cost access.

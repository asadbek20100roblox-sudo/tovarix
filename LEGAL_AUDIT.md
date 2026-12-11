# LEGAL_AUDIT — Protocol 77 (initial evidence-based assessment)

Status: PARTIALLY IMPLEMENTED / NEEDS LEGAL REVIEW
Scope: TOVARIX Web, CONTROL, Android; branch `codex/tovarix-commerce`.
This is an **initial repository reconnaissance**, not a completed compliance audit or legal opinion.

## Verified repository evidence
- `package.json`: React 19, TypeScript, Vite, Capacitor 7, `@supabase/supabase-js`, Playwright and PostgreSQL test commands.
- `README.md`: Supabase-backed tenant/store registration, staff permissions, offline/local browser mode and XLSX export; separate Web/Android builds.
- Repository directories include `src/`, `api/`, `backend/`, `supabase/functions/`, `supabase/migrations/`, `docs/`.
- `package.json` reports version 1.0.0. This is not proof of a production deployment.

## Preliminary risk register (not yet validated)
| Severity | Item | Status | Required evidence / action |
| --- | --- | --- | --- |
| CRITICAL | Production restore of actual Tvx backup not yet demonstrated; release requires database migrations | BLOCKED | Encrypted real backup, isolated restore, integrity/RLS check before release |
| HIGH | Tenant isolation and export/deletion authorisation | NEEDS REVIEW | Review policies, server endpoints and cross-tenant tests |
| HIGH | Legal identity, jurisdiction, data location, payment provider and subprocessor facts | NEEDS MANUAL ACTION | Owner-supplied verified facts and counsel review |
| HIGH | Account deletion and data export completeness | NEEDS REVIEW | Inspect routes, backend, files and retention obligations |
| MEDIUM | Cookie/analytics/script inventory and consent gating | NEEDS REVIEW | Network inspection and consent tests |
| MEDIUM | MFA, admin permissions, session management | NEEDS REVIEW | Review code and real-user verification without sharing secrets |
| MEDIUM | AI data flow, vendor retention, sensitive data minimisation | NEEDS REVIEW | Provider inventory and endpoint inspection |
| MEDIUM | Subscription billing, refunds, webhooks, idempotency | NEEDS REVIEW | Payment integration inspection and tests |
| MEDIUM | Dependency licences, font sources, vulnerability reports | NEEDS REVIEW | Dependency/license audit and runtime inspection |
| MEDIUM | Accessibility and localisation of legal notices | NEEDS REVIEW | Keyboard, screen reader and translation checks |

## Data inventory — initial, incomplete
Likely categories based on README product features: account identifiers, employee/store associations, inventory and sales records. Exact fields, processors, retention, geography and data subjects **not yet verified**. Do not publish policy claims based on this preliminary list.

## Implementation order
1. Inventory frontend/backend, database migrations, network requests, payment, AI, email and third-party services.
2. Produce `DATA_INVENTORY.md`, `DATA_FLOW.md`, `COMPLIANCE_MATRIX.md` with source references and unresolved facts.
3. Design consent, legal-document versioning, privacy requests, retention and admin authorization without altering current production.
4. Implement and test on isolated staging; require owner review for legal text and all production-impacting actions.
5. Preserve existing Web/CONTROL behavior and the Protocol 76 design system where applicable.

## Release gate
**NO-GO** for production schema changes until the existing Tvx backup/restore blocker is resolved. Do not assert legal compliance or mark unexecuted tests VERIFIED.

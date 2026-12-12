# TOVARIX 1.0.0 candidate test report

| Check | Status | Evidence |
| --- | --- | --- |
| TypeScript, ESLint | PASS | Local `npm run typecheck` and `npm run lint`. |
| Unit and PGlite SQL | PASS | 67 passed, no failures. Includes tenant-scoped retail transactions, account privacy export, replay protection, revocation, CONTROL AAL2 and draft administration. |
| Web/PWA, standalone and CONTROL builds | PASS | Local `npm run build` and `npm run build:control`. |
| Standalone file E2E | PASS | Firefox opened offline, performed a synthetic sale and checked resulting stock, saved state, themes, languages and mobile overflow. Managed Chromium blocked file URLs; Firefox passed the same test. |
| Web privacy browser | PASS | Mobile Chromium exercised browser settings after reload, consent mutations, own-account export, request confirmation and the noindex legal index; synthetic Auth and RPC fixture. |
| Dependency audit | PASS at high threshold | `npm audit --audit-level=high` found five moderate reports in the ExcelJS/Archiver chain. Remaining advisory and redistribution issues require review. |
| Tvx backup connection | BLOCKED | The read-only [GitHub Actions probe](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/48985706182) reported missing environment secret `TVX_DB_PASSWORD`. |
| Real backup restoration | BLOCKED | No production archive or verified restore was available. A prior successful synthetic restore is separate. |
| Physical scanner, printer and Android hardware | NOT RUN | Hardware unavailable. |

Production manifests both reported version 0.7.0. The production migration history matched the first 52 of 67 candidate migration names in order. This check does not validate historical SQL contents.

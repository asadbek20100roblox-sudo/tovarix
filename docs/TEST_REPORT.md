# TOVARIX 1.0.0 candidate test report

| Check | Status | Evidence |
| --- | --- | --- |
| TypeScript, ESLint | PASS | Local `npm run typecheck` and `npm run lint`. |
| Unit and PGlite SQL | PASS | 67 passed, no failures. Includes tenant-scoped retail transactions, account privacy export, replay protection, revocation, CONTROL AAL2 and draft administration. |
| Web/PWA, standalone and CONTROL builds | PASS | Local `npm run build` and `npm run build:control`. |
| Standalone file E2E | PASS | Firefox opened offline, performed a synthetic sale and checked resulting stock, saved state, themes, languages and mobile overflow. Managed Chromium blocked file URLs; Firefox passed the same test. |
| Web privacy browser | PASS | Mobile Chromium exercised browser settings after reload, consent mutations, own-account export, request confirmation and the noindex legal index; synthetic Auth and RPC fixture. |
| CONTROL browser layout and privacy | PASS | All six widths in Chromium: 320, 360, 390, 430, 768, 1440. Drawer, focus, reduced motion, grid, review and long draft text through fixture RPCs. |
| CI | PASS | [PR run 48987105272](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/48987105272) for `5573d7c5a154d7446f33a4233867e653aada506a`. All four jobs passed, including Deno, PostgreSQL concurrency, disposable local real Auth/MFA and offline retail, the synthetic restore drill and Android debug build. |
| Staging privacy SQL | PASS | Test project has 67 migration entries; three new private RLS tables and three RPCs deny anon. Two transient synthetic Auth SQL contexts verified own-account scope, duplicate requests and CONTROL rejection for a normal user. The fixture was rolled back. |
| Protected previews | PASS for builds and serving | Both manifests returned HTTP 200 with credentials and 302 without them. Web served `/legal` with noindex. CONTROL entry HTML served with noindex, nofollow and noarchive. |
| Exact Preview CONTROL Auth | BLOCKED | Staging `control-login` rejects the new CONTROL Preview origin with HTTP 403. An invalid recovery token on staging redirected to the old protected CONTROL Preview; production diagnostics routed to the public CONTROL HTTPS host. No real credential or mail link used. |
| Bundle secret pattern checks | PASS (limited) | No matches for Supabase secret-key, Gemini API-key or private-key patterns in the local build outputs. |
| Dependency audit | PASS at high threshold | `npm audit --audit-level=high` found five moderate reports in the ExcelJS/Archiver chain. Remaining advisory and redistribution issues require review. |
| Tvx backup connection | BLOCKED | The read-only [GitHub Actions probe](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/48985706182) reported missing environment secret `TVX_DB_PASSWORD`. |
| Real backup restoration | BLOCKED | No production archive or verified restore was available. A prior successful synthetic restore is separate. |
| Physical scanner, printer and Android hardware | NOT RUN | Hardware unavailable. |

Production manifests both reported version 0.7.0. The production migration history matched the first 52 of 67 candidate migration names in order. This check does not validate historical SQL contents.

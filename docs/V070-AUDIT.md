# TOVARIX 0.7.0 audit

The starting branch contained the 0.6.0 release candidate. The published Retail Demo used browser storage and did not exercise Auth, REST or financial SQL. The cloud candidate uses the same interfaces with hosted Supabase. Standalone HTML and explicitly selected demo mode retain local storage.

| Priority | Finding | Disposition |
| --- | --- | --- |
| P0 | The public demo did not persist financial data across devices. | Created a separate Web deployment bound to Tvx and a hosted regression for mobile checkout and independent sessions. |
| P0 | Tvx had an empty schema. | Applied the 50 ordered PostgreSQL migrations and inspected grants, registration state and RLS. |
| P0 | Commercial registration, recovery delivery and a production data residency decision lack evidence. | Registration stays invite-only. Mailpit verifies local registration and recovery. Hosted SMTP and approvals remain release gates. |
| P1 | A new high advisory affected ExcelJS's unzipper dependency. | Scoped the dependency override to patched unzipper 0.12.5 and reran the audit. |
| P1 | The entry script loaded cloud, standalone and demo UI together. | Split the modes and added a loading state. |
| P1 | A multi-business owner could lose their active branch selection after reload. | Remember the selection per account and accept it only when present in the cached list. Confirm the selection against RLS-filtered access on refresh. |
| P1 | Gemini overload appeared as a network or daily quota failure. | Handle explicit provider 429s with a bounded retry and a distinct status in the streaming UI. |

Existing finance migrations wrap sales, repayments, returns, stock movements and shift reconciliation in atomic RPCs. Regression suites cover duplicate request IDs, competing stock deductions and separate tenant visibility. The latest accounting SQL and prices are unchanged. Offline requests keep stable IDs and remain pending until acknowledged by the server. Capacitor continues to package the Vite app. The worker caches the public shell and avoids authenticated API responses.

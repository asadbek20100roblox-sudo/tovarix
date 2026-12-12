# TOVARIX 1.0.0 — Protocol 77 audit checkpoint

Status: PARTIALLY IMPLEMENTED / NEEDS LEGAL REVIEW.

The candidate adds account privacy settings, independent browser choices, consent history, own-account export and idempotent deletion requests. CONTROL exposes an AAL2 review queue and audited draft revisions. `/legal` remains a noindex index of documents awaiting approval. See [coverage](docs/COMPLIANCE_MATRIX.md), [architecture](docs/PRIVACY_ARCHITECTURE.md) and [data flow](docs/DATA_FLOW.md).

- Candidate baseline: `dbc3108fb59fec920b919c1b006820fe0eb394b9`, including existing CONTROL mobile navigation and TOTP recovery. Final authenticated mobile tests are pending.
- The audit branch holds a preliminary LEGAL_AUDIT.md. The complete 36-section source is required to assess full coverage. Operator details, retention periods, legal contacts, approved policy translations and processor obligations need approval.
- Tvx production `zocckgjhgzaxzqoggjfe` has 52 migration history entries. Isolated staging `cbedwukhyxnokakbfewg` had 66 before the candidate privacy migration. A verified restore of the actual encrypted production archive must precede migration rehearsal and production approval.
- Web returned HTTP 200 and version 0.7.0 at https://tovarix-cloud.vercel.app/release.json.
- The existing repository includes Auth, CONTROL AAL2, RLS, financial RPCs and a manual protected GitHub backup workflow. Source evidence does not verify live account recovery, database restoration, tenancy or release readiness.
- Browser storage includes Auth, preferences, IndexedDB and PWA shell caching. CONTROL uses a sealed trusted-device cookie. Verify account switching and classification; verify processor configuration, analytics, replay, licensing, outbound mail, Gemini and payment paths.
- Release work remaining: reconcile the candidate with the approved specification, implement request fulfillment and approved publishing. Verify a real encrypted archive restore and reconcile RLS, financial invariants and migration history. Rehearse both builds and rollback. Obtain owner approval before publication, DB changes and production cutover.

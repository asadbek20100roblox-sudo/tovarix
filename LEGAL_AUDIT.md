# TOVARIX 1.0.0 — Protocol 77 audit checkpoint

Status: PARTIALLY IMPLEMENTED / NEEDS LEGAL REVIEW.

- Candidate baseline: `dbc3108fb59fec920b919c1b006820fe0eb394b9`, including existing CONTROL mobile navigation and TOTP recovery. Final authenticated mobile tests are pending.
- The audit branch holds a preliminary LEGAL_AUDIT.md. The complete 36-section source is required to assess full coverage. Operator details, retention periods, legal contacts, approved policy translations and processor obligations need approval.
- Tvx production `zocckgjhgzaxzqoggjfe` has 52 migration history entries. Isolated staging `cbedwukhyxnokakbfewg` has 66. A verified restore of the actual encrypted production archive must precede migration rehearsal and production approval.
- Web returned HTTP 200 and version 0.7.0 at https://tovarix-cloud.vercel.app/release.json.
- The existing repository includes Auth, CONTROL AAL2, RLS, financial RPCs and a manual protected GitHub backup workflow. Source evidence does not verify live account recovery, database restoration, tenancy or release readiness.
- Browser storage includes Auth, preferences, IndexedDB and PWA shell caching. CONTROL uses a sealed trusted-device cookie. Verify account switching and classification; verify processor configuration, analytics, replay, licensing, outbound mail, Gemini and payment paths.
- Release work remaining: implement and test legal and privacy controls against the approved source. Verify a real encrypted archive restore and reconcile RLS, financial invariants and migration history. Rehearse both builds and rollback. Obtain owner approval before publication, DB changes and production cutover.

# Protocol 77 coverage

The complete 36-section specification is pending. This matrix maps the requirements visible in the release brief.

| Requirement | Status | Evidence or gate |
| --- | --- | --- |
| Legal center and UZ/RU/EN index | IMPLEMENTED | `/legal` points to a noindex document directory listing subjects pending approval. |
| Binding policies, offer, contacts, DPA, processor and AI notices | NEEDS LEGAL REVIEW | Verify applicability, operator, jurisdiction, support channel and approved translations. No binding terms in this candidate. |
| Cookie choices and withdrawal | IMPLEMENTED | Browser-specific allow, decline and custom option. Required local storage remains available. This change introduces no analytics or replay integrations. |
| Consent, marketing preference and account export | PARTIALLY IMPLEMENTED | Own current preferences, history and JSON account export. Operator-specific export of store and customer data, and an AI-processing preference with downstream enforcement, remain open. |
| Account deletion | PARTIALLY IMPLEMENTED | One request per account, status and privileged review. Legal retention review, fulfillment, notifications and final resolution remain open. |
| CONTROL legal administration | PARTIALLY IMPLEMENTED | Versioned draft revisions, language per draft and audit events. Approved publication, release immutable versions and cases with security data await policy and process. |
| Isolation | VERIFIED IN AUTOMATED SQL TESTS | Two independent simulated Auth sessions, AAL1, non-admin, duplicate/deleted/malformed sessions and private grants. Hosted authenticated checks remain separate. |
| Approved backup and production roll-out | BLOCKED | Restore the working database archive, rehearse the upgrade and obtain explicit approval. |
| CODE 76 | PARTIALLY VERIFIED | Existing transitions and reduced-motion behavior retained. See browser results and confirm all ten effects against approved usage. |

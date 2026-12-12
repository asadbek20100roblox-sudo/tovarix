# Data inventory

| Category | Storage | Scope |
| --- | --- | --- |
| Auth and recovery | Supabase Auth | Account ID, email, provider session and MFA. Access through Auth or narrow privileged RPCs. |
| Tenant and membership | PostgreSQL | Business, branches, employees, roles, subscriptions and operational preferences. Tenant RLS. |
| Retail and finance | PostgreSQL | Products, inventory movements, shifts, transactions, debts, returns, suppliers and exports. Tenant and employee rights. |
| Privacy and legal | Private PostgreSQL | Permission preference changes, deletion requests, draft policy revisions and administrative audit metadata. |
| Browser and PWA | Local storage, IndexedDB, Cache Storage | Session, language, theme, browser consent, offline sale intents and static shell. No intentional cache of private API responses. |
| CONTROL | Session storage, optional sealed first-party cookie | Tab session; optional trusted-device continuity. |
| Optional external providers | Edge Functions | Gemini, Telegram, invitation email and payment paths exist. Confirm enablement, processors and terms per environment. |

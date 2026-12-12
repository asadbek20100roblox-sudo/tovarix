# Owner actions for TOVARIX 1.0.0

1. Provide the authoritative 36-section Protocol 77 document and have the legal operator supply and approve the official details, applicable disclosures and records handling.
2. Provision an authorized read-only Tvx PostgreSQL backup credential in GitHub Actions environment `tvx-backup`. The connection workflow reads `TVX_DB_POOLER_HOST`, `TVX_DB_PASSWORD` and optional environment variable `TVX_DB_USER`. The real archive path additionally reads `TVX_BACKUP_PASSPHRASE` and `TVX_BACKUP_STORAGE_SERVICE_ROLE`. Verify the approved storage and independent restore before proceeding. Do not send secrets in messages.
3. If managed Auth/Storage grants block a dedicated backup role, coordinate with the database operator or Supabase, or supply an already authorized database backup connection. The repository's role template is a review artifact for an explicitly approved operation.
4. In the staging Supabase project only, add the exact 1.0.0 Preview redirects and the exact CONTROL Origin described in [the release report](V1.0.0-RELEASE.md#2026-12-12-protocol-77-candidate-checkpoint). Preserve other approved entries and do not add wildcards.
5. Once evidence is complete, separately approve the database migration and production alias switching. Approve binding legal publication only after independent review.

[GitHub environment settings](https://github.com/asadbek20100roblox-sudo/tovarix/settings/environments) · [Tvx backup workflow](https://github.com/asadbek20100roblox-sudo/tovarix/actions/workflows/tvx-backup.yml)

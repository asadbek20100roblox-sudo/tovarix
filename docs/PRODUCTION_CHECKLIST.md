# TOVARIX 1.0.0 release checklist

- [ ] Verify the exact candidate SHA and all CI jobs; obtain protected Web and CONTROL previews using test Supabase only.
- [ ] Restore a real encrypted backup of working Tvx in isolated PostgreSQL. Verify backup completeness, object/function ownership, grants, RLS, financial totals and recovery timing.
- [ ] Reconcile working history against the candidate and rehearse each pending migration against the restored copy. Validate v0.7 compatibility and downgrade behavior before promoting aliases.
- [ ] Verify exact Allowlist URLs and fresh email recovery, ADMIN63 TOTP, trust and revocation. Use synthetic tenants for operational checks.
- [ ] Obtain legal approval for applicable disclosures, operator identity, privacy request fulfillment, data retention and publication.
- [ ] Owner approves production database changes, and then the coordinated production cutover after those gates. Confirm exact Tvx ref and retain both prior Vercel deployments.
- [ ] After both aliases change, confirm live versions, assets, exercise authorized synthetic workflows, and reconcile partial or pending operations before any rollback.

[V1.0.0 operations guide](V1.0.0-RELEASE.md) · [Rollback runbook](ROLLBACK-RUNBOOK.md)

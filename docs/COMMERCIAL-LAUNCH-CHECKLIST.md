# Commercial launch checklist and resumable checkpoint

- [x] Work in the existing commerce branch and keep PR #1 Draft.
- [x] Implement and test the candidate using synthetic local and CI data.
- [x] Reconcile the 50 existing Tvx migration names in order.
- [ ] Verify a Tvx backup and restore in an isolated instance before hosted writes. Run the project-pinned preflight and approve the pending-file digest list. Confirm the schema matches the restored source. Apply only the nine pending migrations in order using the migration service.
- [ ] Deploy the reviewed Edge functions and Web/CONTROL to protected Vercel previews. Check GitHub Login Connection or use pinned-SHA builds. Test two synthetic owners and scoped employee roles, Auth/TOTP, queue replay and the new stock, debt, loyalty and supplier-order workflows.
- [ ] Verify external SMTP, recovery, authorized operator provisioning, legal data residency, recovery objectives and monitoring.
- [ ] Verify live Gemini and Telegram with approved credentials and controlled fixtures. Verify physical hardware against the compatibility matrix.
- [ ] Complete the remaining product modules in the implementation report. Review public access and commercial release separately. `0.8.0-rc.2` is the current candidate. See the [rc.2 verification report](V0.8.0-RC2-REPORT.md) for hosted Gemini evidence and the protected builds.

Local reproduction from a clean checkout: `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run build:control`, `npm audit --audit-level=high`. In an environment with Docker and Chromium, run `scripts/test-beta-flows.sh` and `scripts/restore-drill.sh`. PostgreSQL concurrency uses `npm run test:postgres` with `TOVARIX_TEST_POSTGRES` pointing to a disposable loopback PostgreSQL 17. For hosted read-only inspection pass `--project-ref zocckgjhgzaxzqoggjfe` to `node scripts/check-staging.mjs` with the approved ref and private TLS URL stored outside the repository. Supplying that URL authorizes inspection only. Use the implementation report for provider setup and migration order.

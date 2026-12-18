# Tvx directory recovery check

Use only the approved backup host. Never send a password, private key, backup, session token or database URL through chat or Git. The synthetic drill cannot authorize deployment.

## Capture

Use current libpq clients compatible with the server, a trusted CA, a dedicated private directory outside the checkout (0700), a libpq password file (0600), and the verified OpenPGP recipient. Supply TOVARIX_BACKUP_HOST, TOVARIX_BACKUP_USER, PGPASSFILE, TOVARIX_SECURE_BACKUP_DIR and TOVARIX_BACKUP_RECIPIENT through host configuration. Use direct or session-mode connections. The account needs complete read access to the dump and the checked tables. Schedule off peak because full table hashing reads every row and can hold a long-running snapshot.

Run `bash scripts/backup-tvx-encrypted.sh`. Securely retain both printed SHA-256 values separately from the encrypted archive. The ciphertext checksum binds the archive to the record. The integrity checksum covers ordered table row digests in auth, public and commerce_private, financial totals and security metadata at the exported snapshot. A partial archive or a missing trusted receipt is not a verified backup. Earlier archives without that receipt need independent reconciliation or a fresh capture. Storage objects, external services and cluster roles are outside this database dump.

## Verify in isolation

Use a dedicated local Docker host with protected memory and swap, no inherited remote context, and the approved offline decryption key available through the local GPG agent. Preload a trusted PostgreSQL image matching the source version, locale, extension binaries and roles. Its entrypoint must initialize cluster roles and allow creating an empty database from template0. Supply the immutable local image ID in TOVARIX_RESTORE_IMAGE and sufficient tmpfs capacity in TOVARIX_RESTORE_MB. Never use an untrusted image or archive. No production connection is required on this host.

Run `bash scripts/verify-tvx-encrypted.sh "$archive" "$ciphertext_sha256" "$integrity_sha256"`. No host database is accepted as a target. The disposable instance has no network, shared directories or published ports. The verifier requires successful decryption, owner and grant restoration, matching data, finance and security fingerprints, and a successful directory-only rehearsal with unchanged financial totals and restricted access. Missing roles or extensions must be resolved on the isolated image. Do not suppress restore errors.

Record the checked source, capture time, image ID, archive digest, migration revision and outcome in the restricted release record. Recheck AAL2 and identity controls with dedicated fixtures. A pass does not apply production migrations or enable CONTROL. Obtain separate owner approval before changing Tvx.

## Local regression

`bash tests/verify-encrypted-restore.sh` runs the full flow using synthetic PostgreSQL 17 data and a throwaway recipient. Its two negative tests must reject a truncated archive and a mismatched source digest. Database client shims send the test traffic to a network-isolated disposable PostgreSQL container.

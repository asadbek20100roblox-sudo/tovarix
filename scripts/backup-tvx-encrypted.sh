#!/usr/bin/env bash
# Stream a read-only logical Tvx backup directly into a recipient-encrypted archive.
set -euo pipefail
umask 077

ref=zocckgjhgzaxzqoggjfe
: "${TOVARIX_BACKUP_HOST:?Set the approved Tvx database host}"
: "${TOVARIX_BACKUP_USER:?Set the approved Tvx database user}"
: "${TOVARIX_SECURE_BACKUP_DIR:?Set the closed backup directory}"
: "${TOVARIX_BACKUP_RECIPIENT:?Set the verified OpenPGP recipient fingerprint}"
: "${PGPASSFILE:?Set the private libpq password file outside the checkout}"

[[ "$TOVARIX_BACKUP_RECIPIENT" =~ ^([[:xdigit:]]{40}|[[:xdigit:]]{64})$ ]]
if [[ "$TOVARIX_BACKUP_HOST" == "db.$ref.supabase.co" ]]; then
  [[ "$TOVARIX_BACKUP_USER" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ ]]
else
  [[ "$TOVARIX_BACKUP_HOST" =~ ^[a-z0-9-]+\.pooler\.supabase\.com$ ]]
  [[ "$TOVARIX_BACKUP_USER" == "postgres.$ref" ]]
fi

repo=$(cd "$(dirname "$0")/.." && pwd -P)
destination=$(realpath -e -- "$TOVARIX_SECURE_BACKUP_DIR")
secrets=$(realpath -e -- "$PGPASSFILE")
for path in "$destination" "$secrets"; do
  [[ "$path" != "$repo" && "$path" != "$repo/"* ]]
  [[ -O "$path" ]]
done
[[ -d "$destination" && $(stat -c '%a' -- "$destination") == 700 ]]
[[ -f "$secrets" && $(stat -c '%a' -- "$secrets") == 600 ]]

command -v pg_dump >/dev/null
command -v gpg >/dev/null
archive="$destination/tvx-$(date -u +%Y%m%dT%H%M%SZ).dump.gpg"
partial=$(mktemp "$destination/.tvx-backup.XXXXXX")
trap 'rm -f -- "$partial"' EXIT

# Ignore any inherited libpq host address, service and password shortcut.
unset PGHOSTADDR PGSERVICE PGPASSWORD PGOPTIONS
export PGPASSFILE="$secrets" PGSSLMODE=verify-full PGCONNECT_TIMEOUT=15
export PGSSLROOTCERT="${PGSSLROOTCERT:-system}" PGOPTIONS="-c default_transaction_read_only=on"
pg_dump --no-password --host="$TOVARIX_BACKUP_HOST" --port=5432 --username="$TOVARIX_BACKUP_USER" \
  --dbname=postgres --format=custom --no-owner --lock-wait-timeout=10s \
  | gpg --batch --yes --trust-model always --encrypt --recipient "$TOVARIX_BACKUP_RECIPIENT" --output "$partial"
test -s "$partial"
ln -- "$partial" "$archive"
printf 'Encrypted backup created. Verify by restoring in the approved isolated environment before release.\n'

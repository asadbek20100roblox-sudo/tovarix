#!/usr/bin/env bash
# Never connect to a network database. The two libpq tools are fixture-only shims.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
export GNUPGHOME="$tmp/keys"
mkdir "$GNUPGHOME" "$tmp/archive" "$tmp/tools"
cleanup(){
 if [[ -n ${builder:-} ]]; then docker rm "$builder" >/dev/null 2>&1 || true; fi
 if [[ -n ${image:-} ]]; then docker image rm "$image" >/dev/null 2>&1 || true; fi
 if [[ -n ${fixture:-} ]]; then docker rm -f "$fixture" >/dev/null; fi
 gpgconf --kill gpg-agent || true
 rm -rf -- "$tmp"
}
fixture= builder= image=
trap cleanup EXIT
fixture=$(docker run --rm -d --network none --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=synthetic postgres:17-alpine)
export fixture
for _ in {1..60}; do
 if docker exec "$fixture" pg_isready -U postgres -h 127.0.0.1 >/dev/null; then break; fi
 sleep 1
done
node --input-type=module -e 'import {bootstrap} from "./tests/bootstrap.mjs";await bootstrap(async sql=>process.stdout.write(sql+"\n"),"20261208010000")' |
 docker exec -i "$fixture" psql -U postgres -Xq -v ON_ERROR_STOP=1 >/dev/null
docker exec -i "$fixture" psql -U postgres -Xq -v ON_ERROR_STOP=1 <tests/restore-seed.sql >/dev/null
cat >"$tmp/tools/psql" <<'SH'
#!/usr/bin/env bash
exec docker exec -i "$fixture" psql -XqAt -U postgres -v ON_ERROR_STOP=1
SH
cat >"$tmp/tools/pg_dump" <<'SH'
#!/usr/bin/env bash
for arg in "$@";do
 if [[ $arg == --snapshot=* ]];then exec docker exec "$fixture" pg_dump -Fc -U postgres "$arg";fi
done
exit 1
SH
chmod 700 "$tmp/tools/"*
gpg --batch --pinentry-mode loopback --passphrase '' --quick-generate-key 'Synthetic <test@example.invalid>' rsa2048 encr 1d
export TOVARIX_BACKUP_RECIPIENT=$(gpg --with-colons --list-keys | awk -F: '/^fpr:/{print $10;exit}')
export TOVARIX_BACKUP_HOST=db.zocckgjhgzaxzqoggjfe.supabase.co TOVARIX_BACKUP_USER=fixture
export TOVARIX_SECURE_BACKUP_DIR="$tmp/archive" PGPASSFILE="$tmp/empty"
touch "$PGPASSFILE"
PATH="$tmp/tools:$PATH" timeout 80 bash scripts/backup-tvx-encrypted.sh >"$tmp/receipt"
archive=$(echo "$tmp"/archive/*.dump.gpg)
cipher=$(awk '/^Ciphertext/{print $3}' "$tmp/receipt")
digest=$(awk '/^Integrity/{print $3}' "$tmp/receipt")
echo 'create role authenticated;create role anon;create role service_role;' >"$tmp/roles.sql"
chmod 644 "$tmp/roles.sql"
builder=$(docker create --network none postgres:17-alpine)
docker cp "$tmp/roles.sql" "$builder:/docker-entrypoint-initdb.d/roles.sql"
image=$(docker commit "$builder")
export TOVARIX_RESTORE_IMAGE="$image"
head -c 128 "$archive" >"$tmp/truncated.gpg"
if bash scripts/verify-tvx-encrypted.sh "$tmp/truncated.gpg" "$cipher" "$digest";then exit 1;fi
if bash scripts/verify-tvx-encrypted.sh "$archive" "$cipher" "$cipher";then exit 1;fi
bash scripts/verify-tvx-encrypted.sh "$archive" "$cipher" "$digest"

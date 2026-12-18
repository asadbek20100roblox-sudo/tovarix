#!/usr/bin/env bash
# Accept only a trusted pg_dump and two independently retained verification hashes.
set -euo pipefail
umask 077
[[ $# == 3 ]] || { echo 'Expected archive path, ciphertext SHA256 and source integrity SHA256' >&2; exit 2; }
repo=$(cd "$(dirname "$0")/.." && pwd -P)
source "$repo/scripts/tvx-integrity.sh"
archive=$(realpath -e -- "$1")
[[ -f "$archive" && -O "$archive" && "$archive" != "$repo/"* ]]
[[ $(stat -c %a "$archive") =~ ^[46]00$ && "$2" =~ ^[a-f0-9]{64}$ && "$3" =~ ^[a-f0-9]{64}$ ]]
[[ "$(sha256sum -- "$archive" | cut -d' ' -f1)" == "$2" ]] || { echo 'Archive checksum mismatch' >&2; exit 1; }
# Never allow remote Docker contexts or a connection to a running database.
unset DOCKER_HOST DOCKER_CONTEXT
engine=(docker --host unix:///var/run/docker.sock)
if [[ -S "/run/user/$UID/docker.sock" ]]; then engine=(docker --host "unix:///run/user/$UID/docker.sock"); fi
image=${TOVARIX_RESTORE_IMAGE:?Use a reviewed local PostgreSQL image ID with matching roles and extensions}
[[ "$image" =~ ^sha256:[a-f0-9]{64}$ ]]
size=${TOVARIX_RESTORE_MB:-1024}
[[ "$size" =~ ^[1-9][0-9]{2,5}$ ]]
stage=startup
cleanup(){
  rc=$?
  if [[ -n ${container:-} ]]; then "${engine[@]}" rm -f "$container" >/dev/null || rc=1; fi
  if ((rc)); then echo "Isolated verification failed at $stage" >&2; fi
  exit "$rc"
}
trap cleanup EXIT
container=$("${engine[@]}" run --pull=never --rm -d --network none --log-driver none \
  --security-opt=no-new-privileges --tmpfs /var/lib/postgresql/data:rw,nosuid,nodev,size="${size}m" \
  -e PGDATA=/var/lib/postgresql/data -e POSTGRES_PASSWORD=isolated-drill-only "$image")
localpg(){ "${engine[@]}" exec -i -u postgres "$container" "$@" 2>/dev/null; }
for _ in {1..90}; do
  if localpg pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep 1
done
localpg pg_isready -h 127.0.0.1 -U postgres >/dev/null
localpg createdb -U postgres -T template0 tvx_check
sql(){ localpg psql -XqAt -v ON_ERROR_STOP=1 -U postgres -d tvx_check "$@"; }
stage=restore
# Preserve owners and grants. Reject missing roles, extensions or incomplete dumps.
gpg --batch --no-auto-key-retrieve --decrypt "$archive" 2>/dev/null |
  localpg pg_restore --single-transaction --exit-on-error -U postgres -d tvx_check >/dev/null
stage=reconciliation
actual=$({ echo 'begin isolation level repeatable read read only;'; tvx_checks; } | sql | tvx_digest)
[[ "$actual" == "$3" ]]
stage=directory
before=$(sql < "$repo/tests/restore-finance.sql" | sha256sum)
sql -1 -f - < "$repo/supabase/migrations/20261217183000_control_directory_v2.sql" >/dev/null
[[ "$(sql < "$repo/tests/restore-finance.sql" | sha256sum)" == "$before" ]]
sql >/dev/null <<'SQL'
do $$
declare fn regprocedure;
begin
 foreach fn in array array['public.control_accounts(uuid[],text,text,boolean)'::regprocedure,
    'public.control_directory(text,integer,integer,boolean)'::regprocedure] loop
   if has_function_privilege('anon',fn,'execute') or not has_function_privilege('authenticated',fn,'execute')
    then raise exception 'Unexpected grants'; end if;
 end loop;
 if not (select relrowsecurity from pg_class where oid='commerce_private.directory_state'::regclass)
   or has_table_privilege('authenticated','commerce_private.directory_state','select,insert,update,delete')
   then raise exception 'Unexpected directory access'; end if;
end $$;
SQL
echo 'PASS: supplied archive restored, integrity matched, directory rehearsal and grants checked'

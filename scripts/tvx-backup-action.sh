#!/usr/bin/env bash
# This job deliberately emits status only. Database, crypto and upload diagnostics remain on the runner.
set -Eeuo pipefail
umask 077
mode=${1:-}
[[ "$mode" == synthetic || "$mode" == production || "$mode" == probe ]]
work=$(mktemp -d)
server="tvx-restore-${GITHUB_RUN_ID:-local}-$$"
image=postgres:17-alpine
phase=setup
cleanup() {
  docker rm -f "$server" >/dev/null 2>&1 || true
  rm -rf -- "$work"
}
trap cleanup EXIT
exec 3>&2 2>"$work/diagnostics"
# Only this status descriptor is routed to Actions. PostgreSQL output is captured below.
fail() {
  printf 'Backup failed at phase: %s\n' "$phase" >&3
  if [[ "$mode" == synthetic ]]; then tail -20 "$work/diagnostics" >&3; fi
}
trap 'fail' ERR
ref=zocckgjhgzaxzqoggjfe
stage=cbedwukhyxnokakbfewg
bucket=tvx-encrypted-backups
stage_storage="https://$stage.supabase.co/storage/v1"

if [[ "$mode" != synthetic ]]; then
  phase='validate Tvx database Secrets'
  if [[ -z "${TVX_DB_POOLER_HOST:-}" || -z "${TVX_DB_PASSWORD:-}" ]]; then
    if [[ -z "${TVX_DB_POOLER_HOST:-}" ]]; then echo 'Secret unavailable: TVX_DB_POOLER_HOST' >&3; fi
    if [[ -z "${TVX_DB_PASSWORD:-}" ]]; then echo 'Secret unavailable: TVX_DB_PASSWORD' >&3; fi
    exit 2
  fi
  backup_user=${TVX_DB_USER:-postgres}
  case "$backup_user" in
    postgres|tvx_backup_reader) ;;
    *) echo 'Unsupported Tvx backup login' >&3; exit 2 ;;
  esac
  pooler_user="$backup_user.$ref"
  [[ "$TVX_DB_POOLER_HOST" =~ ^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$ ]]
  [[ "$TVX_DB_PASSWORD" != *$'\n'* && "$TVX_DB_PASSWORD" != *$'\r'* ]]
  escaped=${TVX_DB_PASSWORD//\\/\\\\}
  escaped=${escaped//:/\\:}
  printf '%s:5432:postgres:%s:%s\n' "$TVX_DB_POOLER_HOST" "$pooler_user" "$escaped" > "$work/pgpass"
  unset TVX_DB_PASSWORD escaped
fi

if [[ "$mode" == production ]]; then
  phase='validate encryption and private storage'
  : "${TVX_BACKUP_PASSPHRASE:?}" "${TVX_BACKUP_STORAGE_SERVICE_ROLE:?}"
  [[ "${#TVX_BACKUP_PASSPHRASE}" -ge 32 && "$TVX_BACKUP_PASSPHRASE" != *$'\n'* && "$TVX_BACKUP_PASSPHRASE" != *$'\r'* ]]
  # Check project claims before sending the staging key. TLS and Storage validate the credential.
  python3 - "$stage" <<'PY'
import base64,json,os,sys
try:
    token=os.environ['TVX_BACKUP_STORAGE_SERVICE_ROLE']
    assert '\n' not in token and '\r' not in token
    part=token.split('.')[1]
    data=json.loads(base64.urlsafe_b64decode(part+'='*(-len(part)%4)))
    assert data.get('ref') == sys.argv[1] and data.get('role') == 'service_role'
except Exception:
    sys.exit(1)
PY
  printf 'Authorization: Bearer %s\napikey: %s\n' "$TVX_BACKUP_STORAGE_SERVICE_ROLE" "$TVX_BACKUP_STORAGE_SERVICE_ROLE" > "$work/storage-headers"
  curl --fail --silent --show-error --max-time 20 --header "@$work/storage-headers" \
    "$stage_storage/bucket/$bucket" > "$work/bucket.json"
  python3 - "$work/bucket.json" "$bucket" <<'PY'
import json,sys
with open(sys.argv[1]) as f:
    bucket=json.load(f)
assert bucket.get('id') == sys.argv[2] and bucket.get('public') is False
PY
  printf '%s\n' "$TVX_BACKUP_PASSPHRASE" > "$work/passphrase"
  unset TVX_BACKUP_PASSPHRASE TVX_BACKUP_STORAGE_SERVICE_ROLE
elif [[ "$mode" == synthetic ]]; then
  openssl rand -hex 32 > "$work/passphrase"
fi

schemas=(public commerce_private auth storage supabase_migrations extensions)
flags=()
for schema in "${schemas[@]}"; do flags+=(--schema="$schema"); done

if [[ "$mode" != synthetic ]]; then
  # The only networked PostgreSQL client is pinned to the Tvx session-pooler user and TLS.
  source_db() {
    local tool=$1; shift
    docker run -i --rm --network host --user "$(id -u):$(id -g)" -v "$work/pgpass:/run/tvx-pgpass:ro" \
      -e PGPASSFILE=/run/tvx-pgpass -e PGSSLMODE=verify-full -e PGSSLROOTCERT=system -e PGCONNECT_TIMEOUT=15 \
      -e 'PGOPTIONS=-c default_transaction_read_only=on' "$image" "$tool" \
      -h "$TVX_DB_POOLER_HOST" -p 5432 -U "$pooler_user" -d postgres "$@"
  }
fi

if [[ "$mode" == probe ]]; then
  phase='verify Tvx connection and schema-dump permissions'
  docker pull "$image" >/dev/null
  source_db pg_dump --no-password --schema-only --strict-names "${flags[@]}" --lock-wait-timeout=10s >/dev/null
  echo 'PASS: Tvx PostgreSQL connection and schema-only pg_dump verified. No archive retained.'
  exit 0
fi

phase='start network-isolated PostgreSQL 17'
docker pull "$image" >/dev/null
# No listener is exposed to the host. PostgreSQL data only exists on tmpfs.
docker run --detach --rm --network none --name "$server" \
  --mount type=tmpfs,dst=/var/lib/postgresql/data,tmpfs-size=3221225472 \
  -e POSTGRES_HOST_AUTH_METHOD=trust "$image" -c listen_addresses='' >/dev/null
ready=0
for _ in {1..60}; do
  if docker exec -u postgres "$server" pg_isready -q -h /var/run/postgresql -U postgres; then ready=1; break; fi
  sleep 0.5
done
[[ $ready -eq 1 ]]
local_db() { docker exec -i -u postgres "$server" "$@"; }
if [[ "$mode" == synthetic ]]; then
  local_db createdb tovarix_fixture
  local_db psql -X -q -v ON_ERROR_STOP=1 -d tovarix_fixture <<'SQL' >/dev/null
create role authenticated nologin;
create schema commerce_private;
create schema auth;
create schema storage;
create schema supabase_migrations;
create schema extensions;
create extension pgcrypto with schema extensions;
create table public.sales(id int primary key, amount numeric);
create table auth.users(id text primary key);
create table storage.objects(id int primary key);
create table commerce_private.ledger(id int primary key references public.sales(id));
create table supabase_migrations.schema_migrations(version text primary key);
alter table public.sales enable row level security;
create policy read_sales on public.sales for select to authenticated using (amount > 0);
grant select on public.sales to authenticated;
insert into public.sales values (1,12500);
insert into commerce_private.ledger values (1);
insert into auth.users values ('synthetic');
insert into supabase_migrations.schema_migrations values ('0001');
SQL
  source_db() { local tool=$1; shift; local_db "$tool" -d tovarix_fixture "$@"; }
fi

phase='open a consistent read-only snapshot'
coproc snapshot_connection { source_db psql -XAtq -v ON_ERROR_STOP=1; }
exec {snapshot_out}<&"${snapshot_connection[0]}"
exec {snapshot_in}>&"${snapshot_connection[1]}"
printf '%s\n' 'begin isolation level repeatable read read only;' 'select pg_export_snapshot();' >&"$snapshot_in"
IFS= read -r -t 30 snapshot <&"$snapshot_out"
[[ "$snapshot" =~ ^[A-Fa-f0-9-]+$ ]]
# Each side records row content hashes, relation flags and policies for exactly the archived schemas.
cat > "$work/check.sql" <<'SQL'
set timezone = 'UTC';
select format(
  'select jsonb_build_array(%L,%L,count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'''' order by md5(to_jsonb(t)::text)),''''))) from %I.%I t',
  n.nspname,c.relname,n.nspname,c.relname
) from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','commerce_private','auth','storage','supabase_migrations','extensions')
and c.relkind in ('r','p') order by n.nspname,c.relname
\gexec
select jsonb_build_array(n.nspname,c.relname,c.relkind,c.relrowsecurity,c.relforcerowsecurity)
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','commerce_private','auth','storage','supabase_migrations','extensions')
and c.relkind in ('r','p','v','m','S') order by n.nspname,c.relname;
select jsonb_build_array(schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check)
from pg_policies where schemaname in ('public','commerce_private','auth','storage','supabase_migrations','extensions')
order by schemaname,tablename,policyname;
SQL

phase='dump schema and data and encrypt the archive'
export GNUPGHOME="$work/gnupg"
mkdir -m 700 "$GNUPGHOME"
archive="$work/tvx-postgresql.dump.gpg"
source_db pg_dump --no-password --format=custom --snapshot="$snapshot" --strict-names "${flags[@]}" --lock-wait-timeout=10s \
  | gpg --batch --yes --pinentry-mode loopback --passphrase-file "$work/passphrase" --symmetric --cipher-algo AES256 --compress-algo none --output "$archive"
{
  printf "begin isolation level repeatable read read only;\nset transaction snapshot '%s';\n" "$snapshot"
  cat "$work/check.sql"
  printf '%s\n' 'rollback;'
} | source_db psql -XAtq -v ON_ERROR_STOP=1 > "$work/before"
if [[ "$mode" == production ]]; then
  source_db psql -XAtq -v ON_ERROR_STOP=1 -c \
    "select format('create role %I nologin;',rolname) from pg_roles where rolname <> 'postgres' and rolname !~ '^pg_' order by rolname;" > "$work/roles.sql"
  local_db psql -Xq -v ON_ERROR_STOP=1 -d postgres < "$work/roles.sql" >/dev/null
fi
printf '%s\n' 'rollback;' '\q' >&"$snapshot_in"
test -s "$archive" && test -s "$work/before"
phase='restore encrypted archive in isolated PostgreSQL'
local_db createdb -T template0 tovarix_restored
# A schema-filtered pg_dump emits CREATE SCHEMA public. Remove only the empty default schema in this new container.
local_db psql -Xq -v ON_ERROR_STOP=1 -d tovarix_restored -c 'drop schema public;' >/dev/null
gpg --batch --pinentry-mode loopback --passphrase-file "$work/passphrase" --decrypt "$archive" \
  | local_db pg_restore --exit-on-error --single-transaction -d tovarix_restored >/dev/null
phase='compare schema, data and row-level policies'
local_db psql -XAtq -v ON_ERROR_STOP=1 -d tovarix_restored < "$work/check.sql" > "$work/after"
cmp -s "$work/before" "$work/after"

if [[ "$mode" == production ]]; then
  phase='store verified ciphertext in the private rehearsal bucket'
  [[ $(stat -c %s -- "$archive") -le 52428800 ]]
  object="tvx-$(date -u +%Y%m%dT%H%M%SZ)-${GITHUB_RUN_ID:?}-${GITHUB_RUN_ATTEMPT:?}.dump.gpg"
  curl --fail --silent --show-error --max-time 300 --request POST --header "@$work/storage-headers" \
    --header 'Content-Type: application/octet-stream' --header 'x-upsert: false' \
    --data-binary "@$archive" "$stage_storage/object/$bucket/$object" > "$work/upload-response"
  phase='verify the stored ciphertext'
  curl --fail --silent --show-error --max-time 300 --header "@$work/storage-headers" \
    "$stage_storage/object/authenticated/$bucket/$object" > "$work/downloaded.gpg"
  cmp -s "$archive" "$work/downloaded.gpg"
  printf 'PASS: isolated restore and stored ciphertext verified. Private encrypted object: %s\n' "$object"
else
  printf '%s\n' 'PASS: encryption, isolated PostgreSQL restore and schema/data/RLS comparison on synthetic data'
fi

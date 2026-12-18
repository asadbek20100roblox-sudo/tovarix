#!/usr/bin/env bash
# Runs only inside a new network-isolated, disposable PostgreSQL container.
set -euo pipefail
cd "$(dirname "$0")/.."

# Apply the observed production schema to synthetic data before taking the archive.
baseline=''
if [[ $# -eq 1 && $1 == --tvx-baseline ]]; then
  baseline=20261208010000
  shift
fi
if [[ $# -ne 0 ]]; then
  echo 'No database target or credentials are accepted by this local drill.' >&2
  exit 2
fi
command -v docker >/dev/null
command -v node >/dev/null
container="tovarix-restore-drill-$$"
cleanup() { docker rm -f "$container" >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker run --detach --rm --network none --name "$container" \
  --mount type=tmpfs,dst=/var/lib/postgresql/data,tmpfs-size=268435456 \
  -e POSTGRES_PASSWORD=disposable-restore-only postgres:17-alpine >/dev/null

# The image starts a socket-only bootstrap server and then restarts. Wait for the final listener.
ready=0
for _ in {1..60}; do
  if docker exec -u postgres "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then ready=1; break; fi
  sleep 0.5
done
[[ $ready -eq 1 ]] || { echo 'Disposable PostgreSQL did not start' >&2; exit 1; }

docker exec -u postgres "$container" createdb -U postgres tovarix_source
node --input-type=module -e 'import {bootstrap} from "./tests/bootstrap.mjs"; await bootstrap(async sql => process.stdout.write("begin;\n" + sql + "\ncommit;\n"), process.argv[1] || undefined);' "$baseline" |
  docker exec -i -u postgres "$container" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d tovarix_source >/dev/null
docker exec -i -u postgres "$container" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d tovarix_source \
  < tests/restore-seed.sql >/dev/null

source_snapshot=$(docker exec -i -u postgres "$container" psql -X -A -t -v ON_ERROR_STOP=1 -U postgres -d tovarix_source < tests/restore-snapshot.sql)
source_finance=$(docker exec -i -u postgres "$container" psql -X -A -t -v ON_ERROR_STOP=1 -U postgres -d tovarix_source < tests/restore-finance.sql)
source_security=$(docker exec -i -u postgres "$container" psql -X -A -t -v ON_ERROR_STOP=1 -U postgres -d tovarix_source < tests/restore-security.sql)

backup_start=$(date +%s%3N)
docker exec -i -u postgres -e TOVARIX_BACKUP_DB=tovarix_source "$container" \
  bash -s -- /tmp/tovarix.dump < scripts/backup.sh >/dev/null
docker exec -u postgres "$container" pg_restore --list /tmp/tovarix.dump >/dev/null
backup_end=$(date +%s%3N)
archive_sha=$(docker exec -u postgres "$container" sha256sum /tmp/tovarix.dump | cut -d' ' -f1)
archive_bytes=$(docker exec -u postgres "$container" stat -c %s /tmp/tovarix.dump)

# A truncated archive must fail validation; the original archive remains untouched.
docker exec -u postgres "$container" sh -c 'head -c 128 /tmp/tovarix.dump > /tmp/truncated.dump'
if docker exec -u postgres "$container" pg_restore --list /tmp/truncated.dump >/dev/null 2>&1; then
  echo 'Truncated archive was incorrectly accepted' >&2
  exit 1
fi

restore_start=$(date +%s%3N)
docker exec -u postgres "$container" createdb -U postgres -T template0 tovarix_restored
docker exec -u postgres "$container" pg_restore --exit-on-error --no-owner \
  -U postgres -d tovarix_restored /tmp/tovarix.dump
restored_snapshot=$(docker exec -i -u postgres "$container" psql -X -A -t -v ON_ERROR_STOP=1 -U postgres -d tovarix_restored < tests/restore-snapshot.sql)
restored_finance=$(docker exec -i -u postgres "$container" psql -X -A -t -v ON_ERROR_STOP=1 -U postgres -d tovarix_restored < tests/restore-finance.sql)
restored_security=$(docker exec -i -u postgres "$container" psql -X -A -t -v ON_ERROR_STOP=1 -U postgres -d tovarix_restored < tests/restore-security.sql)
restore_end=$(date +%s%3N)

[[ "$source_snapshot" == "$restored_snapshot" ]] || { echo 'Table row/digest mismatch after restore' >&2; exit 1; }
[[ "$source_finance" == "$restored_finance" ]] || { echo 'Financial totals mismatch after restore' >&2; exit 1; }
if [[ "$source_security" != "$restored_security" ]]; then
  printf '%s\n%s\n' "$source_security" "$restored_security" | node -e '
    let input="";process.stdin.on("data",chunk=>input+=chunk).on("end",()=>{
      const [before,after]=input.trimEnd().split("\n").map(JSON.parse);
      for(const group of Object.keys(before))for(const key of new Set([...Object.keys(before[group]),...Object.keys(after[group])]))
        if(JSON.stringify(before[group][key])!==JSON.stringify(after[group][key]))
          console.error("Mismatch:",group,key,JSON.stringify(before[group][key]),JSON.stringify(after[group][key]));
    });' >&2
  echo 'RLS, policy, function, or ACL mismatch after restore' >&2
  exit 1
fi
[[ "$(docker exec -u postgres "$container" sha256sum /tmp/tovarix.dump | cut -d' ' -f1)" == "$archive_sha" ]] || {
  echo 'Archive changed during restore' >&2; exit 1;
}

printf 'PASS: disposable local restore, full table digests, financial totals and security metadata match\n'
printf 'Archive bytes: %s; SHA-256: %s\n' "$archive_bytes" "$archive_sha"
printf 'Backup elapsed: %sms; restore plus verification elapsed: %sms\n' \
  "$((backup_end-backup_start))" "$((restore_end-restore_start))"
printf 'Financial snapshot: %s\n' "$restored_finance"
printf 'RPO measured for frozen fixture: 0 committed rows before backup; live-service RPO/RTO are NOT measured.\n'

if [[ -n "$baseline" ]]; then
  # Independently rehearse only the pending account migration, without
  # applying any wallet or sales migrations. Use ephemeral synthetic keys.
  scratch=$(mktemp -d)
  trap 'GNUPGHOME="$scratch" gpgconf --kill gpg-agent || true; rm -rf -- "$scratch"; cleanup' EXIT
  export GNUPGHOME="$scratch"
  gpg --batch --pinentry-mode loopback --passphrase '' --quick-generate-key \
    'Synthetic restore <drill@example.invalid>' rsa2048 encr 1d
  docker exec -u postgres "$container" cat /tmp/tovarix.dump |
    gpg --batch --encrypt --recipient drill@example.invalid --output "$scratch/fixture.gpg"
  [[ "$(gpg --batch --decrypt "$scratch/fixture.gpg" | sha256sum | cut -d' ' -f1)" == "$archive_sha" ]]
  docker exec -u postgres "$container" createdb -T template0 directory_only
  gpg --batch --decrypt "$scratch/fixture.gpg" |
    docker exec -i -u postgres "$container" pg_restore --exit-on-error --no-owner -d directory_only
  local_sql() {
    docker exec -i -u postgres "$container" psql -X -At -v ON_ERROR_STOP=1 -d directory_only "$@"
  }
  [[ "$(local_sql < tests/restore-snapshot.sql)" == "$source_snapshot" ]]
  [[ "$(local_sql < tests/restore-security.sql)" == "$source_security" ]]
  local_sql -q -1 -f - < supabase/migrations/20261217183000_control_directory_v2.sql
  local_sql <<'SQL'
begin;
update auth.users set email_confirmed_at=now() where id='00000000-0000-0000-0000-000000000002';
insert into commerce_private.platform_admins(user_id,role) values('00000000-0000-0000-0000-000000000002','SUPER_ADMIN');
insert into auth.sessions values ('83000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
set local request.jwt.claims='{"aal":"aal2","session_id":"83000000-0000-0000-0000-000000000001"}';
do $$
declare ids uuid[]:=array['00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000004']::uuid[];
begin
 if public.control_summary() is not null or has_function_privilege('anon','public.control_accounts(uuid[],text,text,boolean)','EXECUTE')
 then raise exception 'unexpected summary or grant';end if;
 perform public.control_accounts(ids,'archive','Synthetic batch',true);
 if jsonb_array_length(public.control_directory(p_filter=>16))<>2 then raise exception 'missing archive';end if;
 perform public.control_accounts(ids,'unarchive','Synthetic restore',true);
 if jsonb_array_length(public.control_directory(p_filter=>16))<>0 then raise exception 'restore failed';end if;
end $$;
rollback;
SQL
  [[ "$(local_sql < tests/restore-finance.sql)" == "$source_finance" ]]
  echo 'PASS: synthetic OpenPGP restore and isolated directory-only upgrade without wallet'
  node --input-type=module -e 'import {migrate} from "./tests/bootstrap.mjs"; await migrate(async sql => process.stdout.write("begin;\n" + sql + "\ncommit;\n"), {after: process.argv[1]});' "$baseline" |
    docker exec -i -u postgres "$container" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d tovarix_restored >/dev/null
  upgraded_finance=$(docker exec -i -u postgres "$container" psql -X -At -v ON_ERROR_STOP=1 -U postgres -d tovarix_restored < tests/restore-finance.sql)
  [[ "$upgraded_finance" == "$source_finance" ]] || { echo 'Financial reconciliation failed after upgrade' >&2; exit 1; }
  docker exec -i -u postgres "$container" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d tovarix_restored <<'SQL'
do $$
begin
  if to_regprocedure('public.privacy_account(text,uuid,boolean,boolean)') is null
     or has_function_privilege('anon','public.privacy_account(text,uuid,boolean,boolean)','EXECUTE')
     or exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
        where n.nspname in ('public','commerce_private') and c.relkind in ('r','p') and not c.relrowsecurity) then
    raise exception 'Unexpected RLS or RPC configuration after upgrade';
  end if;
end $$;
SQL
  echo 'PASS: synthetic Tvx baseline restored and upgraded; financial totals, RLS and privacy RPC checked'
fi

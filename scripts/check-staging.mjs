#!/usr/bin/env node
// Read-only inspection of the approved Tvx project.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';
import { createHash } from 'node:crypto';

export const PRODUCTION_REF = 'jkjexgcssglzweayztel';
export const TVX_REF = 'zocckgjhgzaxzqoggjfe';
export const SCHOOL_REF = 'qujgsqbyhnsohibpwnmq';
export function migrationPlan(localVersions, appliedVersions) {
  const local = [...localVersions].sort();
  const applied = new Set(appliedVersions);
  return {
    pending: local.filter(version => !applied.has(version)),
    unexpected: [...applied].filter(version => !local.includes(version)).sort(),
    gap: local.some((version, index) => applied.has(version) && local.slice(0, index).some(earlier => !applied.has(earlier))),
  };
}
export function migrationNameConflicts(localFiles, appliedRows) {
  const names = new Map(localFiles.map(file => [file.slice(0,14),file.slice(15,-4)]));
  return appliedRows.filter(row => names.has(row.version) && row.name != null && row.name !== '' && row.name !== names.get(row.version))
    .map(row => ({ version: row.version, localName: names.get(row.version), stagingName: row.name }));
}
// The management API used server timestamps for the original Tvx deployment.
// Recognize only an exact filename stem and retain checks for collisions and order.
export function normalizeMigrationHistory(localFiles, appliedRows) {
  const stems = new Map(localFiles.map(file => [file.slice(0,-4),file.slice(0,14)]));
  const localVersions = new Set(stems.values());
  const seen = new Set(), duplicateVersions = [], aliasedVersions = [];
  let outOfOrder = false, previous = '';
  const rows = appliedRows.map(row => {
    const alias = stems.get(row.name);
    const version = alias && !localVersions.has(row.version) ? alias : row.version;
    if (version !== row.version) aliasedVersions.push({ recorded:row.version, local:version });
    if (seen.has(version)) duplicateVersions.push(version);
    if (version < previous) outOfOrder = true;
    previous=version; seen.add(version);
    return {version,name:alias===version ? row.name.slice(15) : row.name};
  });
  return {rows,duplicateVersions,aliasedVersions,outOfOrder};
}
export function validateTarget(projectRef, connectionString, approvedRef) {
  if (projectRef !== TVX_REF) throw new Error('Only the approved Tvx project ref is accepted.');
  if (approvedRef !== projectRef) throw new Error('A matching TOVARIX_APPROVED_STAGING_REF is required before any connection.');
  if (!connectionString) throw new Error('Set TOVARIX_STAGING_DATABASE_URL outside the repository.');
  let url;
  try { url = new URL(connectionString); } catch { throw new Error('Invalid staging connection URL.'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('Expected a PostgreSQL URL.');
  const host = url.hostname.toLowerCase();
  const direct = host === `db.${projectRef}.supabase.co` && url.username === 'postgres';
  const pooled = /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(host) && url.username === `postgres.${projectRef}`;
  if (!direct && !pooled) throw new Error('Connection host/user does not exactly identify the selected Supabase project.');
  if (url.pathname !== '/postgres' || !url.password || url.hash ||
    !['require','verify-full'].includes(url.searchParams.get('sslmode') ?? '')) {
    throw new Error('Use the staging postgres database with a password and required TLS.');
  }
  if ([PRODUCTION_REF,SCHOOL_REF].some(ref=>decodeURIComponent(connectionString).includes(ref))) throw new Error('Excluded project reference in the connection URL.');
  return url;
}

async function main() {
  const flag = process.argv.indexOf('--project-ref');
  const ref = flag < 0 ? '' : process.argv[flag + 1];
  validateTarget(ref, process.env.TOVARIX_STAGING_DATABASE_URL, process.env.TOVARIX_APPROVED_STAGING_REF);
  const migrations = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'migrations');
  const local = readdirSync(migrations).filter(name => /^\d{14}_.+\.sql$/.test(name)).sort();
  const versions = local.map(name => name.slice(0, 14));
  if (new Set(versions).size !== versions.length) throw new Error('Duplicate local migration version.');
  const db = new pg.Client({ connectionString: process.env.TOVARIX_STAGING_DATABASE_URL,
    application_name: 'tovarix-staging-readonly-preflight', statement_timeout: 10000,
    options: '-c default_transaction_read_only=on' });
  await db.connect();
  let transactionOpen = false;
  try {
    await db.query('begin transaction read only');
    transactionOpen = true;
    const historyExists = (await db.query("select to_regclass('supabase_migrations.schema_migrations') is not null as present")).rows[0].present;
    if (!historyExists) throw new Error('Supabase migration history is absent; stop and investigate the selected database.');
    const hasName = (await db.query("select exists(select 1 from information_schema.columns where table_schema='supabase_migrations' and table_name='schema_migrations' and column_name='name') as present")).rows[0].present;
    const history = (await db.query(`select version::text, ${hasName ? 'name' : 'null::text as name'} from supabase_migrations.schema_migrations order by version`)).rows;
    const normalized = normalizeMigrationHistory(local, history);
    const applied = normalized.rows.map(row => row.version);
    const plan = migrationPlan(versions, applied);
    const conflictingNames = migrationNameConflicts(local, normalized.rows);
    const rls = (await db.query("select n.nspname,c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','commerce_private') and c.relkind='r' and not c.relrowsecurity order by 1,2")).rows;
    const noPolicies = (await db.query("select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace left join pg_policies p on p.schemaname=n.nspname and p.tablename=c.relname where n.nspname='public' and c.relkind='r' group by c.relname having count(p.policyname)=0 order by c.relname")).rows;
    const unsafeDefiners = (await db.query("select n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','commerce_private') and p.prosecdef and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) setting where setting in ('search_path=','search_path=\"\"'))) order by 1,2")).rows;
    const sensitive = ['onboard_business','purchase_settled','expense_paid','repay_debt_at_store','return_credit_sale','partial_credit_return','checkout_on_account','control_platform'];
    const anonymous = (await db.query("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any($1) and has_function_privilege('anon',p.oid,'EXECUTE') order by p.proname", [sensitive])).rows;
    const privateTables = (await db.query("select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='commerce_private' and c.relkind='r' and (has_table_privilege('anon',c.oid,'SELECT') or has_table_privilege('authenticated',c.oid,'SELECT')) order by c.relname")).rows;
    await db.query('rollback');
    transactionOpen = false;
    const output = { projectRef: ref, localMigrations: local.length, appliedMigrations: applied.length,
      pendingFiles: local.filter(name => plan.pending.includes(name.slice(0,14))),
      pendingSha256: Object.fromEntries(local.filter(name => plan.pending.includes(name.slice(0,14)))
        .map(name => [name,createHash('sha256').update(readFileSync(path.join(migrations,name))).digest('hex')])),
      aliasedVersions: normalized.aliasedVersions, duplicateVersions: normalized.duplicateVersions, historyOutOfOrder: normalized.outOfOrder,
      unexpectedVersions: plan.unexpected, appliedHistoryHasGap: plan.gap, conflictingNames,
      appliedContentVerification: 'NOT AVAILABLE: Supabase migration history is not a trusted file checksum',
      tablesWithoutRls: rls, publicTablesWithoutPolicies: noPolicies, definersWithoutPinnedSearchPath: unsafeDefiners,
      sensitiveRpcsCallableByAnon: anonymous, readablePrivateTables: privateTables };
    process.stdout.write(JSON.stringify(output, null, 2) + '\n');
    if (normalized.outOfOrder || normalized.duplicateVersions.length || plan.unexpected.length || plan.gap || conflictingNames.length || rls.length || noPolicies.length || unsafeDefiners.length || anonymous.length || privateTables.length) process.exitCode = 2;
  } finally {
    if (transactionOpen) { try { await db.query('rollback'); } catch { /* connection may already be closed */ } }
    await db.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => { console.error('Staging preflight stopped. Check target, approval, TLS and catalog locally; do not share connection details.'); process.exitCode = 2; });
}

#!/usr/bin/env node
// Read-only staging inspection. Never accepts the production project reference.
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';

export const PRODUCTION_REF = 'jkjexgcssglzweayztel';
export function migrationPlan(localVersions, appliedVersions) {
  const local = [...localVersions].sort();
  const applied = new Set(appliedVersions);
  return {
    pending: local.filter(version => !applied.has(version)),
    unexpected: [...applied].filter(version => !local.includes(version)).sort(),
    gap: local.some((version, index) => applied.has(version) && local.slice(0, index).some(earlier => !applied.has(earlier))),
  };
}
export function validateTarget(projectRef, connectionString) {
  if (!/^[a-z0-9]{20}$/.test(projectRef ?? '') || projectRef === PRODUCTION_REF) {
    throw new Error('Provide a distinct 20-character staging project ref with --project-ref.');
  }
  if (!connectionString) throw new Error('Set TOVARIX_STAGING_DATABASE_URL outside the repository.');
  let url;
  try { url = new URL(connectionString); } catch { throw new Error('Invalid staging connection URL.'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('Expected a PostgreSQL URL.');
  const identity = `${url.hostname} ${decodeURIComponent(url.username)}`;
  if (identity.includes(PRODUCTION_REF) || !identity.includes(projectRef)) {
    throw new Error('Connection host/user does not identify the selected staging project.');
  }
  return url;
}

async function main() {
  const flag = process.argv.indexOf('--project-ref');
  const ref = flag < 0 ? '' : process.argv[flag + 1];
  validateTarget(ref, process.env.TOVARIX_STAGING_DATABASE_URL);
  const migrations = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'migrations');
  const local = readdirSync(migrations).filter(name => /^\d{14}_.+\.sql$/.test(name)).sort();
  const versions = local.map(name => name.slice(0, 14));
  if (new Set(versions).size !== versions.length) throw new Error('Duplicate local migration version.');
  const db = new pg.Client({ connectionString: process.env.TOVARIX_STAGING_DATABASE_URL, application_name: 'tovarix-staging-readonly-preflight', statement_timeout: 10000 });
  await db.connect();
  let transactionOpen = false;
  try {
    await db.query('begin transaction read only');
    transactionOpen = true;
    const historyExists = (await db.query("select to_regclass('supabase_migrations.schema_migrations') is not null as present")).rows[0].present;
    if (!historyExists) throw new Error('Supabase migration history is absent; stop and investigate the selected database.');
    const applied = (await db.query('select version::text from supabase_migrations.schema_migrations order by version')).rows.map(row => row.version);
    const plan = migrationPlan(versions, applied);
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
      unexpectedVersions: plan.unexpected, appliedHistoryHasGap: plan.gap,
      tablesWithoutRls: rls, publicTablesWithoutPolicies: noPolicies, definersWithoutPinnedSearchPath: unsafeDefiners,
      sensitiveRpcsCallableByAnon: anonymous, readablePrivateTables: privateTables };
    process.stdout.write(JSON.stringify(output, null, 2) + '\n');
    if (plan.unexpected.length || plan.gap || rls.length || noPolicies.length || unsafeDefiners.length || anonymous.length || privateTables.length) process.exitCode = 2;
  } finally {
    if (transactionOpen) { try { await db.query('rollback'); } catch { /* connection may already be closed */ } }
    await db.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(`Staging preflight stopped: ${error.message}`); process.exitCode = 2; });
}

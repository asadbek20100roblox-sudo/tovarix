import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import ts from 'typescript';
import { bootstrap } from './bootstrap.mjs';
import { migrationPlan, migrationNameConflicts, validateTarget, normalizeMigrationHistory, PRODUCTION_REF, TVX_REF, SCHOOL_REF } from '../scripts/check-staging.mjs';

test('staging target guard rejects production and migration plan never masks gaps', () => {
  const ref=TVX_REF;
  const direct=`postgres://postgres:pass@db.${ref}.supabase.co/postgres?sslmode=require`;
  assert.throws(() => validateTarget(PRODUCTION_REF, `postgres://postgres:pass@db.${PRODUCTION_REF}.supabase.co/postgres`,PRODUCTION_REF), /approved Tvx/);
  assert.throws(() => validateTarget(ref,direct), /APPROVED_STAGING_REF/);
  assert.throws(() => validateTarget(SCHOOL_REF,direct,SCHOOL_REF), /approved Tvx/);
  const local=['20261127055511_commerce.sql','20261203100000_financial_integrity.sql'];
  const management=[{version:'20261208182809',name:'20261127055511_commerce'},
    {version:'20261208183214',name:'20261203100000_financial_integrity'}];
  const aliased=normalizeMigrationHistory(local,management);
  assert.deepEqual(aliased.rows,[{version:'20261127055511',name:'commerce'},{version:'20261203100000',name:'financial_integrity'}]);
  assert.equal(normalizeMigrationHistory(local,[...management].reverse()).outOfOrder,true);
  assert.deepEqual(normalizeMigrationHistory(local,[...management,management[1]]).duplicateVersions,['20261203100000']);

  assert.throws(() => validateTarget(ref, `postgres://postgres:pass@db.${PRODUCTION_REF}.supabase.co/postgres?sslmode=require`,ref), /does not exactly identify/);
  assert.throws(() => validateTarget(ref, `postgres://postgres:pass@db.${ref}.supabase.co.evil.test/postgres?sslmode=require`,ref), /does not exactly identify/);
  assert.throws(() => validateTarget(ref, `postgres://postgres:pass@db.${ref}.supabase.co/postgres?sslmode=disable`,ref), /required TLS/);
  assert.throws(() => validateTarget(ref, `postgres://postgres:pass@db.${ref}.supabase.co/other?sslmode=require`,ref), /staging postgres/);
  assert.doesNotThrow(() => validateTarget(ref,direct,ref));
  assert.doesNotThrow(() => validateTarget(ref,`postgres://postgres.${ref}:pass@aws-0-ap-south-1.pooler.supabase.com/postgres?sslmode=require`,ref));
  assert.deepEqual(migrationPlan(['1','2','3'], ['1']), { pending: ['2','3'], unexpected: [], gap: false });
  assert.deepEqual(migrationPlan(['1','2','3'], ['1','3']), { pending: ['2'], unexpected: [], gap: true });
  assert.deepEqual(migrationPlan(['1','2'], ['1','9']), { pending: ['2'], unexpected: ['9'], gap: false });
  assert.deepEqual(migrationNameConflicts(['20261203100000_financial_integrity.sql'],[
    {version:'20261203100000',name:'different_sql'},
  ]),[{version:'20261203100000',localName:'financial_integrity',stagingName:'different_sql'}]);
});

test('all migrations form a secure callable catalog and direct client RPC keys match SQL', async () => {
  const files = readdirSync('supabase/migrations').filter(name => /^\d{14}_.+\.sql$/.test(name)).sort();
  assert.equal(files.length,85);
  assert.ok(files.includes('20261225140000_product_models_plus.sql'));
  assert.ok(files.includes('20261225090000_staff_login.sql'));
  assert.ok(files.includes('20261222090000_smart_business.sql'));
  assert.ok(files.includes('20261212100000_privacy_account.sql'));
  assert.ok(files.includes('20261210100000_control_retail_metrics.sql'));
  assert.ok(files.includes('20261210100100_stocktake_replay.sql'));
  assert.ok(files.includes('20261203090000_control_security.sql'));
  assert.ok(files.includes('20261203100000_financial_integrity.sql'));
  assert.equal(new Set(files.map(name => name.slice(0,14))).size, files.length);
  const db = new PGlite();
  try {
    await bootstrap(sql => db.exec(sql));
    const query = async sql => (await db.query(sql)).rows;
    assert.deepEqual(await query("select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','commerce_private') and c.relkind='r' and not c.relrowsecurity"), []);
    assert.deepEqual(await query("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','commerce_private') and p.prosecdef and (p.proconfig is null or not exists(select 1 from unnest(p.proconfig) setting where setting in ('search_path=','search_path=\"\"')))"), []);
    const sensitive = ['product_model_access','product_model_reserve','product_model_finish','prepare_staff_login','ai_reserve','ai_settle','retail_mark','control_retail_settings','shop_settlement','retail_access','receipt_brand','retail_prices','smart_ai_operation','smart_ai_access','control_smart_ai','smart_stock','smart_control','smart_telegram','signup_trial_available','onboard_with_choice','control_accounts','control_summary','control_directory','retail_policy','balance_requests','shop_balance','renew_balances','smart_business','demo_catalog','customer_balance_index','manage_barcodes','instalment_plan','import_opening','onboard_business','purchase_settled','expense_paid','repay_debt_at_store','return_credit_sale','partial_credit_return','checkout_on_account','control_platform','control_integration_health','count_stock_once','privacy_account','control_privacy_requests','control_legal_drafts'];
    assert.deepEqual((await db.query("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any($1) and has_function_privilege('anon',p.oid,'EXECUTE')", [sensitive])).rows, []);
    assert.deepEqual(await query("select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='commerce_private' and c.relkind='r' and (has_table_privilege('anon',c.oid,'SELECT') or has_table_privilege('authenticated',c.oid,'SELECT'))"), []);
    const routines = await query("select proname,pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'");
    const signatures = new Map();
    for (const routine of routines) {
      const names = new Set([...routine.args.matchAll(/(?:^|, )([a-z_][a-z_0-9]*) /g)].map(match => match[1]));
      signatures.set(routine.proname, [...(signatures.get(routine.proname) ?? []), names]);
    }
    const mismatches = [];
    for (const file of readdirSync('src').filter(name => name.endsWith('.tsx'))) {
      const source = ts.createSourceFile(file, readFileSync('src/' + file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      function visit(node) {
        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'rpc'
          && ts.isStringLiteral(node.arguments[0]) && node.arguments[1] && ts.isObjectLiteralExpression(node.arguments[1])) {
          const name = node.arguments[0].text;
          const supplied = node.arguments[1].properties.filter(ts.isPropertyAssignment).map(property => property.name.getText(source));
          if (!(signatures.get(name) ?? []).some(signature => supplied.every(key => signature.has(key)))) mismatches.push(`${file}: ${name}(${supplied.join(',')})`);
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
    assert.deepEqual(mismatches, []);
  } finally { await db.close(); }
});

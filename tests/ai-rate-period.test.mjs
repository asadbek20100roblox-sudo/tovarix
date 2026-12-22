import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login } from './bootstrap.mjs';
import { reportPeriod } from '../src/report-period.ts';

test('AI calendar dates follow Tashkent and custom end is inclusive', () => {
  const now = new Date('2026-12-08T20:00:00Z');
  assert.deepEqual(reportPeriod('today', '', '', now), { from: '2026-12-09', until: '2026-12-10' });
  assert.deepEqual(reportPeriod('yesterday', '', '', now), { from: '2026-12-08', until: '2026-12-09' });
  assert.deepEqual(reportPeriod('custom', '2024-02-29', '2024-02-29', now), { from: '2024-02-29', until: '2024-03-01' });
  assert.equal(reportPeriod('custom', '2026-02-30', '2026-03-01', now), null);
  assert.equal(reportPeriod('custom', '2026-01-01', '2026-06-01', now), null);
});

test('per-user AI cap atomically limits reservations and period respects tenant isolation', async () => {
  const db = new PGlite();
  try {
    await bootstrap(sql => db.exec(sql));
    await db.exec(login(1));
    const { rows: [{ id }] } = await db.query("select public.open_business('Synthetic AI','Main') id");
    const ask = () => db.query('select public.ai_context($1)', [id]);
    await assert.rejects(ask(), /AI disabled/);
    await db.exec('reset role; update commerce_private.platform_settings set ai_enabled=true,ai_daily_budget=100; update commerce_private.ai_plan_limits set daily_requests=20');
    assert.equal((await db.query('select count(*) n from commerce_private.ai_user_window')).rows[0].n, 0);
    await db.exec(login(1));
    for (let n = 0; n < 6; n++) await ask();
    await assert.rejects(ask(), /AI user rate exceeded/);
    await assert.rejects(db.query('select commerce_private.ai_context_business_budget($1)', [id]), /permission denied/);
    const period = () => db.query("select public.ai_report_period($1,'2026-12-01','2026-12-08') report", [id]);
    const data = (await period()).rows[0].report;
    assert.equal(data.previous_from, '2026-11-24');
    assert.equal(data.timezone, 'Asia/Tashkent');
    assert.equal(data.current.revenue, 0);
    await assert.rejects(db.query("select public.ai_report_period($1,'2026-01-01','2026-12-08')", [id]), /invalid period/);
    await db.exec(login(2));
    await assert.rejects(period(), /permission denied/);
    await assert.rejects(ask(), /permission denied/);
    await db.exec('reset role');
    assert.equal((await db.query('select count from commerce_private.ai_usage')).rows.length, 0);
    assert.equal((await db.query('select count(*) n from commerce_private.ai_holds')).rows[0].n, 6);
  } finally { await db.close(); }
});

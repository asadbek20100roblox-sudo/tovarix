import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login, user } from './bootstrap.mjs';

test('privacy is scoped to a live account and replays preserve one request', async () => {
  const db = new PGlite();
  const first = '11000000-0000-0000-0000-000000000001';
  const second = '11000000-0000-0000-0000-000000000002';
  const signIn = (index, session) => db.exec(`reset role; ${login(index)}; set request.jwt.claims = '${JSON.stringify({ session_id: session })}'`);
  const privacy = async (action, index, analytics = null, marketing = null) =>
    (await db.query('select public.privacy_account($1, $2, $3, $4) result', [action, user(index), analytics, marketing])).rows[0].result;
  try {
    await bootstrap(sql => db.exec(sql));
    await db.exec(`insert into auth.sessions(id,user_id) values ('${first}','${user(1)}'),('${second}','${user(2)}')`);
    await db.exec('set role anon');
    await assert.rejects(privacy('read', 1), { code: '42501' });

    await signIn(1, first);
    assert.equal((await privacy('read', 1)).analytics, false);
    await assert.rejects(privacy('set_preferences', 1, true), { code: '22023' });
    await privacy('set_preferences', 1, true, true);
    await privacy('set_preferences', 1, true, true);
    await privacy('set_preferences', 1, false, false);
    const request = (await privacy('request_deletion', 1)).deletion.id;
    assert.equal((await privacy('request_deletion', 1)).deletion.id, request);
    const archive = await privacy('export', 1);
    assert.equal(archive.account.id, user(1));
    assert.equal(archive.history.length, 2);
    assert.equal(archive.analytics, false);
    await assert.rejects(db.query('select * from commerce_private.account_deletion_requests'), { code: '42501' });

    await signIn(2, second);
    const own = await privacy('export', 2);
    assert.equal(own.account.id, user(2));
    assert.equal(own.deletion, null);
    assert.deepEqual(own.history, []);
    await assert.rejects(privacy('export', 1), { code: '42501' });
    await signIn(2, first);
    await assert.rejects(privacy('read', 2), { code: '42501' });
    await signIn(1, 'bad-session-id');
    await assert.rejects(privacy('read', 1), { code: '42501' });
    await db.exec(`reset role; delete from auth.sessions where id = '${first}'`);
    await signIn(1, first);
    await assert.rejects(privacy('export', 1), { code: '42501' });
  } finally {
    await db.close();
  }
});

test('only a live AAL2 SUPER_ADMIN can review deletion requests or append a legal draft', async () => {
  const db = new PGlite();
  const session = '11000000-0000-0000-0000-000000000001';
  const request = '12000000-0000-0000-0000-000000000001';
  const signIn = aal => db.exec(`reset role; ${login(1)}; set request.jwt.claims = '${JSON.stringify({ session_id: session, aal })}'`);
  const review = async (id = null) =>
    (await db.query('select public.control_privacy_requests($1) result', [id])).rows[0].result;
  const draft = async (body = null) =>
    (await db.query("select public.control_legal_drafts('privacy','uz',$1) result", [body])).rows[0].result;
  try {
    await bootstrap(sql => db.exec(sql));
    await db.exec(`insert into auth.sessions(id,user_id) values ('${session}','${user(1)}');
      insert into commerce_private.account_deletion_requests(id,account_id) values ('${request}','${user(2)}')`);
    await signIn('aal2');
    await assert.rejects(review(), { code: '42501' });
    await assert.rejects(draft(), { code: '42501' });
    await db.exec(`reset role; insert into commerce_private.platform_admins(user_id,role) values ('${user(1)}','SUPER_ADMIN')`);
    await signIn('aal1');
    await assert.rejects(review(request), { code: '42501' });
    await assert.rejects(draft('first'), { code: '42501' });
    await signIn('aal2');
    assert.equal((await review())[0].reviewed_at, null);
    const reviewedAt = (await review(request))[0].reviewed_at;
    assert.ok(reviewedAt);
    assert.equal((await review(request))[0].reviewed_at, reviewedAt);
    await draft('first');
    const revisions = await draft('second');
    assert.deepEqual(revisions.map(row => row.body), ['second', 'first']);
    await assert.rejects(db.query("update commerce_private.legal_draft_revisions set body = 'unexpected'"), { code: '42501' });
    await db.exec('reset role');
    assert.deepEqual((await db.query("select action from commerce_private.platform_audit where action like 'legal.%' or action like 'privacy.%' order by id")).rows,
      [{ action: 'privacy.deletion.reviewed' }, { action: 'legal.draft.created' }, { action: 'legal.draft.created' }]);
    await db.exec(`delete from auth.sessions where id = '${session}'`);
    await signIn('aal2');
    await assert.rejects(review(), { code: '42501' });
    await assert.rejects(draft('third'), { code: '42501' });
  } finally {
    await db.close();
  }
});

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

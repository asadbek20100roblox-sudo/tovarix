import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login } from './bootstrap.mjs';
import { matchesTelegramSecret, readPairing } from '../supabase/functions/tovarix-telegram/protocol.ts';

test('Telegram rejects missing secrets and only parses private pairing updates', () => {
  const secret = 'a'.repeat(32);
  assert.equal(matchesTelegramSecret(secret, secret), true);
  assert.equal(matchesTelegramSecret(secret, undefined), false);
  assert.equal(matchesTelegramSecret(secret, 'a'.repeat(31)+'b'), false);
  const payload = { update_id: 1, message: { text: '/start ' + secret, chat: { id: 10, type: 'private' } } };
  assert.deepEqual(readPairing(payload), { p_update: 1, p_chat: 10, p_token: secret });
  payload.message.chat.type = 'group';
  assert.equal(readPairing(payload), null);
});

test('Telegram tokens are single-use, owner-scoped and produce a single dispatch claim', async () => {
  const db = new PGlite();
  try {
    await bootstrap(sql=>db.exec(sql));
    await db.exec(login(1));
    const { rows:[{ id }] } = await db.query("select public.open_business('Telegram fixture','Main') id");
    const pair = async () => (await db.query("select public.telegram_settings($1,'pair') data",[id])).rows[0].data.token;
    const expired = await pair();
    await db.exec('reset role; update commerce_private.telegram_accounts set expires_at=now()-interval \'1 minute\'; set role service_role');
    const use = async (update,chat,token) => (await db.query('select public.telegram_accept($1,$2,$3) linked',[update,chat,token])).rows[0].linked;
    assert.equal(await use(1,101,expired), false);
    await db.exec(login(2));
    await assert.rejects(pair(),/permission denied/);
    await db.exec(login(1));
    const token=await pair();
    await assert.rejects(use(2,101,token),/permission denied/);
    await db.exec('set role service_role');
    assert.equal(await use(1,101,token), false,'same provider event is not reused');
    assert.equal(await use(2,101,token), true);
    assert.equal(await use(3,202,token), false);
    await db.exec(login(1));
    await db.query("select public.telegram_settings($1,'save',true,false,0::smallint,0::smallint)",[id]);
    await db.exec('reset role;update commerce_private.smart_flags set reports=true');
    await db.query("insert into commerce_private.telegram_outbox(business_id,event) values($1,'refund')",[id]);
    await db.exec('set role service_role');
    const { rows } = await db.query('select * from public.telegram_dispatch()');
    assert.equal(rows.length,1);
    assert.equal(Number(rows[0].chat_id),101);
    assert.equal((await db.query('select * from public.telegram_dispatch()')).rows.length,0);
    const allowed=async chat=>(await db.query("select public.telegram_allowed($1,$2) as ok",[rows[0].id,chat])).rows[0].ok;
    assert.equal(await allowed(101),true);
    assert.equal(await allowed(202),false);
    await db.exec(login(1));
    await assert.rejects(allowed(101),/permission denied/);
    await db.query("select public.telegram_settings($1,'unlink')",[id]);
    await db.exec('set role service_role');
    assert.equal(await allowed(101),false);
    await db.query('select public.telegram_delivery($1,false)',[rows[0].id]);
    await db.exec(login(1));
    const state=await db.query('select public.telegram_settings($1) data',[id]);
    assert.equal(state.rows[0].data.uncertain,1);
  } finally {await db.close();}
});

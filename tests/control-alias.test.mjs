import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login, user } from './bootstrap.mjs';

test('CONTROL alias requires service access and a confirmed bound owner, with a bounded attempt window', async () => {
  const db = new PGlite();
  try {
    await bootstrap(sql => db.exec(sql));
    const resolve = async () => (await db.query("select public.control_login_target('ADMIN63') email")).rows[0].email;
    await db.exec(login(1));
    await assert.rejects(resolve(), /permission denied/);
    for (const name of ['public.control_login_target(text)','public.control_password_verified(text,uuid)']) {
      assert.equal((await db.query("select has_function_privilege('authenticated',$1,'EXECUTE') allowed",[name])).rows[0].allowed,false);
      assert.equal((await db.query("select has_function_privilege('anon',$1,'EXECUTE') allowed",[name])).rows[0].allowed,false);
    }
    await db.exec('set role service_role');
    assert.equal(await resolve(), null);
    await db.exec(`reset role; update auth.users set email='synthetic@example.com',email_confirmed_at=null where id='${user(1)}';
      insert into commerce_private.platform_admins(user_id,role,login_alias) values('${user(1)}','SUPER_ADMIN','ADMIN63');
      set role service_role`);
    assert.equal(await resolve(), null);
    await db.exec(`reset role; update auth.users set email_confirmed_at=now() where id='${user(1)}'; set role service_role`);
    assert.equal((await db.query("select public.control_login_target('WRONG63') email")).rows[0].email,null);
    assert.equal((await db.query("select public.control_password_verified('WRONG63',$1) allowed",[user(1)])).rows[0].allowed,false);
    for (let i=0;i<8;i++) assert.equal(await resolve(), 'synthetic@example.com');
    assert.equal(await resolve(), null);
    await db.exec('reset role');
    assert.equal((await db.query("select count(*)::int n from commerce_private.control_login_limits where user_id=$1",[user(1)])).rows[0].n,1);
  } finally { await db.close(); }
});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap,login,user } from './bootstrap.mjs';

test('operator approval binds a verified existing UID once, with no application-role path',async()=>{
  const db=new PGlite();
  try {
    await bootstrap(sql=>db.exec(sql),'20261210090100');
    const template=await readFile('scripts/approve-control-owner.sql','utf8');
    const apply=(uid,email)=>db.exec(template.replaceAll('__VERIFIED_UID__',uid).replaceAll('__VERIFIED_EMAIL__',email));
    await db.query("update auth.users set email='owner@example.test' where id=$1",[user(1)]);
    await db.query("update auth.users set email='other@example.test',email_confirmed_at=now() where id=$1",[user(2)]);
    await db.exec(login(1));
    await assert.rejects(apply(user(1),'owner@example.test'),/trusted project administrator/);
    await db.exec('rollback; reset role');
    await assert.rejects(apply(user(1),'other@example.test'),/does not match/);
    await db.exec('rollback');
    await db.query("insert into commerce_private.platform_admins(user_id,role) values($1,'SUPER_ADMIN')",[user(2)]);
    await assert.rejects(apply(user(1),'owner@example.test'),/Another active/);
    await db.exec('rollback');
    await db.query('delete from commerce_private.platform_admins where user_id=$1',[user(2)]);
    await apply(user(1),'owner@example.test');
    await apply(user(1),'owner@example.test');
    const { rows:[row] }=await db.query(`select
      (select count(*)::int from commerce_private.platform_admins where login_alias='ADMIN63' and user_id=$1) bound,
      (select count(*)::int from commerce_private.platform_audit where action='control.owner.alias.bound') events,
      (select count(*)::int from auth.users) users`,[user(1)]);
    assert.deepEqual(row,{bound:1,events:1,users:4});
    await db.query('delete from commerce_private.platform_admins where user_id=$1',[user(1)]);
    await assert.rejects(apply(user(1),'owner@example.test'),/already been consumed/);
    await db.exec('rollback');
  } finally { await db.close(); }
});

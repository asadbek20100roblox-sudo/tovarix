import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login, user } from './bootstrap.mjs';

const session = index => `81000000-0000-0000-0000-00000000000${index}`;
const claims = (index, level='aal2') => `set request.jwt.claims='{"aal":"${level}","session_id":"${session(index)}"}'`;

test('CONTROL read and write RPCs reject ordinary, unconfirmed, lower-role, banned and revoked sessions', async () => {
  const db = new PGlite();
  try {
    await bootstrap(sql => db.exec(sql));
    const q = (sql, args=[]) => db.query(sql,args);
    await db.exec(login(1));
    const business = (await q("select public.open_business('Synthetic Control Audit','Main') id")).rows[0].id;
    const ticket = (await q("insert into public.support_tickets(business_id,subject,message) values($1,'Synthetic','Synthetic') returning id",[business])).rows[0].id;
    await db.exec(`reset role;
      update auth.users set email_confirmed_at=now() where id in ('${user(2)}','${user(3)}');
      insert into commerce_private.platform_admins(user_id,role) values('${user(2)}','ADMIN'),('${user(3)}','SUPER_ADMIN'),('${user(4)}','SUPER_ADMIN');
      insert into auth.sessions(id,user_id) values('${session(1)}','${user(1)}'),('${session(2)}','${user(2)}'),('${session(3)}','${user(3)}'),('${session(4)}','${user(4)}');`);
    const overview = async () => (await q('select public.platform_overview() value')).rows[0].value;
    const eligible = async () => (await q('select public.control_eligible() value')).rows[0].value;
    const resolve = () => q('select public.resolve_ticket($1,$2)',[ticket,'Synthetic resolution']);
    const platform = () => q("select public.control_platform('users')");
    const privatePlatform = () => q("select commerce_private.control_platform('users','',0,null,'{}')");
    const ai = () => q("select public.control_ai('get')");
    const promo = () => q("select public.control_promos('list')");
    const subscription = () => q("select public.manage_manual_subscription(null,'list')");
    const asUser = async (index, level='aal2') => db.exec(`${login(index)}; ${claims(index,level)}`);
    await asUser(1);
    assert.equal(await eligible(),false);
    assert.equal(await overview(),null);
    await assert.rejects(resolve(),/permission denied/);
    await asUser(2);
    assert.equal(await eligible(),false);
    assert.equal(await overview(),null);
    await assert.rejects(resolve(),/permission denied/);
    await assert.rejects(platform(),/permission denied/);
    await assert.rejects(privatePlatform(),/permission denied/);
    await asUser(4);
    assert.equal(await eligible(),false);
    assert.equal(await overview(),null);
    await asUser(3,'aal1');
    assert.equal(await eligible(),true); // Eligibility permits MFA enrollment, never privileged data.
    assert.equal(await overview(),null);
    await assert.rejects(platform(),/permission denied/);
    await assert.rejects(privatePlatform(),/permission denied/);
    await assert.rejects(resolve(),/permission denied/);
    await asUser(3);
    assert.equal((await overview()).businesses,1);
    assert.equal((await q("select has_table_privilege('authenticated','commerce_private.platform_admins','INSERT') allowed")).rows[0].allowed,false);
    assert.equal((await q("select has_function_privilege('authenticated','commerce_private.is_super_admin()','EXECUTE') allowed")).rows[0].allowed,false);
    await assert.rejects(q('select public.control_platform($1,$2,$3,$4,$5)',
      ['users','',0,'suspend',{id:user(3),reason:'Synthetic self escalation'}]),/account unavailable/);
    await asUser(1);
    await assert.rejects(q('select public.control_platform($1,$2,$3,$4,$5)',
      ['subscriptions','',0,'grant-plan',{id:business,plan:'PLUS',until:new Date(Date.now()+86400000).toISOString(),reason:'Synthetic cross tenant'}]),/permission denied/);
    await db.exec(`reset role; update auth.users set banned_until=now()+interval '1 day' where id='${user(3)}';`);
    await asUser(3);
    assert.equal(await eligible(),false);
    assert.equal(await overview(),null);
    for (const action of [resolve,platform,privatePlatform,ai,promo,subscription]) await assert.rejects(action(),/permission denied/);
    await db.exec(`reset role; update auth.users set banned_until=null where id='${user(3)}';
      delete from auth.sessions where id='${session(3)}';`);
    await asUser(3);
    assert.equal(await eligible(),false);
    assert.equal(await overview(),null);
    for (const action of [resolve,platform,privatePlatform,ai,promo,subscription]) await assert.rejects(action(),/permission denied/);
  } finally { await db.close(); }
});

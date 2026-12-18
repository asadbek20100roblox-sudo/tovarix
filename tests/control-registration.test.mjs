import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,user,login,migrate} from './bootstrap.mjs';
for(const baseline of [true,false])test('registration control '+(baseline?'Tvx baseline':'full schema'),async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await bootstrap(sql=>db.exec(sql),baseline?'20261208010000':undefined);
 if(baseline)await migrate(sql=>db.exec(sql),{after:'20261218115959',until:'20261218120000'});
 const sid='83000000-0000-0000-0000-000000000001';
 const q=async(sql,args=[])=>(await db.query(sql,args)).rows[0];
 await q("insert into commerce_private.platform_admins(user_id,role) values($1,'SUPER_ADMIN')",[user(1)]);
 await q('insert into auth.sessions(id,user_id) values($1,$2)',[sid,user(1)]);
 const session=(n,aal)=>db.exec(login(n)+`;set request.jwt.claims='{"aal":"${aal}","session_id":"${sid}"}'`);
 const set=async value=>(await q('select public.control_registration($1) ok',[value])).ok;
 await session(2,'aal2');await assert.rejects(set(true),/permission denied/);
 await session(1,'aal1');await assert.rejects(set(true),/permission denied/);
 await session(1,'aal2');await assert.rejects(set(null),/mode required/);
 for(const mode of [true,true,false,false]){
   assert.equal(await set(mode),mode);
   assert.equal((await q('select public.registration_open() ok')).ok,mode);
 }
 await db.exec('reset role');
 assert.equal((await q("select count(*)::int n from commerce_private.platform_audit where action='control.registration'")).n,2);
});

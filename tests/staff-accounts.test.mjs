import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, user, login } from './bootstrap.mjs';

test('one owner provisions a named staff login in the correct shop; seat, proof, session and owner boundaries hold',async()=>{
 const db=new PGlite(), session=randomUUID(), staff=randomUUID(), proof=randomBytes(32).toString('hex');
 const digest=createHash('sha256').update(proof).digest('hex'),alias='test.kassir@staff.tovarix.invalid';
 try {
  await bootstrap(sql=>db.exec(sql));
  await db.exec('alter table auth.users add column if not exists raw_app_meta_data jsonb;');
  await db.query("update auth.users set email='owner@example.test' where id=$1",[user(1)]);
  await db.query('insert into auth.sessions values($1,$2)',[session,user(1)]);
  await db.exec(login(1));await db.exec("set request.jwt.claims='"+JSON.stringify({session_id:session})+"'");
  const shop=(await db.query("select public.open_business_v04('Synthetic','Main','grocery',null,'piece',null) as id")).rows[0].id;
  const prepare=(key='test.kassir')=>db.query("select public.prepare_staff_login($1,$2,'Test Name','cashier',array['sell'],$3) as id",[shop,key,digest]);
  const id=(await prepare()).rows[0].id;
  await db.exec(login(3));await assert.rejects(prepare('other.test'),/permission denied/);
  await db.exec('reset role');
  // GoTrue v2.198 creates the Auth row before setting app_metadata and email
  // confirmation, in one transaction. Mimic that order exactly.
  await db.exec('update commerce_private.platform_settings set public_signup_enabled=true');
  async function insertAccount({marker=id,confirm=true,proofValue=proof,claimedMarker}={}) {
    await db.exec('begin');
    try {
      await db.query("insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values($1,$2,$3,$4)",
        [staff,alias,{provider:'email',providers:['email']},{tovarix_control_invite_proof:proofValue,tovarix_staff_request:claimedMarker}]);
      if(marker!==null)await db.query("update auth.users set raw_app_meta_data=raw_app_meta_data||jsonb_build_object('tovarix_staff_request',$2::text) where id=$1",[staff,marker]);
      if(confirm)await db.query("update auth.users set email_confirmed_at=now() where id=$1",[staff]);
      assert.equal(Number((await db.query('select count(*) from public.members where user_id=$1',[staff])).rows[0].count),0,'staff link must wait for the finalized Auth row');
      await db.exec('commit');
    } catch(error){await db.exec('rollback');throw error;}
  }
  await assert.rejects(insertAccount({marker:null,claimedMarker:id}),/staff account unavailable/);
  await assert.rejects(insertAccount({proofValue:'0'.repeat(64)}),/staff account unavailable/);
  await assert.rejects(insertAccount({marker:randomUUID()}),/staff account unavailable/);
  await assert.rejects(insertAccount({confirm:false}),/staff account unavailable/);
  // Each failed transaction must leave no Auth account or membership, and the
  // same unused owner authorization must remain valid for the successful call.
  assert.equal(Number((await db.query('select count(*) from auth.users where id=$1',[staff])).rows[0].count),0);
  assert.equal(Number((await db.query('select count(*) from commerce_private.control_invite_permits where email=$1',[alias])).rows[0].count),1);
  await insertAccount();
  assert.equal((await db.query("select raw_user_meta_data ? 'tovarix_control_invite_proof' as saved from auth.users where id=$1",[staff])).rows[0].saved,false);
  assert.equal(Number((await db.query('select count(*) from commerce_private.control_invite_permits where email=$1',[alias])).rows[0].count),0);
  const row=(await db.query('select role,permissions,display_name,staff_login from public.members where user_id=$1 and business_id=$2',[staff,shop])).rows[0];
  assert.deepEqual(row,{role:'cashier',permissions:['sell'],display_name:'Test Name',staff_login:'test.kassir'});
  assert.equal((await db.query('select count(*) from public.audit_log where action=\'staff.created\'')).rows[0].count,1);
  await db.exec(`set role authenticated;set request.jwt.claim.sub='${staff}';set request.jwt.claims='{}'`);
  assert.deepEqual((await db.query('select id from public.businesses')).rows,[{id:shop}]);
  assert.equal((await db.query("select commerce_private.can_access($1,'sell') as ok",[shop])).rows[0].ok,true);
  assert.equal((await db.query("select commerce_private.can_access($1,'staff') as ok",[shop])).rows[0].ok,false);
  await assert.rejects(db.query("select public.open_business_v04('Wrong','X','other',null,'piece',null)"),/staff account/);
  await db.exec(`reset role;set request.jwt.claim.sub='';set request.jwt.claims='{}';`);
  await db.query("update public.subscriptions set trial_until=now()-interval '1 day' where business_id=$1",[shop]);
  await db.exec(login(1));await db.exec("set request.jwt.claims='"+JSON.stringify({session_id:session})+"'");
  await assert.rejects(prepare('other.seat'),/employee limit/);
  await db.exec('reset role');await db.query('delete from auth.sessions where id=$1',[session]);await db.exec(login(1));
  await assert.rejects(prepare('another.one'),/permission denied/);
 } finally {await db.close();}
});
test('new employee handles resolve to the same canonical sign-in address as provision; owner email is untouched',async()=>{
 const {staffAddress,signInAddress,staffCopy}=await import('../src/staff-login.ts');
 assert.equal(staffAddress(' TEST.KASSIR '),'test.kassir@staff.tovarix.invalid');
 assert.equal(staffAddress('x@real.example'),null);
 assert.equal(signInAddress('Test.Kassir'),'test.kassir@staff.tovarix.invalid');
 assert.equal(signInAddress('Owner@example.test'),'Owner@example.test');
 assert.equal(signInAddress('a b'),null);
 for(const lang of ['uz','ru','en'])for(const key of ['sell','audit','cost','profit','staff','customer','ai','inventory','stores','supplier','discount','catalog','analytics','returns'])assert.ok(staffCopy[lang].permissions[key]);
});

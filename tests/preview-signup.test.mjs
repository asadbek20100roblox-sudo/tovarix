import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap } from './bootstrap.mjs';

test('instant signup is opt-in, retries a single FREE shop and cannot unlock CONTROL',async()=>{
  const db=new PGlite();
  try{
    await bootstrap(sql=>db.exec(sql),'20261208020000');
    const uid=randomUUID(),session=randomUUID();
    const data={preview_shop:'First store',given_name:'Synthetic',family_name:'Owner',contact_phone:'+998901234567',language:'en',terms_revision:'pilot-v0.4'};
    const signup=metadata=>db.query("insert into auth.users(id,email,raw_user_meta_data) values($1,'signup@example.test',$2)",[uid,metadata]);
    assert.equal((await db.query('select public.preview_self_signup_open() enabled')).rows[0].enabled,false);
    await assert.rejects(signup(data),/invitation only/);
    await db.exec('update commerce_private.platform_settings set preview_self_signup=true');
    await assert.rejects(signup({...data,contact_phone:'invalid'}),/invalid preview signup/);
    await signup(data);
    await db.query('insert into auth.sessions values($1,$2)',[session,uid]);
    const login=()=>db.exec(`set role authenticated;set request.jwt.claim.sub='${uid}';set request.jwt.claims='{"session_id":"${session}","aal":"aal2"}'`);
    await login();
    const finish=()=>db.query('select public.finish_preview_signup() business');
    await assert.rejects(finish(),/permission denied/);
    await db.exec('reset role');
    await db.query("update auth.users set email_confirmed_at=now(),raw_user_meta_data=raw_user_meta_data||'{\"preview_shop\":\"Changed name\"}'::jsonb where id=$1",[uid]);
    // An erroneous manual grant still cannot elevate an auto-confirmed account.
    await db.query("insert into commerce_private.platform_admins(user_id,role) values($1,'SUPER_ADMIN')",[uid]);
    await login();
    const business=(await finish()).rows[0].business;
    assert.equal((await finish()).rows[0].business,business);
    assert.equal((await db.query('select control_eligible() allowed')).rows[0].allowed,false);
    assert.equal((await db.query('select name from public.businesses')).rows[0].name,'First store');
    await db.exec('reset role');
    assert.deepEqual((await db.query('select plan,trial_until from public.subscriptions where business_id=$1',[business])).rows,[{plan:'FREE',trial_until:null}]);
    assert.equal((await db.query('select count(*)::int n from commerce_private.trial_history where owner_id=$1',[uid])).rows[0].n,0);
    await db.query('delete from auth.sessions where id=$1',[session]);
    await login();
    await assert.rejects(finish(),/permission denied/);
  }finally{await db.close();}
});

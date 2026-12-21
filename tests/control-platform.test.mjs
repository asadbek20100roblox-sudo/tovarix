import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login, user } from './bootstrap.mjs';

for(const baseline of [true,false])test('CONTROL directory and writes require confirmed AAL2 SUPER_ADMIN '+(baseline?'Tvx':'full'),async()=>{
  const db=new PGlite();
  try {
    await bootstrap(sql=>db.exec(sql),baseline?'20261208010000':undefined);
    await db.exec(login(1));
    const {rows:[{id:business}]}=await db.query("select public.open_business('Synthetic Directory','Main') id");
    const area=(section,command=null,payload={})=>db.query("select public.control_platform($1,'',0,$2,$3) result",[section,command,payload]);
    await assert.rejects(area('users'),/permission denied/);
    await db.exec(`reset role; update auth.users set email_confirmed_at=now() where id='${user(2)}';
      insert into commerce_private.platform_admins(user_id,role) values('${user(2)}','SUPER_ADMIN');
      insert into auth.sessions(id,user_id) values('83000000-0000-0000-0000-000000000002','${user(2)}'); ${login(2)}`);
    await assert.rejects(area('dashboard'),/permission denied/);
    await db.exec("set request.jwt.claims='{\"aal\":\"aal2\",\"session_id\":\"83000000-0000-0000-0000-000000000002\"}'");
    assert.equal((await area('businesses')).rows[0].result[0].name,'Synthetic Directory');
    await area('subscriptions','grant-plan',{id:business,plan:'PLUS',until:'2099-01-01',reason:'Synthetic grant'}).then(
      ()=>assert.fail('unbounded date'),error=>assert.match(error.message,/invalid subscription/));
    const until=new Date(Date.now()+86400000).toISOString();
    assert.equal((await area('subscriptions','grant-plan',{id:business,plan:'PLUS',until,reason:'Synthetic grant'})).rows[0].result[0].effective_plan,'PLUS');
    const mutate=async (command,extra={})=>(await area('subscriptions',command,{id:business,reason:'Synthetic test',...extra})).rows[0].result[0];
    const switched=await mutate('grant-plan',{plan:'PRO',until});
    assert.equal(switched.effective_plan,'PRO');
    const lowered=await mutate('grant-plan',{plan:'START',until:switched.paid_until});
    assert.equal(lowered.effective_plan,'START');
    if(baseline){
      assert.equal(Date.parse(switched.paid_until),Date.parse(until));
      assert.equal(Date.parse(lowered.paid_until),Date.parse(until));
    }else{
      // With wallet_guard the remaining monetary value is converted at the catalog ratio.
      const days=(Date.parse(lowered.paid_until)-Date.now())/86400000;
      assert.ok(Date.parse(switched.paid_until)<Date.parse(until));
      assert.ok(Math.abs(days-249000/39000)<0.01);
    }
    assert.equal((await area('subscriptions')).rows[0].result[0].paid_until,lowered.paid_until);
    await assert.rejects(mutate('grant-plan',{plan:'FREE',until}),/invalid subscription/);
    assert.equal((await mutate('cancel-plan')).effective_plan,'FREE');
    await db.exec(`reset role; update public.subscriptions set trial_started_at=now()-interval '1 day',trial_until=now()+interval '2 days' where business_id='${business}'; ${login(2)}`);
    assert.equal((await mutate('grant-plan',{plan:'START',until})).effective_plan,baseline?'PREMIUM':'START');
    const afterTrial=await mutate('end-trial');
    assert.equal(afterTrial.effective_plan,'START');
    assert.equal(Date.parse(afterTrial.paid_until),Date.parse(until));
    assert.equal((await mutate('cancel-plan')).effective_plan,'FREE');
    await db.exec(`reset role; update public.subscriptions set trial_until=now()+interval '1 day' where business_id='${business}'; ${login(2)}`);
    assert.equal((await mutate('end-trial')).effective_plan,'FREE');
    await area('notifications','publish',{title:'Maintenance',message:'Synthetic announcement',kind:'maintenance'});
    const session='b43a87db-4971-4813-8e54-0ee126da0000';
    await db.exec(`reset role; insert into auth.sessions(id,user_id) values('${session}','${user(1)}'); ${login(1)}
      ; set request.jwt.claims='{"aal":"aal1","session_id":"${session}"}'`);
    assert.equal((await db.query('select id from public.businesses')).rows.length,1);
    await db.exec(`${login(2)}; set request.jwt.claims='{"aal":"aal2","session_id":"83000000-0000-0000-0000-000000000002"}'`);
    await area('users','revoke-sessions',{id:user(1),reason:'Synthetic session check'});
    await db.exec(`${login(1)}; set request.jwt.claims='{"aal":"aal1","session_id":"${session}"}'`);
    assert.equal((await db.query('select id from public.businesses')).rows.length,0);
    await db.exec(`${login(2)}; set request.jwt.claims='{"aal":"aal2","session_id":"83000000-0000-0000-0000-000000000002"}'`);
    await area('users','suspend',{id:user(1),reason:'Synthetic security test'});
    assert.equal((await area('users')).rows[0].result.find(row=>row.id===user(1)).banned,true);
    await db.exec(login(1));
    assert.equal((await db.query('select id from public.businesses')).rows.length,0);
    assert.equal((await db.query('select public.platform_announcements() result')).rows[0].result[0].title,'Maintenance');
  } finally { await db.close(); }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login } from './bootstrap.mjs';

test('debt ledger scopes records, replays exactly and rejects overpayment', async () => {
 const db=new PGlite();
 try {
  await bootstrap(sql=>db.exec(sql));
  await db.exec(login(1));
  const {rows:[{id:business}]}=await db.query("select public.open_business('Debt test','Main') id");
  const {rows:[{id:customer}]}=await db.query("insert into public.contacts(business_id,kind,name) values($1,'customer','Synthetic Buyer') returning id",[business]);
  const opener='10000000-0000-0000-0000-000000000001';
  const payer='10000000-0000-0000-0000-000000000002';
  const open=()=>db.query("select public.write_debt($1,$2,1000,'opening',$3,current_date-2,null) id",[business,opener,customer]);
  await db.exec('reset role');
  await db.query("update public.subscriptions set plan='START',paid_until=now()+interval '1 day' where business_id=$1",[business]);
  await db.exec(login(1));
  const {rows:[{id}]}=await open();
  assert.equal((await open()).rows[0].id,id);
  const repay=(amount,request=payer)=>db.query("select public.write_debt($1,$2,$3,'received',null,null,$4)",[business,request,amount,id]);
  await repay(400);
  await repay(400);
  await assert.rejects(repay(300),/request mismatch/);
  await assert.rejects(repay(601,'10000000-0000-0000-0000-000000000003'),/exceeds balance/);
  const {rows:[{ledger}]}=await db.query("select public.debt_overview($1,'Synthetic','overdue',0) ledger",[business]);
  assert.equal(ledger.total,'600');
  assert.equal(ledger.count,1);
  assert.equal(ledger.rows.length,1);
  await repay(600,'10000000-0000-0000-0000-000000000004');
  const history=(await db.query('select public.debt_history($1,$2,0) history',[business,id])).rows[0].history;
  assert.equal(history.length,3);
  await assert.rejects(db.query('delete from commerce_private.debt_entries'),/permission denied/);
  await db.exec(login(2));
  await assert.rejects(db.query("select public.debt_overview($1,'','all',0)",[business]),/permission denied/);
  await assert.rejects(repay(1),/permission denied/);
 } finally { await db.close(); }
});

test('agreed instalments are permission checked, replayable metadata and preserve the ledger',async()=>{
  const db=new PGlite();
  try {
    await bootstrap(sql=>db.exec(sql));
    await db.exec(login(1));
    const {rows:[{id:business}]}=await db.query("select public.open_business('Schedule','Main') id");
    const {rows:[{id:customer}]}=await db.query("insert into public.contacts(business_id,kind,name) values($1,'customer','Test') returning id",[business]);
    const {rows:[{id}]}=await db.query("select public.write_debt($1,gen_random_uuid(),1000,'',$2,(now() at time zone 'Asia/Tashkent')::date+30,null) id",[business,customer]);
    const plan=(n)=>db.query(`select public.instalment_plan($1,$2,jsonb_build_object('count',$3::int,'balance',1000,
      'start',(now() at time zone 'Asia/Tashkent')::date,'due',(now() at time zone 'Asia/Tashkent')::date+30)) result`,[business,id,n]);
    await db.exec('reset role');
    const setPlan=async name=>{
      await db.exec('reset role');
      await db.query("update public.subscriptions set plan=$2,paid_until=now()+interval '2 days' where business_id=$1",[business,name]);
      await db.exec(login(1));
    };
    await setPlan('START');
    await assert.rejects(plan(3),/permission denied/);
    await setPlan('STANDARD');
    assert.equal((await plan(3)).rows[0].result.count,3);
    await plan(3);
    await assert.rejects(plan(4),/schedule changed/);
    await assert.rejects(plan(13),/schedule changed/);
    await db.exec('reset role');
    assert.equal((await db.query("select count(*)::int n from public.audit_log where action='debt.schedule'")).rows[0].n,1);
    assert.equal((await db.query("select sum(amount)::int n from commerce_private.debt_entries where debt_id=$1",[id])).rows[0].n,1000);
    await db.exec(login(2));
    await assert.rejects(plan(3),/permission denied/);
  } finally {await db.close();}
});

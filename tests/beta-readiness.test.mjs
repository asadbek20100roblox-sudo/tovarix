import assert from 'node:assert/strict';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,login,user} from './bootstrap.mjs';

test('beta onboarding verifies all entry points, replays once, scopes the owner and grants one 30-day trial',async()=>{
 const db=new PGlite();
 try {
  await bootstrap(sql=>db.exec(sql));
  const q=async(sql,args=[])=>(await db.query(sql,args)).rows;
  await db.exec(login(3));
  await assert.rejects(q("select public.open_business('Bypass','Main')"),/confirmed active owner/);
  for(const signature of [
   'public.onboard_business(uuid,text,text,text,text,text,text)',
   'public.purchase_settled(uuid,uuid,uuid,uuid,text,jsonb,date,bigint,text)',
   'public.expense_paid(uuid,uuid,uuid,bigint,text,text)',
   'public.repay_debt_at_store(uuid,uuid,uuid,uuid,bigint,text,text)',
  ]) assert.equal((await q("select has_function_privilege('anon',$1,'EXECUTE') allowed",[signature]))[0].allowed,false);
  for(const name of ['onboarding_requests','beta_operation_requests']) {
   const [{secured,readable}]=await q("select relrowsecurity secured,has_table_privilege('authenticated',oid,'SELECT') readable from pg_class where oid=('commerce_private.'||$1)::regclass",[name]);
   assert.equal(secured,true);assert.equal(readable,false);
  }
  const req='70000000-0000-0000-0000-000000000001';
  const open=(name='Beta')=>q("select public.onboard_business($1,$2,'Main','grocery','','piece','Register') id",[req,name]);
  await assert.rejects(open(),/confirmed active owner/);
  await db.exec('reset role');
  await q("update auth.users set email='beta@example.test' where id=$1",[user(1)]);
  await db.exec(login(1));
  const [{id:b}]=await open(); assert.equal((await open())[0].id,b);
  await assert.rejects(open('Changed payload'),/request mismatch/);
  assert.equal((await q('select count(*)::int n from public.businesses'))[0].n,1);
  assert.equal((await q('select count(*)::int n from public.stores'))[0].n,1);
  const [{plan}]=await q('select public.billing_overview($1)->>\'plan\' plan',[b]);assert.equal(plan,'PREMIUM');
  await db.exec(login(2));assert.equal((await q('select count(*)::int n from public.businesses'))[0].n,0);
  await assert.rejects(q('select public.billing_overview($1)',[b]),/permission denied/);
  await db.exec('reset role');await q("update auth.users set banned_until=now()+interval '1 day' where id=$1",[user(1)]);
  await db.exec(login(1));await assert.rejects(open(),/confirmed active owner/);
  await db.exec('reset role');await q('update auth.users set banned_until=null where id=$1',[user(1)]);
  await db.exec(login(1));await db.exec(`set request.jwt.claims='{"session_id":"70000000-0000-0000-0000-000000000099"}'`);
  await assert.rejects(open(),/session revoked/);
  await assert.rejects(q("select public.open_business('Revoked legacy','Main')"),/session revoked/);
 }finally{await db.close();}
});

test('paid purchases and expenses reconcile once, preserve card separation, rollback on missing cash shift, and reject foreign tenants',async()=>{
 const db=new PGlite();
 try{
  await bootstrap(sql=>db.exec(sql));await db.exec(login(1));
  const q=async(sql,args=[])=>(await db.query(sql,args)).rows;
  const [{id:b}]=await q("select public.open_business('Beta finance','Main') id");
  const [{id:s}]=await q('select id from public.stores');
  const [{id:c}]=await q("select public.create_debt_supplier($1,'Supplier') id",[b]);
  const [{id:p}]=await q("insert into public.products(business_id,name,barcode,price) values($1,'Tea','BETA',100) returning id",[b]);
  await db.exec('reset role');await q("update public.subscriptions set plan='START',paid_until=now()+interval '1 day' where business_id=$1",[b]);await db.exec(login(1));
  const args=[b,s,'70000000-0000-0000-0000-000000000002',c,JSON.stringify([{product_id:p,quantity:5,total:500}])];
  const buy=(method='cash',paid=200)=>q("select public.purchase_settled($1,$2,$3,$4,'BETA-1',$5,current_date,$6,$7) id",[...args,paid,method]);
  await assert.rejects(buy(),/open shift/);
  assert.equal((await q('select count(*)::int n from public.purchases'))[0].n,0);
  await q('select public.change_shift($1,$2,1000,false)',[b,s]);
  const first=await buy();assert.deepEqual(await buy(),first);
  await assert.rejects(buy('card'),/request mismatch/);
  const expense=(method='cash')=>q("select public.expense_paid($1,$2,$3,100,'Rent',$4) id",[b,s,'70000000-0000-0000-0000-000000000003',method]);
  const recorded=await expense();assert.deepEqual(await expense(),recorded);
  await assert.rejects(expense('card'),/request mismatch/);
  await q("select public.expense_paid($1,$2,gen_random_uuid(),50,'Card fee','card')",[b,s]);
  const [{book}]=await q("select public.debt_book($1,'supplier','','all','due',0,current_date-1,current_date+1) book",[b]);assert.equal(book.total,'300');
  const cash=()=>q("select public.dashboard_cash($1,$2,now()-interval '1 hour',now()+interval '1 hour') result",[b,s]);
  assert.equal((await cash())[0].result.cash,700);
  await db.exec(login(2));await assert.rejects(buy(),/permission denied/);await assert.rejects(expense(),/permission denied/);
  await db.exec('reset role');await q("update public.subscriptions set plan='PLUS' where business_id=$1",[b]);await db.exec(login(1));
  const [{id:other}]=await q("insert into public.stores(business_id,name) values($1,'Other branch') returning id",[b]);
  await q('select public.change_shift($1,$2,500,false)',[b,other]);
  const payAt=store=>q("select public.repay_debt_at_store($1,$2,$3,$4,50,'Branch repayment','cash') id",[b,store,'70000000-0000-0000-0000-000000000004',first[0].id]);
  const settled=await payAt(s);assert.deepEqual(await payAt(s),settled);
  await assert.rejects(payAt(other),/request mismatch/);
  assert.equal((await cash())[0].result.cash,650);
  assert.equal((await q("select public.dashboard_cash($1,$2,now()-interval '1 hour',now()+interval '1 hour') result",[b,other]))[0].result.cash,500);
  await q('select public.change_shift($1,$2,650,true)',[b,s]);
  const [{expected_cash,cash_variance}]=await q('select expected_cash,cash_variance from public.shifts where store_id=$1',[s]);
  assert.equal(expected_cash,650);assert.equal(cash_variance,0);
 }finally{await db.close();}
});

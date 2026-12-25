import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,migrate,user,login} from './bootstrap.mjs';

test('additive PLUS model policy preserves existing slots, enforces 5/20/global capacity and read-only staff',async()=>{
 const db=new PGlite(),session=randomUUID(),staffSession=randomUUID(),products=Array.from({length:24},()=>randomUUID());
 const migration84='20261225130000';
 const q=(sql,args=[])=>db.query(sql,args);
 const as=async id=>{await db.exec('reset role');await db.exec(login(id));await db.exec("set request.jwt.claims='"+JSON.stringify({session_id:id===1?session:id===2?staffSession:null})+"'")};
 const root=()=>db.exec('reset role');
 const service=async()=>{await root();await db.exec('set role service_role')};
 try{
  await bootstrap(sql=>db.exec(sql),migration84);
  await q('insert into auth.sessions values($1,$2),($3,$4)',[session,user(1),staffSession,user(2)]);
  await as(1);
  const shop=(await q("select public.open_business_v04('Synthetic model shop','Main','other',null,'piece',null) as id")).rows[0].id;
  await root();
  for(const [i,id] of products.entries())await q('insert into public.products(id,business_id,name,barcode,price) values($1,$2,$3,$4,100)',[id,shop,'Fixture '+i,'fixture'+i]);
  await q("insert into public.members(business_id,user_id,role,permissions) values($1,$2,'cashier',array['sell'])",[shop,user(2)]);
  await q('update auth.users set email_confirmed_at=now() where id=$1',[user(2)]);
  const setPlan=async plan=>{
   await root();
   await q("update public.subscriptions set paid_until=now()-interval '1 day',trial_until=now()-interval '1 day' where business_id=$1",[shop]);
   await q("update public.subscriptions set plan=$2,paid_until=now()+interval '7 days' where business_id=$1",[shop,plan]);
  };
  const access=async (item=products[0])=>(await q('select public.product_model_access($1,$2) as result',[shop,item])).rows[0].result;
  const reserve=async (item,operation='upload',actor=user(1),authSession=session)=>(await q('select public.product_model_reserve($1,$2,$3,$4,$5) as lease',[shop,item,actor,authSession,operation])).rows[0].lease;
  const complete=async (item,operation='upload')=>{
   await service();const lease=await reserve(item,operation);assert.ok(lease);
   const result=(await q('select public.product_model_finish($1,$2,$3,$4,true) as ok',[shop,item,lease,operation])).rows[0].ok;
   assert.equal(result,true);
  };
  const count=async()=>{await root();return Number((await q('select count(*) from commerce_private.product_model_slots where business_id=$1',[shop])).rows[0].count)};
  await setPlan('PRO');await complete(products[0]);
  await setPlan('PLUS');await as(1);assert.equal((await access()).view,false,'migration 84 did not include PLUS');
  await root();await migrate(sql=>db.exec(sql),{after:migration84});
  await as(1);assert.deepEqual(await access(),{view:true,manage:true,present:true,reserved:true,session,limits_version:2,plan_cap:5});
  await as(2);const staff=await access();assert.equal(staff.view,true);assert.equal(staff.manage,false);assert.equal(staff.present,true);assert.equal(staff.session,null);assert.equal(staff.plan_cap,5);
  await assert.rejects(reserve(products[1]),/permission denied/);
  await service();await assert.rejects(reserve(products[1],'upload',user(2),staffSession),/permission denied/);
  await service();await assert.rejects(reserve(products[0],'remove',user(2),staffSession),/permission denied/);
  await as(3);assert.deepEqual(await access(),{view:false,manage:false,present:false,reserved:false,session:null,limits_version:2,plan_cap:0});
  for(const plan of ['FREE','START','STANDARD']){
    await setPlan(plan);await as(1);const a=await access();assert.equal(a.view,false,plan);assert.equal(a.manage,true);assert.equal(a.present,true);assert.equal(a.plan_cap,0);
    await service();await assert.rejects(reserve(products[1]),/plan/);
  }
  for(const plan of ['PRO','PREMIUM']){
    await setPlan(plan);await as(1);const a=await access();assert.equal(a.view,true);assert.equal(a.plan_cap,20);
  }
  await setPlan('PLUS');
  for(const item of products.slice(1,5))await complete(item);
  assert.equal(await count(),5);
  await service();await assert.rejects(reserve(products[5]),/capacity/);
  await complete(products[0]);assert.equal(await count(),5,'replacement consumes no new slot');
  // Existing models survive a downgrade from seven occupied PRO slots.
  await setPlan('PRO');await complete(products[5]);await complete(products[6]);assert.equal(await count(),7);
  await setPlan('PLUS');await as(1);assert.equal((await access(products[6])).view,true);
  await complete(products[6]);
  await service();await assert.rejects(reserve(products[7]),/capacity/);
  await complete(products[6],'remove');await complete(products[5],'remove');assert.equal(await count(),5);
  await service();await assert.rejects(reserve(products[7]),/capacity/);
  await complete(products[4],'remove');assert.equal(await count(),4);
  await complete(products[7]);assert.equal(await count(),5);
  // Both upper tiers retain the previous cap. The original PRO test also covers 20.
  await setPlan('PREMIUM');
  await root();for(let i=0;i<15;i++)await q('insert into commerce_private.product_model_slots(business_id,product_id,present) values($1,$2,true)',[shop,randomUUID()]);
  assert.equal(await count(),20);await service();await assert.rejects(reserve(products[8]),/capacity/);
  await complete(products[0]);
  await root();await q('delete from commerce_private.product_model_slots where business_id=$1 and product_id<>ALL($2::uuid[])',[shop,products]);assert.equal(await count(),5);
  // Global cap still includes all retained/reserved slots from other businesses.
  await root();for(let i=0;i<95;i++)await q('insert into commerce_private.product_model_slots(business_id,product_id,present) values($1,$2,true)',[randomUUID(),randomUUID()]);
  await service();await assert.rejects(reserve(products[8]),/capacity/);
  await complete(products[0]);
  await setPlan('FREE');await as(1);assert.equal((await access()).manage,true);assert.equal((await access()).view,false);assert.equal((await access()).present,true);
  await complete(products[0],'remove');await as(1);assert.equal((await access()).present,false);
 }finally{await db.close()}
});

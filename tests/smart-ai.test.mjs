import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,login,user,migrate} from './bootstrap.mjs';

test('104 upgrade, per-plan gates, shared allowance, rejected replay, expired holds and AAL2 controls', async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await bootstrap(sql=>db.exec(sql),'20261222090000');
 const val=async(sql,...args)=>(await db.query('select '+sql+' v',args)).rows[0].v;
 await db.exec(login(1));
 const b=await val("public.open_business('Synthetic','Main')");
 await db.exec('reset role');
 await migrate(sql=>db.exec(sql),{after:'20261222090000'});
 await db.exec("update commerce_private.platform_settings set ai_enabled=true,ai_daily_budget=500");
 const access=()=>val('public.smart_ai_access($1)',b);
 const op=(id,state='pending',feature='assistant',actor=1,data={})=>val('public.smart_ai_operation($1,$2,$3,$4,$5,$6)',b,user(actor),id,feature,state,data);
 for(const [plan,limit,n] of [['PRO',20,5],['PREMIUM',50,5],['STANDARD',5,3],['PLUS',5,3],['START',3,1],['FREE',1,1]]){
  await db.exec('reset role');
  await db.query("update public.subscriptions set plan=$1,paid_until=case when $1='FREE' then null else now()+interval '1 day' end,trial_until=null,trial_started_at=null where business_id=$2",[plan,b]);
  await db.exec(login(1));
  const a=await access();
  assert.deepEqual([a.plan,a.remaining,a.features.length,a.weekly],[plan,limit,n,limit<=3]);
  if(plan==='PRO'){
   await db.exec('set role service_role');
   for(const f of ['forecast','advisor','product','invoice']){
    const id=crypto.randomUUID();
    const data=await op(id,'pending',f);
    if(f==='forecast')assert.deepEqual(data.product_snapshot,[]);
    if(f==='advisor')assert.equal(data.comparison.current.revenue,'0');
    await op(id,'provider',f);
   }
  }
 }
 await db.exec(login(2));await assert.rejects(access(),/permission/);
 await db.exec(login(1));await assert.rejects(op(crypto.randomUUID()),/permission/);
 await assert.rejects(val("public.control_smart_ai(null)"),/permission/);
 await db.exec('set role service_role');
 for(const f of ['product','invoice','advisor','forecast','x'])await assert.rejects(op(crypto.randomUUID(),'pending',f),/permission/);
 await assert.rejects(op(crypto.randomUUID(),'pending','assistant',2),/permission/);
 const first=crypto.randomUUID(),second=crypto.randomUUID();
 await op(first);await assert.rejects(op(first),/duplicate/);await assert.rejects(op(second),/quota/);
 await op(first,'invalid');
 await db.exec(login(1));assert.equal((await access()).remaining,1);
 await db.exec('set role service_role');await op(second);
 const complete=()=>op(second,'success','assistant',1,{question:'test',answer:'result',model:'gemini-3.1-flash-lite',input:100,output:25});
 const receipt=await complete();assert.deepEqual(await complete(),receipt);
 await db.exec(login(1));assert.equal((await access()).remaining,0);
 await db.exec('reset role');
 assert.equal(Number(await val('(select count(*) from public.ai_history)')),1);
 const session=crypto.randomUUID();
 await db.query("insert into auth.sessions(id,user_id) values($1,$2)",[session,user(1)]);
 await db.query("insert into commerce_private.platform_admins(user_id,role) values($1,'SUPER_ADMIN')",[user(1)]);
 await db.exec(login(1)+`;set request.jwt.claims='{"aal":"aal2","session_id":"${session}"}'`);
 const edit=features=>val('public.control_smart_ai($1)',{plan:'FREE',limit:2,features});
 await assert.rejects(edit(['product']),/invalid features/);
 await edit(['assistant']);assert.equal((await access()).remaining,1);
 await db.exec('set role service_role');const hold=crypto.randomUUID();await assert.rejects(op(hold),/user rate/);
 await db.exec("reset role;update commerce_private.ai_user_window set started_at=now()-interval '2 min';set role service_role");await op(hold);
 await db.exec("reset role;update commerce_private.ai_operations set started=now()-interval '4 min' where state='pending';"+login(1));
 assert.equal((await access()).remaining,1);
});

import {parseScan} from '../supabase/functions/tovarix-ai/scan.ts';
test('scan outputs are data only, checksum validation, unsafe prices and truncated invoices rejected',()=>{
 const product=parseScan('product',JSON.stringify({name:'Milk',unit:'litr',brand:'A',barcode:'4006381333931',price:99}));
 assert.equal(product.barcode,'4006381333931');assert.ok(!('price' in product));
 assert.equal(parseScan('product',JSON.stringify({...product,barcode:'4006381333930'})).barcode,'');
 const row={name:'Fruit',quantity:'1,350',cost:5000};
 assert.equal(parseScan('invoice',JSON.stringify({rows:[row]})).rows[0].quantity,'1.350');
 for(const rows of [[],Array(21).fill(row),[{...row,quantity:0}],[{...row,cost:-1}],[{...row,quantity:'1.3333'}]]){
  assert.throws(()=>parseScan('invoice',JSON.stringify({rows})));
 }
 assert.throws(()=>parseScan('invoice','{"rows":'));
});

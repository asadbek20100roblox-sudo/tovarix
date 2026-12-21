import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,login,user} from '../bootstrap.mjs';

test('forecast from posted receipts requires history and distinguishes shortage from slow stock',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await bootstrap(sql=>db.exec(sql));
 const value=async(sql,...params)=>Object.values((await db.query(sql,params)).rows[0])[0];
 await db.exec(login(1));
 const b=await value("select public.open_business('Forecast','Test')");
 const store=await value('select id from public.stores');
 const add=async name=>{
  const id=await value('insert into public.products(business_id,name,barcode,price,cost) values($1,$2,$2,10000,5000) returning id',b,name);
  await value("select public.adjust_stock($1,$2,$3,70,'Initial')",b,store,id);
  return id;
 };
 const product=await add('Fast');
 await add('Slow');
 await value('select public.change_shift($1,$2,0,false)',b,store);
 await db.exec("reset role;update commerce_private.platform_settings set ai_enabled=true,ai_daily_budget=500;update public.subscriptions set plan='STANDARD',paid_until=now()+interval '1 day',trial_until=null,trial_started_at=null");
 const report=async()=>{
  await db.exec('set role service_role');
  const result=await value("select public.smart_ai_operation($1,$2,$3,'forecast','pending','{}')",b,user(1),crypto.randomUUID());
  return result.product_snapshot;
 };
 assert.ok((await report()).every(p=>!p.enough_history&&p.reorder_7d===null));
 for(let i=0;i<7;i++){
  await db.exec(login(1));
  const sale=await value('select public.checkout($1,$2,$3,$4,100000,0,0,100000)',b,store,crypto.randomUUID(),JSON.stringify([{product_id:product,quantity:10}]));
  await db.exec('reset role');
  await db.query("update public.sales set created_at=created_at-($1::integer*interval '1 day') where id=$2",[i,sale]);
 }
 const result=await report();
 assert.equal(result.find(p=>p.name==='Fast').reorder_7d,17);
 assert.equal(result.find(p=>p.name==='Slow').slow,true);
});

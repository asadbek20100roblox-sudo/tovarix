import assert from 'node:assert/strict';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,login,migrate} from './bootstrap.mjs';

test('103 populated upgrade, protected lots, fractional intake, loss replay and scoped Telegram',async()=>{
 const db=new PGlite();
 const q=async(sql,...args)=>(await db.query(sql,args)).rows;
 const val=async(sql,...args)=>(await q('select '+sql+' v',...args))[0].v;
 try{
  await bootstrap(sql=>db.exec(sql),'20261218090000');
  await db.exec(login(1));
  const b=await val("public.open_business('Fixture','Main')");
  const s=await val('(select id from public.stores where business_id=$1)',b);
  const [{id:p}]=await q("insert into public.products(business_id,name,barcode,price,cost,attributes) values($1,'Milk','ABC',9000,5000,'{\"unit\":\"litr\"}') returning id",b);
  await db.exec('reset role');
  await migrate(sql=>db.exec(sql),{after:'20261218090000'});
  await db.exec(login(1));
  const stock=(action,data={})=>val('public.smart_stock($1,$2,$3,$4)',b,s,action,data);
  assert.equal((await stock('read')).expiry,false);
  await assert.rejects(val("public.smart_control('reports',true)"),/permission/);
  await assert.rejects(q('select * from commerce_private.lot_losses'),/permission/);
  await db.exec('reset role;update commerce_private.smart_flags set expiry=true,reports=true;'+login(1));
  const day=n=>new Date(Date.now()+18000000+n*86400000).toISOString().slice(0,10);
  const data={product:p,label:'L1',made:day(-30),expires:day(-2),supplier:'A',quantity:1.35,request:crypto.randomUUID()};
  const lot=await stock('receive',data);
  assert.equal(await stock('receive',data),lot);
  await assert.rejects(stock('receive',{...data,supplier:'B'}),/different batch/);
  assert.equal((await stock('read')).lots[0].quantity,1.35);
  const discard={request:crypto.randomUUID(),quantity:1.35,lot};
  await assert.rejects(stock('discard',{...discard,quantity:1}),/changed/);
  assert.equal((await stock('discard',discard)).loss,'6750');
  await stock('discard',discard);
  assert.equal((await stock('read')).history.length,1);
  await stock('receive',{...data,request:crypto.randomUUID(),expires:day(7)});
  const tg=(action,d={})=>val('public.smart_telegram($1,$2,$3)',b,action,d);
  const token=(await val("public.telegram_settings($1,'pair')",b)).token;
  await db.exec('set role service_role');
  assert.equal(await val('public.telegram_accept(100,222,$1)',token),true);
  await db.exec(login(2));
  await assert.rejects(stock('read'),/permission/);
  await assert.rejects(tg('test'),/permission/);
  await db.exec(login(1));
  await tg('save',{categories:['expiry','daily','monthly','weekly'],time:'00:00',locale:'uz',alerts:true,summaries:true,quiet_from:0,quiet_until:0});
  await q('select public.change_shift($1,$2,0,false)',b,s);
  await q('select public.checkout($1,$2,$3,$4,9000,0,0,9000)',b,s,crypto.randomUUID(),JSON.stringify([{product_id:p,quantity:1}]));
  await tg('test');await tg('test');
  await db.exec('set role service_role');
  const rows=await q('select * from public.telegram_dispatch()');
  for(const kind of ['test','expiry','daily'])assert.equal(rows.filter(r=>r.event===kind).length,1);
  const report=rows.find(r=>r.event==='test').detail;
  assert.deepEqual([report.count,report.revenue,report.profit,report.average,report.debt,report.expenses],[1,'9000','4000','9000','0','0']);
  assert.equal(rows.find(r=>r.event==='expiry').detail.name,'Milk');
  assert.equal(rows.find(r=>r.event==='expiry').detail.quantity,0.35);
  assert.equal(rows.find(r=>r.event==='daily').detail.day,day(-1));
  assert.equal((await q('select * from public.telegram_dispatch()')).length,0);
  await db.exec('reset role;update commerce_private.smart_flags set reports=false;set role service_role');
  assert.equal(await val('public.telegram_allowed($1,222)',rows[0].id),false);
 }finally{await db.close()}
});

import {message} from '../supabase/functions/tovarix-telegram/message.ts';
test('Telegram preserves large UZS values, hides unknown profit and supports all three languages',()=>{
 for(const locale of ['uz','ru','en']){
  const text=message({event:'monthly',detail:{locale,from:'2026-01-01',day:'2026-01-31',count:1,revenue:'9007199254740993',profit:null,debt:'0',expenses:'0',average:'2'}});
  assert.ok(text.replace(/[^0-9]/g,'').includes('9007199254740993'));
  assert.ok(text.includes('—'));
  assert.doesNotMatch(text,/undefined|NaN/);
 }
});

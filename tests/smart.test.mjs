import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,login,migrate} from './bootstrap.mjs';
import {recommend} from '../src/planning.ts';

test('replenishment respects evidence, weighted units and incoming orders',()=>{
 assert.equal(recommend(undefined,2,1,false,7,3,'2026-06-30'),null);
 const v={since:'2026-05-01',q30:15,q90:30,q7:0,outstanding:1.25};
 assert.equal(recommend(v,1,1,true,7,3,'2026-06-30').order,2.75);
 assert.equal(recommend(v,1,1,false,7,3,'2026-06-30').order,3);
});
test('upgrade, goal net of returns, tenant isolation and calendar replay',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await bootstrap(sql=>db.exec(sql),'20261217090000');
 await migrate(sql=>db.exec(sql),{after:'20261217090000'});
 await db.exec(login(1));
 const one=async(sql,args=[])=>(await db.query(sql,args)).rows[0];
 const {b}=await one("select public.open_business('Shop','Main') b");
 const {id:s}=await one('select id from public.stores');
 const call=async change=>(await one('select public.smart_business($1,$2,$3) x',[b,s,change??null])).x;
 const {today}=await call();
 const {id:p}=await one("insert into public.products(business_id,name,barcode,price,cost) values ($1,'Tea','TVX0001',5000,3000) returning id",[b]);
 await one("select public.adjust_stock($1,$2,$3,3,'Initial')",[b,s,p]);
 await one('select public.change_shift($1,$2,0,false)',[b,s]);
 const {id}=await one('select public.checkout($1,$2,gen_random_uuid(),$3,5000,0,0,5000) id',[b,s,JSON.stringify([{product_id:p,quantity:1}])]);
 const goal={entry:crypto.randomUUID(),request:crypto.randomUUID(),revision:1,title:'Goal',kind:'goal',period:'day',due:today,amount:5000,metric:'revenue',state:'planned'};
 const result=await call(goal);
 assert.equal(result.plans[0].current_value,'5000');
 assert.equal(result.stock[p].q7,1);
 await one("select public.return_sale($1,$2,'Return')",[b,id]);
 assert.equal((await call()).plans[0].current_value,'0');
 const expense={...goal,kind:'expense',entry:crypto.randomUUID(),request:crypto.randomUUID(),period:'once',metric:'cash'};
 await call(expense);
 assert.equal((await call(expense)).plans.length,2);
 await assert.rejects(call({...expense,request:crypto.randomUUID()}),/Refresh required/);
 await db.exec(login(2));
 await assert.rejects(call(),/Access denied/);
});

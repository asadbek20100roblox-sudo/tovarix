import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import {bootstrap,login} from './bootstrap.mjs';

test('purchase payable and payments replay exactly and cash leaves the drawer',async()=>{
 const db=new PGlite();
 try{
 await bootstrap(sql=>db.exec(sql));await db.exec(login(1));
 const query=async(sql,args=[])=>(await db.query(sql,args)).rows;
 const [{id:b}]=await query("select public.open_business('Synthetic payable','Main') id");
 const [{id:s}]=await query('select id from public.stores');
 const [{id:p}]=await query("insert into public.products(business_id,name,barcode,price) values($1,'Tea','ABC',100) returning id",[b]);
 const [{id:c}]=await query("select public.create_debt_supplier($1,'Supplier') id",[b]);
 await db.exec('reset role');await query("update public.subscriptions set plan='START',paid_until=now()+interval '1 day' where business_id=$1",[b]);await db.exec(login(1));
 await query('select public.change_shift($1,$2,1000,false)',[b,s]);
 const args=[b,s,'30000000-0000-0000-0000-000000000001',c,'INV-1',JSON.stringify([{product_id:p,quantity:5,total:500}])];
 const buy=()=>query("select public.purchase_on_account($1,$2,$3,$4,$5,$6,current_date+7) id",args);
 const first=await buy();assert.deepEqual(await buy(),first);
 assert.equal((await query('select quantity from public.stock'))[0].quantity,'5.000');
 const pay=()=>query("select public.record_debt_payment($1,$2,$3,200,'Payment','cash')",[b,'30000000-0000-0000-0000-000000000002',first[0].id]);
 await pay();await pay();
 const [{book}]=await query("select public.debt_book($1,'supplier','','all','due',0,current_date-1,current_date+1) book",[b]);
 assert.equal(book.total,'300');
 assert.equal((await query("select public.dashboard_cash($1,$2,now()-interval '1 hour',now()+interval '1 hour') d",[b,s]))[0].d.cash,800);
 await db.exec(login(2));await assert.rejects(buy(),/permission denied/);
 }finally{await db.close();}
});

test('debt CSV source returns all matching pages and rejects a foreign tenant',async()=>{
 const db=new PGlite();
 try{
 await bootstrap(sql=>db.exec(sql));await db.exec(login(1));
 const rows=async(sql,args=[])=>(await db.query(sql,args)).rows;
 const [{id:b}]=await rows("select public.open_business('Synthetic export','Main') id");
 const [{id:c}]=await rows("insert into public.contacts(business_id,kind,name) values($1,'customer','=Synthetic') returning id",[b]);
 for(let n=0;n<25;n++)await rows("select public.write_debt($1,gen_random_uuid(),100,'Export',$2,current_date,null)",[b,c]);
 const exportRows=()=>rows("select public.export_debts($1,'customer','=Synthetic','all','due',current_date-1,current_date+1) result",[b]);
 assert.equal((await exportRows())[0].result.length,25);
 await db.exec(login(2));await assert.rejects(exportRows(),/permission denied/);
 }finally{await db.close();}
});

test('mixed tender is exact and full return refunds prepaid cash once',async()=>{
 const db=new PGlite();
 try{
 await bootstrap(sql=>db.exec(sql));await db.exec(login(1));
 const rows=async(sql,args=[])=>(await db.query(sql,args)).rows;
 const [{id:b}]=await rows("select public.open_business('Synthetic mixed','Main') id");
 const [{id:s}]=await rows('select id from public.stores');
 const [{id:p}]=await rows("insert into public.products(business_id,name,barcode,price) values($1,'Tea','ABC',1000) returning id",[b]);
 const [{id:c}]=await rows("insert into public.contacts(business_id,kind,name) values($1,'customer','Buyer') returning id",[b]);
 await rows("select public.adjust_stock($1,$2,$3,10,'Initial')",[b,s,p]);
 await rows('select public.change_shift($1,$2,100,false)',[b,s]);
 const args=[b,s,'40000000-0000-0000-0000-000000000001',JSON.stringify([{product_id:p,quantity:1}]),c];
 await assert.rejects(rows("select public.checkout_on_account($1,$2,$3,$4,800,300,0,1000,$5,current_date)",args),/invalid credit sale/);
 const sell=()=>rows("select public.checkout_on_account($1,$2,$3,$4,200,100,0,1000,$5,current_date) id",args);
 const [{id:sale}]=await sell();assert.equal((await sell())[0].id,sale);
 const [{book}]=await rows("select public.debt_book($1,'customer','','all','due',0,current_date-1,current_date+1) book",[b]);
 assert.equal(book.total,'700');
 const request='40000000-0000-0000-0000-000000000002';
 const ret=()=>rows("select public.return_credit_sale($1,$2,$3,'Mixed refund','cash')",[b,sale,request]);
 await ret();await ret();
 const [{result}]=await rows('select public.credit_return_result($1,$2) result',[b,request]);
 assert.equal(result.reversed,'700');assert.equal(result.refunded,'300');
 assert.equal((await rows("select public.dashboard_cash($1,$2,now()-interval '1 hour',now()+interval '1 hour') d",[b,s]))[0].d.cash,0);
 assert.equal((await rows('select quantity from public.stock'))[0].quantity,'10.000');
 const mixed2=await rows("select public.checkout_on_account($1,$2,gen_random_uuid(),$3,200,100,0,2000,$4,current_date) id",
   [b,s,JSON.stringify([{product_id:p,quantity:2}]),c]);
 await rows("select public.partial_credit_return($1,$2,gen_random_uuid(),$3,1,'Half','cash')",[b,mixed2[0].id,p]);
 const remaining=(await rows("select public.debt_book($1,'customer','','active','due',0,current_date-1,current_date+1) book",[b]))[0].book;
 assert.equal(remaining.total,'700');
 assert.equal((await rows("select public.dashboard_cash($1,$2,now()-interval '1 hour',now()+interval '1 hour') d",[b,s]))[0].d.cash,200);

 }finally{await db.close();}
});

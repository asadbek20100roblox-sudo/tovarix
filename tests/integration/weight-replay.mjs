import {chromium} from 'playwright';
import {createServer} from 'vite';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,login} from '../bootstrap.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';

test('offline kg intent survives reload, duplicate retry and price conflict',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await bootstrap(sql=>db.exec(sql));await db.exec(login(1));
 const one=async(sql,args=[])=>(await db.query(sql,args)).rows[0];
 const {b}=await one("select public.open_business('Store','First') b");
 const {id:s}=await one('select id from public.stores');
 const {id:p}=await one("insert into public.products(business_id,name,barcode,price,cost,attributes) values($1,'Olma','TVX101',12500,5000,$2) returning id",[b,{unit:'kg'}]);
 await one("select public.adjust_stock($1,$2,$3,4,'Initial')",[b,s,p]);
 await one("select public.change_shift($1,$2,0,false)",[b,s]);
 const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:4391},optimizeDeps:{noDiscovery:true}});await server.listen();
 t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM});t.after(()=>browser.close());
 const page=await browser.newPage();
 await page.goto(server.resolvedUrls.local[0]+'src/units.ts');
 await page.evaluate(async()=>{window.sales=await import('/src/sale-queue.ts');window.units=await import('/src/units.ts')});
 await page.context().setOffline(true);
 await page.evaluate(async({b,s,p})=>{
   const {quantity,total}=window.units.quote(12500,'1,350','',false,true);
   for(let i=0;i<2;i++)await window.sales.saveSale({scope:'local',created:i,status:'pending',request:{
    p_business:b,p_store:s,p_request:crypto.randomUUID(),p_lines:[{product_id:p,quantity,expected_price:12500}],
    p_cash:total,p_card:0,p_discount:0,p_expected:total}});
 },{b,s,p});
 await page.context().setOffline(false);await page.reload();
 const rows=await page.evaluate(async()=>{window.sales=await import('/src/sale-queue.ts');return window.sales.listSales('local')});
 assert.equal(rows.length,2);
 const submit=({request:r})=>one('select public.checkout($1,$2,$3,$4,$5,$6,$7,$8) id',
  [r.p_business,r.p_store,r.p_request,JSON.stringify(r.p_lines),r.p_cash,r.p_card,r.p_discount,r.p_expected]);
 const result=await submit(rows[0]);
 await one('update public.products set price=13000 where id=$1',[p]);
 assert.deepEqual(await submit(rows[0]),result);
 await assert.rejects(submit(rows[1]),/price changed/);
 assert.equal(Number((await one('select quantity from public.stock where product_id=$1',[p])).quantity),2.65);
 assert.equal(rows[1].request.p_cash,16875);
 assert.equal(await page.evaluate(()=>window.sales.checkoutConflict({code:'P0001',message:'product price changed'})),'price');
});

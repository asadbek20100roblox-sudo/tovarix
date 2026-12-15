import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login } from './bootstrap.mjs';

test('purchase orders receive in parts, keep exact cost and batch stock, and reject over-receipt',async()=>{
  const db=new PGlite();
  const q=async(sql,args)=>(await db.query(sql,args)).rows;
  try {
    await bootstrap(sql=>db.exec(sql));
    await db.exec(login(1));
    const [{id:b}]=await q("select public.open_business('Order fixture','Main') id");
    const [{id:s}]=await q('select id from public.stores where business_id=$1',[b]);
    const progress=async()=>(await q('select public.onboarding_progress($1,$2) data',[b,s]))[0].data;
    assert.equal((await progress()).catalog,false);
    assert.equal((await progress()).branch,true);
    await db.exec("reset role; update public.subscriptions set plan='START',paid_until=now()+interval '1 day'");
    await db.exec(login(1));
    const [{id:p}]=await q("insert into public.products(business_id,name,barcode,price) values($1,'Tea','ORDER',500) returning id",[b]);
    const [{id:c}]=await q("select public.create_debt_supplier($1,'Synthetic supplier') id",[b]);
    const req=n=>'07400000-0000-0000-0000-00000000000'+n;
    const create=async()=>(await q("select public.create_purchase_order($1,$2,$3,$4,'Testing',$5) id",
      [b,s,c,req(1),JSON.stringify([{product_id:p,quantity:3,total:100}])]))[0].id;
    const order=await create();
    assert.equal(await create(),order);
    assert.equal((await progress()).catalog,true);
    assert.equal((await q('select quantity from public.stock')).length,0);
    const receive=async(n,qty)=>(await q("select public.receive_purchase_order($1,$2,$3,$4,$5,$6,current_date+10,false,'transfer','LOT-42',current_date+15) id",
      [b,s,order,p,req(n),qty]))[0].id;
    const first=await receive(2,1);
    assert.equal(await receive(2,1),first);
    await assert.rejects(receive(2,2),/request mismatch/);
    await assert.rejects(receive(3,3),/quantity exceeds/);
    const remaining=await receive(3,2);
    assert.notEqual(remaining,first);
    assert.equal(Number((await q('select quantity from public.stock'))[0].quantity),3);
    assert.equal(Number((await q('select * from public.inventory_lots($1,$2,$3)',[b,s,p]))[0].quantity),3);
    assert.deepEqual((await q('select total_uzs from public.purchase_access order by total_uzs')).map(r=>Number(r.total_uzs)),[33,67]);
    assert.equal(Number((await q('select public.purchase_orders_view($1,$2) orders',[b,s]))[0].orders[0].items[0].received),3);
    await db.exec(login(2));
    await assert.rejects(receive(4,1),/permission denied/);
    await assert.rejects(progress(),/permission denied/);
    await assert.rejects(q('select public.purchase_orders_view($1,$2)',[b,s]),/permission denied/);
  } finally {await db.close();}
});

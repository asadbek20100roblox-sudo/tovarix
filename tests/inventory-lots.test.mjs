import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login } from './bootstrap.mjs';

test('lot intake replays, FEFO excludes expired inventory and returns restore the original lot',async()=>{
  const db=new PGlite();
  const q=async(sql,args)=>(await db.query(sql,args)).rows;
  try {
    await bootstrap(sql=>db.exec(sql));
    await db.exec(login(1));
    const [{id:b}]=await q("select public.open_business('Lots','Main') id");
    const [{id:s}]=await q('select id from public.stores where business_id=$1',[b]);
    const [{id:p}]=await q("insert into public.products(business_id,name,barcode,price) values($1,'Tea','LOT',500) returning id",[b]);
    const request=n=>'07200000-0000-0000-0000-00000000000'+n;
    const receive=async(n,label,expiry)=>(await q('select public.receive_inventory_lot($1,$2,$3,$4,$5,current_date+$6::integer,1,2) id',[b,s,p,request(n),label,expiry]))[0].id;
    const first=await receive(1,'first',3);
    assert.equal(await receive(1,'first',3),first);
    await receive(2,'later',6);
    await receive(3,'expired',-2);
    await q('select public.change_shift($1,$2,0,false)',[b,s]);
    const checkout=(qty,n)=>q('select public.checkout($1,$2,$3,$4,$5,0,0,$5) id',
      [b,s,request(n),JSON.stringify([{product_id:p,quantity:qty}]),qty*500]);
    const lots=async()=>Object.fromEntries((await q('select * from public.inventory_lots($1,$2,$3)',[b,s,p])).map(l=>[l.label,Number(l.quantity)]));
    const [{id:sale}]=await checkout(3,4);
    assert.deepEqual(await lots(),{later:1,expired:2});
    await assert.rejects(checkout(2,5),/insufficient unexpired stock/);
    assert.equal(Number((await q('select quantity from public.stock'))[0].quantity),3);
    await assert.rejects(q("select public.adjust_stock($1,$2,$3,-1,'Synthetic')",[b,s,p]),/batch-aware/);
    await q("select public.partial_return($1,$2,$3,$4,1,'Synthetic return')",[b,sale,request(6),p]);
    assert.deepEqual(await lots(),{first:1,later:1,expired:2});
    await db.exec("reset role; update public.subscriptions set plan='PLUS',paid_until=now()+interval '1 day'");
    await db.exec(login(1));
    const [{id:dest}]=await q("insert into public.stores(business_id,name) values($1,'Second') returning id",[b]);
    const move=()=>q('select public.transfer_stock_once($1,$2,$3,$4,1,$5)',[b,s,dest,p,request(7)]);
    await move(); await move();
    const moved=await q('select * from public.inventory_lots($1,$2,$3)',[b,dest,p]);
    assert.equal(moved.length,1);
    assert.equal(moved[0].label,'expired');
    assert.equal(Number(moved[0].quantity),1);
    assert.equal(Number((await q('select quantity from public.stock where store_id=$1',[dest]))[0].quantity),1);
    await db.exec(login(2));
    await assert.rejects(lots(),/permission denied/);
  } finally {await db.close();}
});

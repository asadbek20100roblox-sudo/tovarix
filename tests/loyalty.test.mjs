import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login } from './bootstrap.mjs';

test('loyalty posts once, rolls back an unaffordable reward and reverses proportional points',async()=>{
  const db=new PGlite();
  const q=async(sql,args)=>(await db.query(sql,args)).rows;
  try {
    await bootstrap(sql=>db.exec(sql));
    await db.exec(login(1));
    const [{id:b}]=await q("select public.open_business('Loyalty','Main') id");
    const [{id:s}]=await q('select id from public.stores where business_id=$1',[b]);
    const [{id:p}]=await q("insert into public.products(business_id,name,barcode,price) values($1,'Tea','POINTS',500) returning id",[b]);
    const [{id:c}]=await q("insert into public.contacts(business_id,kind,name) values($1,'customer','Buyer') returning id",[b]);
    await q("select public.adjust_stock($1,$2,$3,20,'Opening')",[b,s,p]);
    await q('select public.change_shift($1,$2,0,false)',[b,s]);
    const req=n=>'07300000-0000-0000-0000-00000000000'+n;
    const sale=async(n,qty,points,net)=>(await q('select public.checkout_loyalty($1,$2,$3,$4,$5,0,0,$5,$6,$7) id',
      [b,s,req(n),JSON.stringify([{product_id:p,quantity:qty}]),net,c,points]))[0].id;
    const balance=async()=>(await q('select public.loyalty_profile($1,$2) data',[b,c]))[0].data.points;
    await assert.rejects(sale(1,4,0,2000),/loyalty unavailable/);
    await q("select public.loyalty_profile($1,null,'save',true,100,100,50::smallint)",[b]);
    await assert.rejects(sale(1,2,4,600),/insufficient loyalty points/);
    assert.equal(Number((await q('select quantity from public.stock'))[0].quantity),20);
    const first=await sale(1,4,0,2000);
    assert.equal(await balance(),'20');
    assert.equal(await sale(1,4,0,2000),first);
    const second=await sale(2,2,4,600);
    assert.equal(await balance(),'22');
    await q("select public.partial_return($1,$2,$3,$4,1,'Synthetic')",[b,second,req(3),p]);
    assert.equal(await balance(),'21');
    await q("select public.partial_return($1,$2,$3,$4,1,'Synthetic')",[b,second,req(4),p]);
    assert.equal(await balance(),'20');
    await q("select public.return_sale($1,$2,'Synthetic')",[b,first]);
    assert.equal(await balance(),'0');
    await db.exec(login(2));
    await assert.rejects(balance(),/permission denied/);
  } finally {await db.close();}
});

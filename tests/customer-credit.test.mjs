import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login } from './bootstrap.mjs';

test('a rejected credit sale rolls back stock and a repayment frees customer headroom', async()=>{
  const db=new PGlite();
  const q=async(sql,args)=> (await db.query(sql,args)).rows;
  try {
    await bootstrap(sql=>db.exec(sql));
    await db.exec(login(1));
    const [{id:b}]=await q("select public.open_business('Credit fixture','Main') id");
    const [{id:s}]=await q('select id from public.stores where business_id=$1',[b]);
    const [{id:p}]=await q("insert into public.products(business_id,name,barcode,price) values($1,'Tea','CREDIT',500) returning id",[b]);
    const [{id:c}]=await q("insert into public.contacts(business_id,kind,name) values($1,'customer','Buyer') returning id",[b]);
    await q("select public.adjust_stock($1,$2,$3,3,'Initial')",[b,s,p]);
    await q("select public.change_shift($1,$2,0,false)",[b,s]);
    await q("select public.customer_profile($1,$2,'save',600,'Regular','Synthetic')",[b,c]);
    const req=n=>'07100000-0000-0000-0000-00000000000'+n;
    const sale=async n=>(await q("select public.checkout_on_account($1,$2,$3,$4,0,0,0,500,$5,current_date+5) id",
      [b,s,req(n),JSON.stringify([{product_id:p,quantity:1}]),c]))[0].id;
    const first=await sale(1);
    assert.equal(await sale(1),first);
    await assert.rejects(sale(2),/customer credit limit exceeded/);
    assert.equal(Number((await q('select quantity from public.stock'))[0].quantity),2);
    await db.exec('reset role');
    const [{id:d}]=await q('select id from commerce_private.customer_debts where sale_id=$1',[first]);
    await db.exec(login(1));
    await q("select public.repay_debt_at_store($1,$2,$3,$4,400,'Synthetic','cash')",[b,s,req(3),d]);
    await sale(2);
    assert.equal((await q('select public.customer_profile($1,$2) data',[b,c]))[0].data.balance,'600');
    await db.exec(login(2));
    await assert.rejects(q("select public.customer_profile($1,$2,'save',10000)",[b,c]),/permission denied/);
  } finally {await db.close();}
});

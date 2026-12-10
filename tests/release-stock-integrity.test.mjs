import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login, user } from './bootstrap.mjs';
import { collectByKey } from '../src/keyset.ts';

test('keyset catalogue follows short server pages and rejects a stale cursor',async()=>{
  const rows=Array.from({length:1203},(_,i)=>({id:String(i).padStart(4,'0')}));
  const result=await collectByKey(async after=>({data:rows.filter(x=>after===undefined||x.id>after).slice(0,177),error:null}),row=>row.id);
  assert.deepEqual(result,rows);
  await assert.rejects(collectByKey(async()=>({data:[rows[0]],error:null}),row=>row.id),/Invalid page cursor/);
});

test('stock mutations preserve product tenancy and replay one adjustment',async()=>{
  const db=new PGlite();
  try{
    await bootstrap(sql=>db.exec(sql));
    const create=async n=>{
      await db.exec(`reset role; update auth.users set email_confirmed_at=now() where id='${user(n)}'; ${login(n)}`);
      const id=(await db.query("select public.open_business('Synthetic','Branch') id")).rows[0].id;
      const store=(await db.query('select id from public.stores where business_id=$1',[id])).rows[0].id;
      const product=(await db.query("insert into public.products(business_id,name,barcode,price) values ($1,'Tea','123',100) returning id",[id])).rows[0].id;
      return {id,store,product};
    };
    const foreign=await create(2), own=await create(1), key=randomUUID();
    const adjust=(product,delta)=>db.query("select public.adjust_stock_once($1,$2,$3,$4,'Delivery',$5) qty",[own.id,own.store,product,delta,key]);
    await assert.rejects(adjust(foreign.product,1),/permission denied/);
    await assert.rejects(db.query("select public.adjust_stock($1,$2,$3,1,'Delivery')",[own.id,own.store,foreign.product]),/stock_business_id_product_id_fkey/);
    await assert.rejects(db.query("select public.count_stock($1,$2,$3,0,1,'Count')",[own.id,own.store,foreign.product]),/stock_business_id_product_id_fkey/);
    assert.deepEqual((await adjust(own.product,2)).rows,(await adjust(own.product,2)).rows);
    await assert.rejects(adjust(own.product,3),/different payload for request/);
    assert.equal(Number((await db.query('select quantity from public.stock where business_id=$1',[own.id])).rows[0].quantity),2);
    assert.equal((await db.query("select count(*)::int n from public.audit_log where business_id=$1 and action='stock.adjust'",[own.id])).rows[0].n,1);
    const countKey = randomUUID();
    const count = (product, expected, amount, request) => db.query(
      "select public.count_stock_once($1,$2,$3,$4,$5,'Count',$6) qty",
      [own.id,own.store,product,expected,amount,request]);
    await assert.rejects(count(foreign.product,2,3,countKey),/permission denied/);
    assert.equal(Number((await count(own.product,2,3,countKey)).rows[0].qty),3);
    await db.query("select public.adjust_stock($1,$2,$3,-1,'Inventory correction')",[own.id,own.store,own.product]);
    assert.equal(Number((await count(own.product,2,3,countKey)).rows[0].qty),3);
    await assert.rejects(count(own.product,2,4,countKey),/different payload/);
    await assert.rejects(count(own.product,3,4,randomUUID()),/stock changed/);
    assert.equal(Number((await db.query('select quantity from public.stock where business_id=$1',[own.id])).rows[0].quantity),2);
    assert.equal((await db.query("select count(*)::int n from public.audit_log where business_id=$1 and action='stock.count'",[own.id])).rows[0].n,1);
  } finally {await db.close();}
});

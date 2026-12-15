import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login, migrate } from './bootstrap.mjs';

test('upgrading a populated v0.7 fixture preserves sales, UUID replay and untracked stock',async()=>{
  const db=new PGlite();
  const run=sql=>db.exec(sql);
  const q=async(sql,args)=>(await db.query(sql,args)).rows;
  const baseline='20261203100000';
  try {
    await bootstrap(run,baseline);
    await run(login(1));
    const [{id:b}]=await q("select public.open_business('Upgrade fixture','Main') id");
    const [{id:s}]=await q('select id from public.stores where business_id=$1',[b]);
    const [{id:p}]=await q("insert into public.products(business_id,name,barcode,price) values($1,'Tea','LEGACY',500) returning id",[b]);
    await q("select public.adjust_stock($1,$2,$3,5,'Opening')",[b,s,p]);
    await q('select public.change_shift($1,$2,0,false)',[b,s]);
    const args=[b,s,'07500000-0000-0000-0000-000000000001',JSON.stringify([{product_id:p,quantity:2}])];
    const checkout=()=>q('select public.checkout($1,$2,$3,$4,1000,0,0,1000) id',args);
    const [old]=await checkout();
    const sales=()=>q('select id,total,items,credit from public.sales_access order by id');
    const previous=await sales();
    await run('reset role');
    await migrate(run,{after:baseline});
    await run(login(1));
    assert.deepEqual(await sales(),previous);
    assert.deepEqual(await checkout(),[old]);
    assert.equal(Number((await q('select quantity from public.stock'))[0].quantity),3);
    assert.deepEqual(await q('select * from public.inventory_lots($1,$2,$3)',[b,s,p]),[]);
    assert.equal((await q('select public.loyalty_profile($1) data',[b]))[0].data.enabled,false);
    assert.equal((await q('select public.telegram_settings($1) data',[b]))[0].data.linked,false);
    await run(login(2));
    assert.equal((await sales()).length,0);
  } finally {await db.close();}
});

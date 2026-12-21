import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login } from './bootstrap.mjs';
import { parseCatalogCsv, validateCatalogRows } from '../src/catalog-input.ts';

test('catalog mapping preserves quoted fields and leading zeroes and rejects bad rows', () => {
  const records=parseCatalogCsv('\uFEFFprice,code,cost,product\r\n100,00042,60,"Tea, black"\r\n100,00042,50,Duplicate\r\n,7,0,Missing');
  const validated=validateCatalogRows(records.slice(1),{price:0,barcode:1,cost:2,name:3});
  assert.deepEqual(validated.products,[{name:'Tea, black',barcode:'00042',price:100,cost:60}]);
  assert.deepEqual(validated.errors,[3,4]);
  assert.throws(()=>parseCatalogCsv('"incomplete\n'));
});

test('catalog import enforces tenancy, rolls back a mixed batch and replays the same UUID',async()=>{
  const db=new PGlite();
  try {
    await bootstrap(sql=>db.exec(sql));
    await db.exec(login(1));
    const {rows:[{id}]}=await db.query("select public.open_business('Catalog fixture','Main') id");
    await db.exec("reset role;update public.subscriptions set plan='STANDARD',paid_until=now()+interval '1 month';"+login(1));
    const apple={name:'Apple',barcode:'Z',price:10,cost:5};
    const request=n=>'70000000-0000-0000-0000-00000000000'+n;
    const apply=async(n,rows,mode='reject')=>(await db.query('select public.import_catalog($1,$2,$3,$4) summary',
      [id,request(n),JSON.stringify(rows),mode])).rows[0].summary;
    assert.deepEqual(await apply(1,[apple]),{inserted:1,updated:0,skipped:0});
    assert.deepEqual(await apply(1,[apple]),{inserted:1,updated:0,skipped:0});
    const pear={name:'Pear',barcode:'A',price:20,cost:10};
    await assert.rejects(apply(1,[pear]),/different payload/);
    await assert.rejects(apply(2,[pear,apple]),/already in catalog/);
    assert.equal((await db.query("select count(*) n from public.products where barcode='A'")).rows[0].n,0);
    assert.deepEqual(await apply(3,[pear,apple],'skip'),{inserted:1,updated:0,skipped:1});
    assert.deepEqual(await apply(4,[{...apple,price:15}],'update'),{inserted:0,updated:1,skipped:0});
    await db.exec(login(2));
    await assert.rejects(apply(5,[pear],'update'),/permission denied/);
  } finally {await db.close();}
});

test('opening stock is atomic, branch scoped and replay-safe',async()=>{
  const db=new PGlite();
  try {
    await bootstrap(sql=>db.exec(sql));
    await db.exec(login(1));
    const {rows:[{id}]}=await db.query("select public.open_business('Opening','Branch') id");
    const {rows:[{store}]}=await db.query('select id as store from public.stores where business_id=$1',[id]);
    await db.exec("reset role;update public.subscriptions set plan='START',paid_until=now()+interval '1 month';"+login(1));
    const tea={name:'Tea',barcode:'00019',category:'Beverages',price:30,cost:10,stock:42};
    const apply=(request,rows)=>db.query('select public.import_opening($1,$2,$3,$4)',
      [id,store,'83000000-0000-0000-0000-00000000000'+request,JSON.stringify(rows)]);
    await assert.rejects(apply(1,[tea,{...tea,barcode:'00018',stock:-1}]),/invalid opening/);
    await apply(2,[tea]);
    await apply(2,[tea]);
    await assert.rejects(apply(2,[{...tea,stock:20}]),/different payload/);
    await assert.rejects(apply(3,[tea]),/already in catalog/);
    assert.deepEqual((await db.query("select quantity::int as qty,attributes->>'category' as category from public.stock s join public.products p on p.id=s.product_id where barcode='00019'")).rows,[{qty:42,category:'Beverages'}]);
    await db.exec(login(2));
    await assert.rejects(apply(4,[tea]),/permission denied/);
  } finally {await db.close();}
});

test('opening XLSX preview preserves category, leading zeros and refuses invalid stock',()=>{
  const rows=[['Milk','0001',50,20,'Dairy','1.250'],['Milk','0002',50,20,'Dairy','-2']];
  const result=validateCatalogRows(rows,{name:0,barcode:1,price:2,cost:3},{category:4,stock:5});
  assert.equal(result.products[0].stock,1.25);
  assert.equal(result.products[0].category,'Dairy');
  assert.equal(result.products[0].barcode,'0001');
  assert.deepEqual(result.errors,[3]);
});

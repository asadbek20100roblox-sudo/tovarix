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

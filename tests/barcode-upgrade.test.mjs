import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap,login } from './bootstrap.mjs';
import { barcodeIndex, validCode, detectedFormat, repeatScan } from '../src/barcode-lookup.ts';

test('check digits, Code 128 input, aliases and adjustable scan lock',()=>{
  for (const [value,type] of [['4006381333931','ean13'],['96385074','ean8'],['036000291452','upca']]) {
    assert.equal(detectedFormat(value),type);
    assert.ok(validCode(value,type));
    assert.ok(!validCode(value.slice(0,-1)+'9',type));
  }
  assert.ok(!validCode('T\n01','code128'));
  const item={barcode:'036000291452',alias:'T0000011234'};
  const lookup=barcodeIndex([item]);
  assert.equal(lookup('0036000291452').product,item);
  assert.equal(lookup(item.alias).product,item);
  assert.equal(lookup('XYZ').product,undefined);
  const last={key:'Tea',at:100};
  assert.equal(repeatScan(last,'Tea',599,500),true);
  assert.equal(repeatScan(last,'Tea',600,500),false);
  assert.equal(repeatScan(last,'Milk',101,500),false);
  assert.equal(repeatScan(last,'Tea',101,0),false);
});

test('barcode registry is tenant-scoped, atomic, idempotent and preserves primary codes',async()=>{
  const db=new PGlite();
  try {
    await bootstrap(sql=>db.exec(sql));
    await db.exec(login(1));
    const scalar=async(sql,params=[])=>(await db.query(sql,params)).rows[0]?.v;
    const business=await scalar("select public.open_business('A shop','Main') v");
    const insert=code=>scalar("insert into public.products(business_id,name,barcode,price) values($1,'Tea',$2,100) returning id v",[business,code]);
    const id=await insert('036000291452');
    await assert.rejects(insert('0036000291452'),/duplicate/);
    const second=await insert('SECOND');
    const manage=(ids,remove=null)=>scalar('select public.manage_barcodes($1,$2,$3) v',[business,ids,remove]);
    const count=()=>scalar('select count(*)::int v from public.product_barcodes');
    await assert.rejects(manage([id,'ffffffff-ffff-ffff-ffff-ffffffffffff']),/unavailable/);
    assert.equal(await count(),2);
    assert.equal(await manage([id,second]),2);
    assert.equal(await manage([id,second]),0);
    const alias=await scalar('select code v from public.product_barcodes where product_id=$1 and secondary',[id]);
    assert.match(alias,/^T\d{10}$/);
    await assert.rejects(insert(alias),/duplicate/);
    await assert.rejects(db.exec('delete from public.product_barcodes'),/permission denied/);
    await db.exec(login(2));
    assert.equal(await count(),0);
    await assert.rejects(manage([id],alias),/permission denied/);
    await db.exec(login(1));
    assert.equal(await manage([id],'036000291452'),0);
    assert.equal(await manage([id],alias),1);
    assert.equal(await manage([id],alias),0);
    assert.equal(await scalar('select barcode v from public.products where id=$1',[id]),'036000291452');
  } finally {await db.close();}
});

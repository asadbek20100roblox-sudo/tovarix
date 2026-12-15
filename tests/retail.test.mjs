import test from 'node:test';
import assert from 'node:assert/strict';
import { instalments, stockFloor, outstandingSchedule } from '../src/retail.ts';

test('reorder floors accept zero and weighted stock and default safely',()=>{
  assert.deepEqual(['0','2.345','-8','NaN','',undefined].map(stockFloor),[0,2.345,5,5,5,5]);
});
test('instalments conserve whole UZS across month boundaries and never schedule past due',()=>{
  for(let count=2;count<=12;count++) {
    const rows=instalments(1000001,count,'2028-02-26','2028-03-20');
    assert.equal(rows.reduce((sum,row)=>sum+row.amount,0),1000001);
    assert.equal(rows.at(-1).date,'2028-03-20');
    assert.equal(new Set(rows.map(r=>r.date)).size,count);
  }
  assert.deepEqual(instalments(2,3,'2028-02-26','2028-03-20'),[]);
  assert.deepEqual(instalments(500,4,'2028-02-26','2028-02-27'),[]);
});

test('Excel workbooks round-trip category, text barcodes and formula-like labels safely',async t=>{
  const {readSpreadsheetRows,exportCatalog,exportReport}=await import('../src/spreadsheet.ts');
  const {resolveObjectURL}=await import('node:buffer');
  let sheet;
  globalThis.document={createElement:()=>({click(){sheet=resolveObjectURL(this.href);}})};
  t.after(()=>{delete globalThis.document;});
  await exportCatalog([{name:'Tea',barcode:'00019',price:100,cost:70,attributes:{category:'Drinks'}}]);
  assert.deepEqual((await readSpreadsheetRows(sheet))[1],['Tea','00019',100,70,'Drinks']);
  await exportReport([['=1+2',123]],'xlsx');
  assert.deepEqual((await readSpreadsheetRows(sheet))[0],['=1+2',123]);
});

test('partial settlements cover earliest instalments and never change the debt',()=>{
  const plan={balance:1000,count:3,start:'2026-12-15',due:'2026-12-31'};
  assert.deepEqual(outstandingSchedule(plan,600).map(row=>row.outstanding),[0,267,333]);
  assert.equal(plan.balance,1000);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { instalments, stockFloor } from '../src/retail.ts';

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

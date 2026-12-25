import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
const path=new URL('../src/retail-workflow.ts',import.meta.url);
async function api(){
 // Report missing implementation as expected assertion failure, not import error.
 const source=await readFile(path,'utf8').catch(()=>null);
 assert.ok(source,'retail workflow implementation is missing');
 return import(path.href);
}
test('cash denomination addition stays within the existing 15 digit field limit',async()=>{
 const { addCashNotes }=await api();
 assert.equal(addCashNotes('',20000),'20000');
 assert.equal(addCashNotes('20000',10000),'30000');
 assert.equal(addCashNotes('000020000',10000),'30000');
 assert.equal(addCashNotes('999999999999999',1000),null);
 assert.equal(addCashNotes('-2',1000),null);
 assert.equal(addCashNotes('1000',-1),null);
});
test('remaining stock quick fill uses only valid net quantities without rounding above availability',async()=>{
 const { remainingInput }=await api();
 assert.equal(remainingInput(1.375),'1.375');
 assert.equal(remainingInput(.1),'0.1');
 assert.equal(remainingInput(10),'10');
 assert.equal(remainingInput(.10009),null);
 assert.equal(remainingInput(-1),null);
 assert.equal(remainingInput(Infinity),null);
 assert.equal(remainingInput(0),null);
});
test('selected visible products retain prior hidden selection and never exceed 500 rows',async()=>{
 const { mergeVisibleSelection }=await api();
 const prior=['hidden','b'];
 assert.deepEqual(mergeVisibleSelection(prior,['b','a']),['hidden','b','a']);
 assert.deepEqual(mergeVisibleSelection(prior,['b']),prior);
 const max=Array.from({length:499},(_,i)=>String(i));
 assert.equal(mergeVisibleSelection(max,['a','b','c']).length,500);
 assert.equal(mergeVisibleSelection(max,['a','b','c']).at(-1),'a');
});
test('inventory lot expiry compares calendar dates rather than local-time or invalid normalized dates',async()=>{
 const { expiryDays, visibleLots }=await api();
 assert.equal(expiryDays('2026-12-25','2026-12-26'),-1);
 assert.equal(expiryDays('2026-12-26','2026-12-26'),0);
 assert.equal(expiryDays('2027-01-02','2026-12-26'),7);
 assert.equal(expiryDays('2026-02-30','2026-12-26'),null);
 const lots=[{label:'Later',expires_on:'2027-01-20',quantity:2},{label:'Soon',expires_on:'2027-01-02',quantity:3},{label:'Expired',expires_on:'2026-12-25',quantity:2},{label:'Unknown',expires_on:'bad',quantity:1}];
 assert.deepEqual(visibleLots(lots,'all','2026-12-26').map(l=>l.label),['Expired','Soon','Later','Unknown']);
 assert.deepEqual(visibleLots(lots,'week','2026-12-26').map(l=>l.label),['Soon']);
 assert.deepEqual(visibleLots(lots,'expired','2026-12-26').map(l=>l.label),['Expired']);
});

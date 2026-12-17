import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findTerm,activationRisk} from '../src/subscription-guard.ts';
test('CONTROL resolves exact shop id across pages and guards paid terms and trials',async()=>{
 const id=crypto.randomUUID(),term={id,plan:'START',paid_until:'2027-02-01T00:00:00+05:00'};
 const got=await findTerm(id.toUpperCase(),async n=>n===25?[term]:Array(26).fill({...term,id:'other'}));
 assert.equal(got.id,id);
 const now=Date.parse('2027-01-31T18:59:59Z');
 assert.equal(activationRisk(got,'STANDARD',now),'paid');
 assert.equal(activationRisk(got,'START',now),null);
 assert.equal(activationRisk(got,'STANDARD',now+1000),null);
 assert.equal(activationRisk({...got,paid_until:null,trial_until:got.paid_until},'START',now),'trial');
 assert.equal(activationRisk(await findTerm(id,async()=>null),'START'),'unknown');
 assert.equal(activationRisk({...got,paid_until:'invalid'},'START'),'unknown');
});

import {customUnit,frequentProducts} from '../src/units.ts';
test('extra units cannot shadow fractional IDs, recent popularity counts receipts net of returns',()=>{
 assert.equal(customUnit('  Savat '),'savat');
 for(const bad of ['KG','l','piece','m²','m3','<b>',''])assert.equal(customUnit(bad),null);
 const item=(product_id,quantity)=>({product_id,quantity});
 const row={items:[item('a',1.35),item('b',5)]};
 assert.deepEqual(frequentProducts([row,{...row,sale_returns:{}},{...row,partial_returns:[item('a',1.25),item('a',.1),item('b',4)]}]),[['b',2],['a',1]]);
});

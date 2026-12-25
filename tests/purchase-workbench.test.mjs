import assert from 'node:assert/strict';
import test from 'node:test';
import { filterPurchaseOrders,purchaseCounts,purchaseProgress,purchaseRemaining,parsePurchaseOrders } from '../src/purchase-workbench.ts';
const line=(ordered,received,product='p',name='Tea')=>({product,name,ordered,received,total:100});
const order=(id,items,supplier='Synthetic supplier',reference='Receipt')=>({id,reference,supplier,items});
const complete=order('1',[line(1,1),line(1000,1000,'w','Rice')]);
const partial=order('2',[line(1,1),line(1000,0,'w','Rice')],'Vendor Two','Ref-2');
const open=order('3',[line(0.3,0)],'Vendor One','Ref-3');
test('order progress counts product lines, never sums unlike quantities',()=>{
 assert.deepEqual(purchaseProgress(complete),{status:'complete',completed:2,lines:2});
 assert.deepEqual(purchaseProgress(partial),{status:'partial',completed:1,lines:2});
 assert.deepEqual(purchaseProgress(open),{status:'open',completed:0,lines:1});
 assert.deepEqual(purchaseProgress(order('4',[line(1,.5)])),{status:'partial',completed:0,lines:1});
 assert.deepEqual(purchaseCounts([complete,partial,open]),{all:3,complete:1,partial:1,open:1});
});
test('searches only displayed supplier, reference, product and combines status',()=>{
 const list=[complete,partial,open];
 assert.deepEqual(filterPurchaseOrders(list,'VENDOR rice','partial'),[partial]);
 assert.deepEqual(filterPurchaseOrders(list,'ref-3','open'),[open]);
 assert.deepEqual(filterPurchaseOrders(list,'rice','open'),[]);
 assert.deepEqual(filterPurchaseOrders(list,'2','all'),[partial]);
 assert.deepEqual(filterPurchaseOrders(list,'  ','all'),list);
});
test('decimal remaining quantity matches server precision',()=>{
 assert.equal(purchaseRemaining(line(.3,.1)),.2);
 assert.equal(purchaseRemaining(line(.3,.299)),.001);
 assert.equal(purchaseRemaining(line(.3,.3)),0);
});
test('malformed responses must be error, never empty or fake progress',()=>{
 assert.deepEqual(parsePurchaseOrders([complete,partial]),[complete,partial]);
 assert.deepEqual(parsePurchaseOrders([]),[]);
 for(const bad of [null,{},[order('1',[])],[order('1',[line(0,0)])],[order('1',[line(1,2)])],[order('1',[line(1,'0')])],[complete,complete]]) assert.throws(()=>parsePurchaseOrders(bad));
});

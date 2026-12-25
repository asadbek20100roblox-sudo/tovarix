import test from 'node:test';
import assert from 'node:assert/strict';
import * as replenishment from '../src/replenishment.ts';
import {stockFloor} from '../src/retail.ts';
import {searchKey} from '../src/units.ts';
const product=(id,name,unit,minimum)=>({id,name,barcode:'C-'+id,attributes:{unit,minimum,category:'Shelf'},cost:12345,supplier:'DO NOT EXPORT',price:100});
const products=[
 product('a','Olma','kg','1.2'),product('b','Non','dona','8'),
 product('c','Shakar','kg','2.1'),product('d','Sut','litr','1'),
 product('e','Suv','litr','0'),product('f','Choy','dona','4'),
 product('g','Un','kg','3'),product('h','Tuz','kg','4'),
 product('i','Qahva','dona','invalid'),product('j','Meva','kg','1.5'),
];
const stock=[
 {product_id:'a',quantity:'0.4'},{product_id:'b',quantity:0},
 {product_id:'c',quantity:2.1},{product_id:'d',quantity:2},
 {product_id:'e',quantity:'0'},{product_id:'g',quantity:null},
 {product_id:'h',quantity:-1},{product_id:'i',quantity:'1'},{product_id:'j',quantity:0.9},
];
test('replenishment computes exact per-unit gaps using the real threshold policy',()=>{
 assert.equal(typeof replenishment.replenishmentRows,'function');
 const rows=replenishment.replenishmentRows(products,stock,stockFloor);
 assert.deepEqual(rows.map(r=>[r.id,r.status,r.quantity,r.minimum,r.gap,r.unit]),[
  ['a','low',0.4,1.2,0.8,'kg'],['b','out',0,8,8,'dona'],
  ['c','at',2.1,2.1,0,'kg'],['e','out',0,0,0,'litr'],
  ['f','unknown',null,4,null,'dona'],['g','unknown',null,3,null,'kg'],
  ['h','unknown',null,4,null,'kg'],['i','low',1,5,4,'dona'],['j','low',0.9,1.5,0.6,'kg'],
 ]);
 assert.ok(rows.every(r=>!Object.hasOwn(r,'cost')&&!Object.hasOwn(r,'supplier')&&!Object.hasOwn(r,'price')));
});

test('missing, duplicate, invalid and overprecision stock cannot become a fake zero',()=>{
 const single=[product('id','Item','kg','2')];
 for(const values of [[],[null],[undefined],[''],[NaN],[Infinity],[-2],['0.0001'],[0.0001],[0,3],['1e3'],[' 0 '],[1000000000000]]){
   const rows=replenishment.replenishmentRows(single,values.map(quantity=>({product_id:'id',quantity})),stockFloor);
   assert.equal(rows[0].status,'unknown',JSON.stringify(values));
   assert.equal(rows[0].quantity,null);
   assert.equal(rows[0].gap,null);
 }
 assert.equal(replenishment.replenishmentRows(single,[{product_id:'id',quantity:'0.000'}],stockFloor)[0].status,'out');
});

test('filter searches loaded product names and barcodes with status, sorts urgency not mixed quantities',()=>{
 const rows=replenishment.replenishmentRows(products,stock,stockFloor);
 assert.deepEqual(replenishment.filterReplenishment(rows,'','out',searchKey).map(r=>r.id),['b','e']);
 assert.deepEqual(replenishment.filterReplenishment(rows,'c-a','all',searchKey).map(r=>r.id),['a']);
 assert.deepEqual(replenishment.filterReplenishment(rows,'OLMA','low',searchKey).map(r=>r.id),['a']);
 assert.deepEqual(replenishment.filterReplenishment(rows,'','unknown',searchKey).map(r=>r.id),['f','g','h']);
 assert.deepEqual(replenishment.filterReplenishment(rows,'','all',searchKey).map(r=>r.id),['b','e','a','i','j','c','f','g','h']);
 assert.equal(rows[0].id,'a','sorting does not mutate original');
});

test('copy payload includes only selected positive verified per-product gaps, not costs or totals',()=>{
 const rows=replenishment.replenishmentRows(products,stock,stockFloor);
 assert.deepEqual(replenishment.selectedReorderLines(rows,['a','b','e','g','z','a']),[
  {name:'Olma',barcode:'C-a',quantity:0.8,unit:'kg'},
  {name:'Non',barcode:'C-b',quantity:8,unit:'dona'},
 ]);
 const lines=replenishment.selectedReorderLines(rows,['a','b']);
 const copy=replenishment.reorderText(lines,'Checklist','Loaded snapshot',n=>String(n),u=>u);
 assert.equal(copy,'Checklist\nLoaded snapshot\n• Olma · C-a — 0.8 kg\n• Non · C-b — 8 dona');
 assert.ok(!copy.includes('12345')&&!copy.includes('DO NOT EXPORT'));
 assert.equal(replenishment.reorderText([{name:'Bad\nname',barcode:'x\t2',quantity:2,unit:'kg'}],'Checklist','Loaded snapshot',n=>String(n),u=>u),'Checklist\nLoaded snapshot\n• Bad name · x 2 — 2 kg');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {saleMatch} from '../src/filtering.ts';
const path=new URL('../src/receipt-search.ts',import.meta.url);
async function api(){assert.ok(await readFile(path,'utf8').catch(()=>null),'receipt search implementation missing');return import(path.href)}
const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const c='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const row=(id,business_id='business-A',store_id='store-A',created_at='2026-12-25T19:00:00.000Z')=>({id,business_id,store_id,created_at,total:70000,cash:70000,card:0,credit:false,partial_returns:[]});
function clientFixture(rows,{ignoreWhere=false}={}){
 const calls=[];
 return {calls,from(table){
   const request={table,ops:[],columns:'',limit:undefined};calls.push(request);
   const predicates=[];
   const builder={
    select(columns){request.columns=columns;return builder},
    eq(field,val){request.ops.push(['eq',field,val]);predicates.push(r=>r[field]===val);return builder},
    gte(field,val){request.ops.push(['gte',field,val]);predicates.push(r=>field==='created_at'?Date.parse(r[field])>=Date.parse(val):Number(r[field])>=Number(val));return builder},
    lt(field,val){request.ops.push(['lt',field,val]);predicates.push(r=>Date.parse(r[field])<Date.parse(val));return builder},
    lte(field,val){request.ops.push(['lte',field,val]);predicates.push(r=>Number(r[field])<=Number(val));return builder},
    limit(n){request.limit=n;return builder},
    abortSignal(signal){request.signal=signal;return builder},
    overrideTypes(){return Promise.resolve({data:(ignoreWhere?rows:rows.filter(r=>predicates.every(pred=>pred(r)))).slice(0,request.limit),error:null})}
   };
   return builder;
 }};
}

test('only a complete UUID is accepted; normalized uppercase and copy whitespace are safe',async()=>{
 const {normalizeReceiptId}=await api();
 assert.equal(normalizeReceiptId(' '+a.toUpperCase()+'\n'),a);
 assert.equal(normalizeReceiptId(a),a);
 for(const bad of ['',a.slice(0,20),'*','%','id='+a,'https://example.com/'+a,a+' OR 1=1','{'+a+'}','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',a+'\n'+b])
  assert.equal(normalizeReceiptId(bad),null,bad);
});

test('invalid receipt or absent scope never sends a request',async()=>{
 const {lookupExactReceipt}=await api(),client=clientFixture([]);
 for(const id of ['','abc','%'+a]){
  await assert.rejects(lookupExactReceipt(client,'business-A','store-A',id,{},'history'));
 }
 await assert.rejects(lookupExactReceipt(client,'','store-A',a,{},'history'));
 await assert.rejects(lookupExactReceipt(client,'business-A','',a,{},'export'));
 assert.equal(client.calls.length,0);
});

test('exact lookup is one query with current business, branch, UUID equality and one-row limit',async()=>{
 const {lookupExactReceipt}=await api(),client=clientFixture([row(a),row(b,'business-B','store-A'),row(c,'business-A','store-B')]);
 const result=await lookupExactReceipt(client,'business-A','store-A',a.toUpperCase(),{},'history');
 assert.equal(result.length,1);assert.equal(result[0].id,a);
 assert.equal(client.calls.length,1);
 assert.equal(client.calls[0].table,'sales_access');
 assert.deepEqual(client.calls[0].ops,[['eq','business_id','business-A'],['eq','store_id','store-A'],['eq','id',a]]);
 assert.equal(client.calls[0].limit,1);
 assert.match(client.calls[0].columns,/business_id,store_id,id,total,cost/);
});

test('missing, other business and other branch IDs produce identical empty results, never a broader lookup',async()=>{
 const {lookupExactReceipt}=await api(),client=clientFixture([row(a),row(b,'business-B','store-A'),row(c,'business-A','store-B')]);
 for(const id of [b,c,'dddddddd-dddd-4ddd-8ddd-dddddddddddd']) assert.deepEqual(await lookupExactReceipt(client,'business-A','store-A',id,{},'history'),[]);
 assert.equal(client.calls.length,3);
 assert.ok(client.calls.every(call=>call.ops.length===3&&call.limit===1&&call.ops[2][1]==='id'));
 const faulty=clientFixture([row(a,'business-B','store-A')],{ignoreWhere:true});
 assert.deepEqual(await lookupExactReceipt(faulty,'business-A','store-A',a,{},'history'),[],'defense-in-depth response scope');
});

test('Tashkent calendar date bounds and amount filters combine with exact UUID for history and export',async()=>{
 const {lookupExactReceipt}=await api();
 const client=clientFixture([row(a),row(b,'business-A','store-A','2026-12-26T19:00:00.000Z')]);
 const filters={from:'2026-12-26',to:'2026-12-26',min:'70000',max:'70000',method:'cash',status:'sold'};
 const list=await lookupExactReceipt(client,'business-A','store-A',a,filters,'history');
 assert.equal(list.filter(s=>saleMatch(s,filters)).length,1);
 assert.equal(list.filter(s=>saleMatch(s,{...filters,method:'card'})).length,0);
 assert.equal(list.filter(s=>saleMatch(s,{...filters,status:'returned'})).length,0);
 assert.deepEqual(await lookupExactReceipt(client,'business-A','store-A',b,filters,'export'),[],'next local midnight excluded');
 const exportRows=await lookupExactReceipt(client,'business-A','store-A',a,filters,'export');
 assert.deepEqual(exportRows.map(r=>r.id),[a]);
 for(const call of client.calls)assert.deepEqual(call.ops.slice(3),[['gte','created_at','2026-12-26T00:00:00+05:00'],['lt','created_at','2026-12-26T19:00:00.000Z'],['gte','total','70000'],['lte','total','70000']]);
 assert.doesNotMatch(client.calls.at(-1).columns,/\bitems\b|\bcost\b|operator_id/);
 assert.equal(client.calls.at(-1).limit,1);
});

test('aborted searches and malformed calendar dates fail before request',async()=>{
 const {lookupExactReceipt}=await api(),client=clientFixture([row(a)]),controller=new AbortController();
 controller.abort();
 await assert.rejects(lookupExactReceipt(client,'business-A','store-A',a,{},'history',controller.signal));
 await assert.rejects(lookupExactReceipt(client,'business-A','store-A',a,{to:'2026-02-30'},'history'));
 assert.equal(client.calls.length,0);
});

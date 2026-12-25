import test from 'node:test';import assert from 'node:assert/strict';import {cashDenominations,countCash} from '../src/cash-count.ts';
test('common UZS notes and coins produce exact integer total and note count',()=>{
 assert.ok(cashDenominations.includes(200000));assert.ok(cashDenominations.includes(50));
 assert.deepEqual(countCash({200000:'2',50000:'3',1000:'4',50:'2'}),{valid:true,entered:true,amount:554100,items:11});
});
test('blank is not an intentional zero; explicit zero is valid',()=>{
 assert.deepEqual(countCash({1000:''}),{valid:true,entered:false,amount:0,items:0});
 assert.equal(countCash({1000:'0'}).entered,true);assert.equal(countCash({1000:'0'}).amount,0);
});
test('reject decimal, negative, exponent, unknown denomination and unsafe/bounded counts',()=>{
 for(const v of ['-1','1.2','2e3','1 000','1000001','NaN','Infinity']) assert.equal(countCash({1000:v}).valid,false,v);
 assert.equal(countCash({123:'3'}).valid,false);
 assert.equal(countCash({200000:'1000000'}).amount,200000000000);
});

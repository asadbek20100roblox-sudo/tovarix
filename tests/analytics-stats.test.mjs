import test from 'node:test';
import assert from 'node:assert/strict';
import {paymentMix, revenueChange, reportRangeText} from '../src/analytics-stats.ts';

test('donut uses confirmed revenue, retains credit and exposes exact part for each label', () => {
  const result=paymentMix({revenue:10000,cash:2500,card:6000});
  assert.deepEqual(result.map(({kind,amount,share})=>[kind,amount,share]),[['cash',2500,.25],['card',6000,.6],['balance',1500,.15]]);
});
test('unavailable or negative inputs never draw a misleading payment mix', () => {
  for (const row of [{revenue:0,cash:0,card:0},{revenue:2,cash:3,card:0},{revenue:2,cash:-1,card:0},{revenue:2,cash:NaN,card:0},{revenue:2,cash:null,card:0}]) assert.deepEqual(paymentMix(row),[]);
  assert.deepEqual(paymentMix({revenue:500,cash:0,card:500}),[{kind:'card',amount:500,share:1}]);
});
test('comparison is undefined from zero revenue and retains full decline',()=>{
  assert.equal(revenueChange(141,100),.41);
  assert.equal(revenueChange(0,20),-1);
  for (const previous of [0,null,-1]) assert.equal(revenueChange(10,previous),null);
});
test('selected days use inclusive Tashkent end date, including year boundary and one-day ranges',()=>{
  const locale='en';assert.equal(reportRangeText({from:'2026-12-31',until:'2027-01-01'},locale),'Dec 31, 2026');
  const date=reportRangeText({from:'2026-12-30',until:'2027-01-02'},locale);
  assert.match(date,/Dec 30, 2026/);assert.match(date,/Jan 1, 2027/);assert.doesNotMatch(date,/Jan 2/);
});
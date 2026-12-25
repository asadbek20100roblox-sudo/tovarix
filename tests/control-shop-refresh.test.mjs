import test from 'node:test';
import assert from 'node:assert/strict';
import {shopIdentity, retainShopDetails, isCurrentShopScope} from '../src/control-shop-refresh.ts';

const shop={id:'shop-1',business_id:'business-1',status:'pending',delivery:'failed'};
const selected=shopIdentity(shop);
test('a wallet refresh retains exact selected identity from a fresh visible page',()=>{
  assert.deepEqual(retainShopDetails(selected,[{...shop,status:'active',delivery:'existing'}]),selected);
});
test('a refreshed page cannot reopen missing, moved, replaced or filtered-out businesses',()=>{
  assert.equal(retainShopDetails(undefined,[shop]),undefined);
  assert.equal(retainShopDetails(selected,[]),undefined);
  assert.equal(retainShopDetails(selected,[{...shop,id:'shop-2'}]),undefined);
  assert.equal(retainShopDetails(selected,[{...shop,business_id:'business-2'}]),undefined);
  assert.equal(retainShopDetails(selected,[{...shop,business_id:undefined}]),undefined);
  const sentinel=Array.from({length:25},(_,index)=>({id:'other-'+index,business_id:'business-2'}));
  assert.equal(retainShopDetails(selected,[...sentinel,shop]),undefined);
  assert.equal(retainShopDetails(selected,[{...shop,status:'active'}],s=>s.status==='pending'),undefined);
});
test('a stale asynchronous wallet callback cannot refresh a different query or client',()=>{
  const oldClient={}, newClient={};
  assert.equal(isCurrentShopScope({client:oldClient,epoch:2},{client:oldClient,epoch:2}),true);
  assert.equal(isCurrentShopScope({client:oldClient,epoch:2},{client:oldClient,epoch:3}),false);
  assert.equal(isCurrentShopScope({client:oldClient,epoch:2},{client:newClient,epoch:2}),false);
});

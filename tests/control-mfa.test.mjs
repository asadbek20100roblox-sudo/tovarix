import assert from 'node:assert/strict';
import test from 'node:test';
import { setupControlFactor, selectControlFactor } from '../src/control-mfa.ts';

const pending = { id:'pending', factor_type:'totp', friendly_name:'TOVARIX CONTROL', status:'unverified', created_at:'2026-12-10' };
const alternative = { ...pending, id:'newer', friendly_name:'TOVARIX CONTROL 21e009cc', created_at:'2026-12-11' };
const verified = { ...pending, id:'verified', status:'verified', friendly_name:'Owner authenticator' };
const listing = all => ({ data:{all,totp:[]},error:null });

test('CONTROL prefers a verified TOTP and can continue the newest own pending enrollment', () => {
  assert.deepEqual(selectControlFactor([pending,alternative,verified]),{id:'verified',status:'verified'});
  assert.deepEqual(selectControlFactor([pending,alternative]),{id:'newer',status:'unverified'});
  assert.equal(selectControlFactor([{...pending,friendly_name:'Other application'}]),null);
  assert.equal(selectControlFactor([{...pending,factor_type:'phone'}]),null);
});

test('setup continues the existing factor and explicit replacement enrolls under a fresh name', async () => {
  let attempts=0;
  const api={
    listFactors:async()=>listing([pending]),
    enroll:async input=>{
      attempts++;
      assert.equal(input.factorType,'totp');
      assert.match(input.friendlyName,/^TOVARIX CONTROL [a-f0-9]{8}$/);
      return {error:null,data:{id:'replacement',type:'totp',totp:{qr_code:'synthetic-qr'}}};
    },
  };
  assert.deepEqual((await setupControlFactor(api)).factor,{id:'pending',status:'unverified'});
  assert.equal(attempts,0);
  assert.deepEqual((await setupControlFactor(api,true)).factor,{id:'replacement',status:'unverified',qrCode:'synthetic-qr'});
  assert.equal(attempts,1);
  api.listFactors=async()=>listing([pending,verified]);
  assert.deepEqual((await setupControlFactor(api,true)).factor,{id:'verified',status:'verified'});
  assert.equal(attempts,1);
});

test('a concurrent name conflict or verification is resolved by listing the current factors again', async () => {
  for (const [code,discovered] of [['mfa_factor_name_conflict',pending],['insufficient_aal',verified]]) {
    let reads=0;
    const api={
      listFactors:async()=>listing(reads++ ? [discovered] : []),
      enroll:async()=>({data:null,error:{code}}),
    };
    const result=await setupControlFactor(api);
    assert.equal(result.error,null);
    assert.equal(result.factor.id,discovered.id);
    assert.equal(reads,2);
  }
});

test('provider enrollment limits preserve the pending challenge and surface the error without deletion', async () => {
  const error={code:'too_many_enrolled_mfa_factors'};
  const api={listFactors:async()=>listing([pending]),enroll:async()=>({data:null,error})};
  assert.deepEqual(await setupControlFactor(api,true),{factor:{id:'pending',status:'unverified'},error});
});

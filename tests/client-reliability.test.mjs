import test from 'node:test';
import assert from 'node:assert/strict';
import { operationIntent,resolveIntent,operationDraft } from '../src/operation-intent.ts';
import { authError } from '../src/auth-error.ts';

test('durable financial intent survives ambiguous failures and never reuses a key with changed amounts',()=>{
 const records=new Map();
 globalThis.localStorage={getItem:key=>records.get(key)??null,setItem:(key,value)=>records.set(key,value),removeItem:key=>records.delete(key)};
 const key='user.business.purchase';const payload={amount:100};
 const id=operationIntent(key,payload);
 resolveIntent(key,{message:'Network timeout'});
 resolveIntent(key,{code:'08006',message:'Connection lost'});
 resolveIntent(key,{code:'40003',message:'Statement completion unknown'});
 assert.equal(operationIntent(key,payload),id);
 assert.deepEqual(operationDraft(key),payload);
 assert.throws(()=>operationIntent(key,{amount:200}),/mismatch/);
 assert.notEqual(operationIntent('other-user.business.purchase',payload),id);
 resolveIntent(key,{code:'P0001',message:'Validation rejected and transaction rolled back'});
 assert.equal(operationDraft(key),null);
 const newId=operationIntent(key,{amount:200});assert.notEqual(newId,id);
 resolveIntent(key,null);assert.equal(operationDraft(key),null);
 delete globalThis.localStorage;
});

test('auth errors are localized without exposing backend messages or account existence',()=>{
 for(const lang of ['uz','ru','en']){
  assert.ok(authError({code:'invalid_credentials'},lang));
  assert.ok(authError({status:429},lang));
  assert.notEqual(authError({code:'email_not_confirmed'},lang),authError({},lang));
 }
 assert.match(authError({code:'email_not_confirmed'},'uz'),/tasdiqlang/);
 assert.match(authError({code:'otp_expired'},'uz'),/eskirgan/);
 assert.equal(authError({code:'user_already_exists'},'uz'),authError({},'uz'));
});

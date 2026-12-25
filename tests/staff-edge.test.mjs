// Real handler and supabase-js with synthetic HTTP transports; no remote calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createClient} from '@supabase/supabase-js';
import {stripTypeScriptTypes} from 'node:module';
import {readBoundedBody} from '../supabase/functions/payment-webhook/body.ts';
test('owner token authorizes the request; password goes only to Auth admin; no mutation on denied requests',async()=>{
 const source=(await readFile('supabase/functions/staff-account/index.ts','utf8')).replace(/^import .+;$/gm,'');
 const compiled=stripTypeScriptTypes(source,{mode:'transform'});
 const writes=[];let handler,allow=true;
 const base='http://127.0.0.1:54321',owner='00000000-0000-4000-8000-000000000123',shop='00000000-0000-4000-8000-000000000456',key='fake-anon',admin='fake-service',token='synthetic-owner';
 const requests=[];
 const stubFetch=async(input,init)=>{
  assert.equal(new URL(input).origin,base);
  const h=new Headers(init.headers),route=new URL(input).pathname;requests.push(route);
  const json=(body,status=200)=>Response.json(body,{status});
  if(route==='/auth/v1/user'){assert.equal(h.get('Authorization'),'Bearer '+token);return json({id:owner,app_metadata:{},user_metadata:{}});}
  if(route==='/rest/v1/rpc/prepare_staff_login'){
   const prep=JSON.parse(init.body);writes.push(prep);
   assert.equal(h.get('Authorization'),'Bearer '+token);assert.equal(h.get('apikey'),key);
   assert.equal(prep.p_login,'aziza.cashier');assert.equal(prep.p_name,'Aziza');assert.equal(prep.p_business,shop);assert.match(prep.p_digest,/^[a-f0-9]{64}$/);
   assert.equal('password' in prep,false);assert.ok(!JSON.stringify(prep).includes('Synthetic-Password'));
   return allow?json('10000000-0000-4000-8000-000000000000'):json({code:'42501',message:'permission denied'},403);
  }
  if(route==='/auth/v1/admin/users'){
   const data=JSON.parse(init.body);writes.push(data);assert.equal(h.get('Authorization'),'Bearer '+admin);assert.equal(data.email,'aziza.cashier@staff.tovarix.invalid');
   assert.equal(data.email_confirm,true);assert.equal(data.password,'Synthetic-Password-Only');assert.equal(data.app_metadata.tovarix_staff_request,'10000000-0000-4000-8000-000000000000');assert.match(data.user_metadata.tovarix_control_invite_proof,/^[a-f0-9]{64}$/);
   return json({id:crypto.randomUUID(),email:data.email,app_metadata:data.app_metadata,user_metadata:{full_name:'Aziza'}});
  }
  throw Error('Unexpected synthetic route: '+route);
 };
 const env={SUPABASE_URL:base,SUPABASE_ANON_KEY:key,SUPABASE_SERVICE_ROLE_KEY:admin,TOVARIX_STAFF_ORIGINS:'http://127.0.0.1:4173'};
 const deno={serve:fn=>{handler=fn;},env:{get:k=>env[k]}};
 Function('Deno','createClient','readBoundedBody','fetch',compiled)(deno,createClient,readBoundedBody,stubFetch);
 const input={business:shop,name:'Aziza',login:'AZIZA.CASHIER',password:'Synthetic-Password-Only',role:'cashier',permissions:['sell']};
 const submit=(headers={},data=input)=>handler(new Request(base+'/',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json',...headers},body:JSON.stringify(data)}));
 const ok=await submit();assert.equal(ok.status,201);assert.deepEqual(await ok.json(),{code:'created'});assert.equal(writes.length,2);
 allow=false;const denied=await submit();assert.equal(denied.status,403);assert.equal(requests.filter(s=>s==='/auth/v1/admin/users').length,1);
 assert.equal((await submit({authorization:''})).status,401);assert.equal((await submit({origin:'https://not-the-store.example'})).status,403);
 assert.equal((await submit({}, {...input,password:'short'})).status,400);
 assert.equal((await submit({}, {...input,name:'x'.repeat(5000)})).status,413);
});

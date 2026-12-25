import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {stripTypeScriptTypes} from 'node:module';import {createClient} from '@supabase/supabase-js';import {validateProductGlb,readModelBody,MODEL_BUCKET,MAX_MODEL_BYTES} from '../supabase/functions/_shared/product-model.ts';
test('Edge authenticates read/write, checks GLB before private Storage and finishes reserved upload',async()=>{
 const src=(await readFile('supabase/functions/product-model/index.ts','utf8')).replace(/^import .+;$/gm,'');
 const compiled=stripTypeScriptTypes(src,{mode:'transform'}),base='http://127.0.0.1:54321',owner=crypto.randomUUID(),shop=crypto.randomUUID(),item=crypto.randomUUID(),session=crypto.randomUUID(),lease=crypto.randomUUID();
 const bytes=await readFile('tests/fixtures/demo-phone.glb');let handler,mode='owner',present=false;const events=[];
 const stubFetch=async(input,init)=>{const url=new URL(input),path=url.pathname,h=new Headers(init.headers);assert.equal(url.origin,base);events.push([path,init.method]);const json=(v,status=200)=>Response.json(v,{status});
  if(path==='/auth/v1/user'){assert.equal(h.get('authorization'),'Bearer synthetic-user');return json({id:owner,app_metadata:{},user_metadata:{}});}
  if(path.endsWith('/rpc/product_model_access'))return json({view:mode!=='denied',manage:mode==='owner',present,session:mode==='owner'?session:null});
  if(path.endsWith('/rpc/product_model_reserve')){assert.equal(h.get('authorization'),'Bearer fake-service');assert.equal(JSON.parse(init.body).p_actor,owner);return json(lease);}
  if(path.endsWith('/rpc/product_model_finish')){assert.equal(h.get('authorization'),'Bearer fake-service');const v=JSON.parse(init.body);assert.equal(v.p_lease,lease);assert.equal(v.p_success,true);present=v.p_operation==='upload';return json(true);}
  if(path.startsWith('/storage/v1/object/')){assert.equal(h.get('authorization'),'Bearer fake-service');if(init.method==='GET')return new Response(bytes,{headers:{'content-type':'model/gltf-binary'}});return json({Key:MODEL_BUCKET+'/'+shop+'/'+item+'.glb'});}
  throw Error('Unexpected '+path);
 };
 const env={SUPABASE_URL:base,SUPABASE_ANON_KEY:'fake-anon',SUPABASE_SERVICE_ROLE_KEY:'fake-service',TOVARIX_MODEL_ORIGINS:'http://127.0.0.1:4173'};
 const Deno={serve:fn=>{handler=fn},env:{get:k=>env[k]}};
 Function('Deno','createClient','validateProductGlb','readModelBody','MODEL_BUCKET','MAX_MODEL_BYTES','fetch',compiled)(Deno,createClient,validateProductGlb,readModelBody,MODEL_BUCKET,MAX_MODEL_BYTES,stubFetch);
 const req=(method,body,token='synthetic-user')=>handler(new Request(`${base}/?business=${shop}&product=${item}`,{method,headers:{authorization:'Bearer '+token,'content-type':'model/gltf-binary'},...(body?{body}: {})}));
 assert.equal((await req('PUT',bytes,'')).status,401);assert.equal((await req('PUT',new Uint8Array([1,2]))).status,400);assert.equal(events.filter(e=>e[0].endsWith('product_model_reserve')).length,0);
 mode='denied';assert.equal((await req('PUT',bytes)).status,403);assert.equal((await req('GET')).status,403);
 mode='owner';const result=await req('PUT',bytes);assert.equal(result.status,201);assert.ok(present);
 mode='staff';assert.equal((await req('PUT',bytes)).status,403);const view=await req('GET');assert.equal(view.status,200);assert.equal((await view.arrayBuffer()).byteLength,bytes.length);assert.equal((await req('DELETE')).status,403);
});

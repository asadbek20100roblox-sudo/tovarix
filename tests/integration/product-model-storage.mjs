// Actual disposable Auth, PostgREST, PostgreSQL, Storage and the production Edge handler.
// No hosted URLs, accounts, credentials or data are accepted by this program.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,randomBytes} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import pg from 'pg';

test('live local Storage: owner upload/replace/delete, staff view, tenant and plan isolation', {timeout:120_000}, async()=>{
 const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_ANON_KEY, service=process.env.SUPABASE_SERVICE_ROLE_KEY;
 assert.equal(url,'http://127.0.0.1:54321');
 assert.ok(key&&service&&key!==service);
 const local=new URL(process.env.TOVARIX_MODEL_TEST_DB);
 assert.equal(local.hostname,'127.0.0.1');assert.equal(local.port,'54322');assert.equal(local.pathname,'/postgres');
 const db=new pg.Client({connectionString:local.href});await db.connect();
 try{
 // Open ONLY the isolated test signup gate before creating synthetic users.
 await db.query('update commerce_private.platform_settings set public_signup_enabled=true');
 console.log('Local signup gate ready');
 const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
 const admin=createClient(url,service,opts),anon=createClient(url,key,opts);
 const user=async()=>{
   const email=randomUUID()+'@example.test',password='T!'+randomBytes(20).toString('hex');
   const created=await admin.auth.admin.createUser({email,password,email_confirm:true});assert.ifError(created.error);
   const client=createClient(url,key,opts);const signed=await client.auth.signInWithPassword({email,password});assert.ifError(signed.error);
   return {client,id:signed.data.user.id,token:signed.data.session.access_token};
 };
 const owner=await user(),staff=await user(),outsider=await user();
 console.log('Synthetic Auth users signed in');
 const onboard=async(actor,name)=>{const r=await actor.client.rpc('onboard_business',{p_request:randomUUID(),p_name:name,p_store:'Main',p_type:'grocery',p_address:'',p_unit:'piece',p_register:'Cash'});assert.ifError(r.error);return r.data};
 const shop=await onboard(owner,'Synthetic model shop'),product=randomUUID(),otherShop=await onboard(outsider,'Synthetic other shop'),otherProduct=randomUUID();
 console.log('Synthetic shops onboarded');
 const bucket='tovarix-product-models',path=shop+'/'+product+'.glb';
 const bytes=await readFile('tests/fixtures/demo-phone.glb');
 const req=(method,actor,body,store=shop,item=product)=>fetch('http://127.0.0.1:8000/?business='+store+'&product='+item,{method,headers:{...(actor?{authorization:'Bearer '+actor.token}:{}),'content-type':'model/gltf-binary'},...(body?{body}: {})});
 const status=async(response,expected)=>{const r=await response;assert.equal(r.status,expected, r.ok?'':await r.text());return r};
  assert.ifError((await owner.client.from('products').insert({id:product,business_id:shop,name:'Phone',barcode:'test-1',price:100})).error);
  assert.ifError((await outsider.client.from('products').insert({id:otherProduct,business_id:otherShop,name:'Other phone',barcode:'test-2',price:100})).error);
  await db.query("update public.subscriptions set plan='PRO',paid_until=now()+interval '7 days',trial_until=now()-interval '1 day' where business_id in ($1,$2)",[shop,otherShop]);
  await db.query("insert into public.members(business_id,user_id,role,permissions) values($1,$2,'cashier',array['sell'])",[shop,staff.id]);
  console.log('Products and staff membership created');
  const meta=await admin.storage.getBucket(bucket);assert.ifError(meta.error);assert.equal(meta.data.public,false);assert.equal(meta.data.file_size_limit,5242880);assert.deepEqual(meta.data.allowed_mime_types,['model/gltf-binary']);
  await status(req('GET',null),401);await status(req('PUT',staff,bytes),403);await status(req('PUT',outsider,bytes),403);
  await status(req('PUT',owner,new Uint8Array([1,2])),400);await status(req('GET',owner),404);
  await status(req('PUT',owner,bytes),201);
  console.log('Private Storage upload succeeded');
  for(const actor of [owner,staff]){
    const result=await status(req('GET',actor),200);assert.match(result.headers.get('cache-control'),/no-store/);assert.deepEqual(Buffer.from(await result.arrayBuffer()),bytes);
    assert.ok((await actor.client.storage.from(bucket).download(path)).error,'direct private Storage read must fail');
    assert.ok((await actor.client.storage.from(bucket).upload(path,bytes,{upsert:true,contentType:'model/gltf-binary'})).error,'direct write must fail');
  }
  await status(req('GET',outsider),403);await status(req('GET',owner,null,otherShop,otherProduct),403);
  assert.ok((await anon.storage.from(bucket).download(path)).error);
  await status(req('PUT',owner,bytes),201);await status(req('DELETE',staff),403);
  await db.query("update public.subscriptions set plan='FREE',paid_until=now()-interval '1 day',trial_until=now()-interval '1 day' where business_id=$1",[shop]);
  await status(req('GET',owner),403);await status(req('GET',staff),403);await status(req('PUT',owner,bytes),403);
  await status(req('DELETE',owner),200);
  assert.ok((await admin.storage.from(bucket).download(path)).error,'object must be physically removed through Storage');
 }finally{await db.end();}
});

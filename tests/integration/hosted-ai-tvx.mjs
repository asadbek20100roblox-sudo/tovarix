import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

const root='https://zocckgjhgzaxzqoggjfe.supabase.co';
const key=process.env.TOVARIX_TVX_PUBLISHABLE_KEY;
if (!key || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) throw new Error('Tvx publishable key required');
const path=process.env.TOVARIX_TVX_AI_FIXTURE;
const fixture=JSON.parse(await readFile(path,'utf8'));
const users=['owner','other'].map(role=>{
  const user=fixture.find(row=>row.role===role);
  assert.match(user?.email??'',new RegExp('^tvx082-'+role+'-[0-9a-f]{8}@example\\.test$'));
  assert.ok(typeof user.password === 'string' && user.password.length >= 25, 'synthetic password required');
  return user;
});

function result(response, label) {
  if(response.error) throw new Error(label+' failed ('+(response.error.code??response.error.status??'unknown')+')');
  return response.data;
}
const sessions=[];
try {
  for (const user of users) {
    const client=createClient(root,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {session, user: identity}=result(await client.auth.signInWithPassword({email:user.email,password:user.password}), 'sign in');
    assert.ok(identity.id === user.id && identity.email_confirmed_at, 'confirmed synthetic identity required');
    sessions.push({user,client,token:session.access_token});
  }
  const [owner,other]=sessions;
  const invoke=async(token,body)=>fetch(root+'/functions/v1/tovarix-ai',{
    method:'POST', headers:{apikey:key,'Content-Type':'application/json',Origin:'https://tovarix-cloud.vercel.app',
      ...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(45000),
  });
  if (process.argv[2]==='prepare') {
    assert.ok(users.every(user => !user.business), 'fixture is already prepared');
    for(const {user,client} of sessions) {
      const tag=randomUUID().slice(0,8);
      user.business=result(await client.rpc('onboard_business',{p_request:randomUUID(),p_name:'TVX RC2 AI '+tag,
        p_store:'Main',p_type:'grocery',p_address:'',p_unit:'piece',p_register:'Cash'}),'create synthetic tenant');
      user.product='TVX-'+user.role.toUpperCase()+'-'+tag;
      const product=result(await client.from('products').insert({business_id:user.business,name:user.product,barcode:tag,price:3100,cost:1850})
        .select('id').single(),'insert synthetic product');
      const store=result(await client.from('stores').select('id').eq('business_id',user.business).single(),'read synthetic branch');
      result(await client.rpc('adjust_stock',{p_business:user.business,p_store:store.id,p_product:product.id,p_delta:user.role==='owner'?17:983,
        p_reason:'Synthetic AI isolation fixture'}),'seed synthetic stock');
    }
    owner.user.chat=result(await owner.client.rpc('ai_conversations',{p_business:owner.user.business,p_action:'create',p_title:'RC2 hosted fixture'}),'create synthetic conversation').id;
    await writeFile(path,JSON.stringify(users),{mode:0o600});
    console.log(JSON.stringify({business:owner.user.business,owner:owner.user.id}));
  } else if (process.argv[2] === 'verify' || process.argv[2] === 'disabled') {
    const question='List the exact product names and on-hand counts in the provided inventory, with no guesses.';
    const body={business:owner.user.business,question,conversation:owner.user.chat,language:'en'};
    assert.equal((await invoke(null,body)).status,401);
    assert.equal((await invoke(owner.token,{...body,question:''})).status,400);
    assert.equal((await invoke(other.token,body)).status,403);
    const foreign=await other.client.from('ai_history').select('id').eq('business_id',owner.user.business);
    assert.deepEqual(result(foreign,'check foreign history'),[]);
    const response=await invoke(owner.token,body);
    const payload=await response.json();
    if (process.argv[2] === 'disabled') {
      assert.equal(response.status, 503);
      assert.equal(payload.error === 'AI unavailable', true, 'configured AI should be unavailable outside the pilot');
      console.log(JSON.stringify({ http: 503, disabled: true, unauthorized: 401, invalidInput: 400, foreignTenant: 403 }));
    } else if(response.status!==200) {
      const categories=['AI provider not configured','AI unavailable','Context unavailable','Reporting period unavailable','Quota exceeded'];
      console.log(JSON.stringify({http:response.status,error:categories.includes(payload.error)?payload.error:'unexpected response'}));
      process.exitCode=1;
    } else {
      assert.match(payload.model,/^gemini-[a-z0-9.-]+$/);
      assert.ok(typeof payload.answer==='string' && payload.answer.includes(owner.user.product),'answer contains own fixture');
      assert.ok(/\b17\b/.test(payload.answer),'answer contains own stock count');
      assert.ok(!payload.answer.includes(other.user.product)&&!/\b983\b/.test(payload.answer),'answer excludes foreign fixture');
      const stored=result(await owner.client.from('ai_history').select('id,conversation_id,answer,input_tokens,output_tokens')
        .eq('business_id',owner.user.business).eq('id',payload.id).single(),'read persisted history');
      assert.ok(stored.conversation_id===owner.user.chat&&stored.answer===payload.answer,'answer persisted in the same conversation');
      assert.ok(stored.input_tokens>0&&stored.output_tokens>0,'recorded provider tokens');
      const after=await invoke(owner.token,body);
      assert.equal(after.status,503,'the single-request pilot is exhausted');
      console.log(JSON.stringify({http:200,model:payload.model,ownData:true,foreignExcluded:true,history:true,pilotExhausted:true}));
    }
  } else throw new Error('Use prepare, disabled or verify');
} finally {
  await Promise.allSettled(sessions.map(({client})=>client.auth.signOut({scope:'local'})));
}

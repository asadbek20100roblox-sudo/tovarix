// deno run --allow-env tests/integration/ai-edge104.mjs
// Run in a fresh process without network access. Stub both upstream transports.
import assert from 'node:assert/strict';
for(const [k,v] of Object.entries({SMART_AI_104:'1',SUPABASE_URL:'https://synthetic.invalid',SUPABASE_ANON_KEY:'anon',
 SUPABASE_SERVICE_ROLE_KEY:'synthetic',GEMINI_API_KEY:'test',GEMINI_MODEL:'gemini-3.1-flash-lite'}))Deno.env.set(k,v);
let handler,states=[],mode='product',payload;
Deno.serve=fn=>{handler=fn};
const id=crypto.randomUUID(),session=crypto.randomUUID(),business=crypto.randomUUID();
const token=[{alg:'HS256',typ:'JWT'},{exp:Math.floor(Date.now()/1000)+600,session_id:session,sub:id},'stub']
 .map(v=>btoa(JSON.stringify(v)).replaceAll('=','').replaceAll('/','_').replaceAll('+','-')).join('.');
const image={mimeType:'image/jpeg',data:'AAAA'};
globalThis.fetch=async(url,init)=>{
 const path=new URL(url).pathname;
 if(path.endsWith('/user'))return Response.json({id});
 if(path.endsWith('/financial_access'))return Response.json({profit:true});
 if(path.endsWith('/smart_ai_operation')){
  const body=JSON.parse(init.body);
  states.push(body);
  return Response.json({id,product_snapshot:[{name:'confidential'}]});
 }
 if(path.endsWith(':countTokens'))return Response.json({totalTokens:14});
 if(path.endsWith('/reserve_ai_budget'))return Response.json(true);
 if(path.endsWith(':generateContent')){
  payload=JSON.parse(init.body);
  if(mode==='failure')return new Response(null,{status:500});
  const result=mode==='product'?{name:'Milk',unit:'litr'}:mode==='invoice'?{rows:[{name:'Milk',quantity:2,cost:10000}]}:{};
  return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(result)}]}}]});
 }
 throw Error('unexpected request');
};
await import('../../supabase/functions/tovarix-ai/index.ts');
for(mode of ['product','invoice','invalid','failure']){
 states=[];
 const feature=mode==='product'?mode:'invoice',requestId=crypto.randomUUID();
 const result=await handler(new Request('http://localhost/',{method:'POST',headers:{Authorization:'Bearer '+token},
  body:JSON.stringify({feature,business,requestId,image,question:'scan'})}));
 assert.equal(result.status,mode==='failure'?502:mode==='invalid'?422:200,JSON.stringify(await result.clone().json()));
 assert.deepEqual(states.map(s=>s.p_state),['pending',mode==='failure'?'provider':mode==='invalid'?'invalid':'success']);
 assert.ok(states.every(s=>s.p_business===business&&s.p_user===id&&s.p_request===requestId&&s.p_data.session===session));
 assert.ok(!JSON.stringify(states).includes('Milk'));
 assert.equal(payload.generationConfig.responseMimeType,'application/json');
 assert.ok(!JSON.stringify(payload).includes('confidential'));
 assert.deepEqual(payload.contents[0].parts[1].inlineData,image);
 if(result.ok)assert.ok((await result.json()).extracted);
}
console.log('PASS · Edge OCR review and release, synthetic transports');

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
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(result)}]}}]});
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

// A 200 from the function only confirms that headers were sent.
Deno.env.set('SMART_AI_104','0');
const lease=crypto.randomUUID();
const upstream=globalThis.fetch;
globalThis.fetch=async(url,init)=>{
 const path=new URL(url).pathname;
 if(path.endsWith('/ai_reserve'))return Response.json({lease});
 if(path.endsWith('/ai_analytics_context'))return Response.json({});
 if(path.endsWith('/ai_history'))return Response.json([]);
 if(path.endsWith('/ai_settle')){
  const body=JSON.parse(init.body);
  states.push(body);
  if(mode==='history_error'&&body.p_data)return Response.json({code:'23514'},{status:400});
  return Response.json({id});
 }
 if(path.endsWith(':streamGenerateContent')){
  payload=JSON.parse(init.body);
  if(mode==='timeout')throw new DOMException('timeout','TimeoutError');
  const frame=(text,finishReason)=>'data: '+JSON.stringify({candidates:[{finishReason,content:{parts:[{text}]}}]})+'\n\n';
  const end=mode==='provider_throttled'?'data: {"error":{"code":429}}\n\n':
   mode==='incomplete'?'':frame('!',mode==='output_limit'?'MAX_TOKENS':'STOP');
  return new Response(frame('Javob Ответ '.repeat(2200))+end);
 }
 return upstream(url,init);
};
for(mode of ['timeout','provider_throttled','incomplete','output_limit','history_error','success']){
 for(const question of ['Salom','Привет','Savdoni tahlil qiling. '.repeat(350),'Анализ продаж. '.repeat(500)]){
  states=[];
  const requestId=crypto.randomUUID();
  const response=await handler(new Request('http://localhost/',{method:'POST',headers:{Authorization:'Bearer '+token},
   body:JSON.stringify({business,requestId,question,stream:true})}));
  assert.equal(response.status,200);
  const events=(await response.text()).trim().split('\n\n').map(line=>JSON.parse(line.slice(6)));
  assert.equal(JSON.parse(payload.contents[0].parts[0].text).question,question);
  assert.ok(states.length&&states.every(s=>s.p_request===requestId&&s.p_user===id&&s.p_business===business&&s.p_lease===lease));
  if(mode==='success'){
   assert.equal(states.length,1);
   assert.equal(events.at(-1).done.answer,states[0].p_data.answer);
   assert.ok(events.at(-1).done.answer.length>24000);
  }else{
   assert.equal(events.at(-1).error,mode);
   assert.equal(states.at(-1).p_data,null);
   assert.ok(!events.some(e=>e.done));
  }
 }
}
console.log('PASS · 24 legacy Edge SSE cases using synthetic transports');

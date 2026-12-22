import {chromium} from 'playwright';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import test from 'node:test';

test('AI tools route only entitled requests, preserve plan locks and query the current store',async t=>{
 const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client';
 import {AIChat} from './src/AIChat';
 const plan=location.search.slice(1);
 const pro=['PRO','PREMIUM'].includes(plan);
 const features=['assistant',...(['FREE','START'].includes(plan)?[]:['forecast','advisor']),...(pro?['product','invoice']:[])];
 window.calls=[];
 const client={auth:{getSession:async()=>({data:{session:{user:{id:'test'},access_token:'fixture'}}})},
 rpc:async(name,args)=>{
  if(args.p_business!=='scope')throw Error('wrong tenant');
  if(name==='smart_ai_access')return {data:{enabled:true,features,plan,remaining:1,limit:1}};
  if(name==='ai_analytics_context')return {data:{current_7_days:{revenue:712},previous_7_days:{revenue:302}}};
  if(name==='ai_conversations')return {data:args.p_action==='list'?[]:{id:'chat'}};
  return {data:null};
 },functions:{invoke:async(name,{body})=>{
  window.calls.push([name,body.business,body.feature]);
  return {data:new Response('data: '+JSON.stringify({done:{id:'answer',answer:'Received',chart:[]}}))};
 }}};
 createRoot(document.body).render(<AIChat client={client} business="scope" user="test" lang="uz" shop="Shop" analytics canEdit updated={()=>{}} notify={()=>{}} scan={{product:()=>window.calls.push('product'),invoice:()=>window.calls.push('invoice')}}/>);
 `},define:{'import.meta.env':'{"VITE_SMART_AI_104":"1"}','process.env.NODE_ENV':'"production"'},jsx:'automatic',bundle:true,write:false});
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:700}});
 page.setDefaultTimeout(8000);
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));
 for(const [plan,count] of [['FREE',1],['START',1],['STANDARD',3],['PLUS',3],['PRO',5],['PREMIUM',5]]){
  await page.goto('http://127.0.0.1/?'+plan);
  await page.addStyleTag({path:'src/retail.css'});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.locator('[data-tool=assistant]:enabled').waitFor();
  assert.equal(await page.locator('[data-tool]:enabled').count(),count);
  if(count<5)assert.match(await page.locator('[data-tool=invoice]').innerText(),/PRO/);
  if(count===1)assert.match(await page.locator('[data-tool=forecast]').innerText(),/STANDARD/);
  await page.locator('.ai-report summary').click();
  await page.getByText('712').waitFor();
  if(count===5){
   await page.locator('[data-tool=product]').click();await page.locator('[data-tool=invoice]').click();
   assert.deepEqual(await page.evaluate(()=>window.calls),['product','invoice']);
  }
  if(count>=3){
   const mode=plan==='STANDARD'?'forecast':'advisor';
   await page.locator('[data-tool='+mode+']').click();
   await page.locator('textarea').press('Enter');
   await page.getByText('Received').waitFor();
   assert.deepEqual(await page.evaluate(()=>window.calls.at(-1)),['tovarix-ai','scope',mode]);
  }
 }
});

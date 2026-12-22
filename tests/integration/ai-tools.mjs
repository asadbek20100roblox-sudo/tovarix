import {chromium} from 'playwright';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import test from 'node:test';

for(const live of [true,false])test((live?'Tvx':'RPC')+' AI tools route only entitled requests, preserve plan locks and query the current store',async t=>{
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
  if(body.action==='access'&&name==='tovarix-smart-tools')return {data:{enabled:true,features,plan,remaining:1,limit:1}};
  window.calls.push([name,body.business,body.feature]);
  return {data:new Response('data: '+JSON.stringify({done:{id:'answer',answer:'Received',chart:[]}}))};
 }}};
 createRoot(document.body).render(<AIChat client={client} business="scope" user="test" lang="uz" shop="Shop" analytics canEdit updated={()=>{}} notify={()=>{}} scan={{product:()=>window.calls.push('product'),invoice:()=>window.calls.push('invoice')}}/>);
 `},define:{'import.meta.env':live?'{"VITE_TVX_TOOLS":"1"}':'{"VITE_SMART_AI_104":"1"}','process.env.NODE_ENV':'"production"'},jsx:'automatic',bundle:true,write:false});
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
   assert.deepEqual(await page.evaluate(()=>window.calls.at(-1)),[live?'tovarix-smart-tools':'tovarix-ai','scope',mode]);
  }
 }
});

test('CONTROL requires confirmation, shows only saved tools and rejects stale edits',async t=>{
 const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client';
 import {AIPlans} from './src/SmartAI';
 const tools=['forecast','advisor','product','invoice'];
 window.changes=[];
 const client={functions:{invoke:async(name,{body})=>{
   if(name!=='tovarix-smart-tools'||body.action!=='control')throw Error();
   if(body.change)window.changes.push(body.change);
   if(window.changes.length>1)return {error:{context:{status:409}}};
   return {data:{plans:[{plan:'PREMIUM',limit:300,revision:String(window.changes.length),options:tools,features:body.change?.features??tools}],stats:[]}};
 }}};
 createRoot(document.body).render(<main className="control-workspace"><AIPlans client={client} lang="ru"/></main>);
 `},define:{'import.meta.env':'{"VITE_TVX_TOOLS":"1"}','process.env.NODE_ENV':'"production"'},jsx:'automatic',bundle:true,write:false});
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM});
 t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:320,height:700}});
 p.setDefaultTimeout(5000);
 await p.setContent('<!doctype html><body></body>');
 await p.addScriptTag({content:bundle.outputFiles[0].text});
 await p.locator('summary').click();
 await p.locator('[value=invoice]').uncheck();
 const save=p.getByText('Сохранить',{exact:true});
 await save.click();
 await p.getByText('Назад').click();
 assert.deepEqual(await p.evaluate(()=>window.changes),[]);
 await save.click();
 await p.locator('dialog button').last().click();
 await p.getByText(/Сохранено/).waitFor();
 assert.deepEqual(await p.evaluate(()=>window.changes),[{plan:'PREMIUM',revision:'0',features:['forecast','advisor','product']}]);
 await save.click();
 await p.locator('dialog button').last().click();
 await p.getByText(/Настройки изменились/).waitFor();
 assert.equal(await p.locator('[role=status]').count(),0);
});

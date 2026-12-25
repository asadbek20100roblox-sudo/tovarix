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
  await page.addStyleTag({path:'src/style.css'});
  await page.addStyleTag({path:'src/retail.css'});
  await page.addStyleTag({path:'src/client.css'});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.locator('[data-tool=assistant]:enabled').waitFor();
  assert.equal(await page.locator('.ai-more-tools').evaluate(el=>el.open),false);
  assert.equal(await page.locator('.ai-compose').evaluate(el=>getComputedStyle(el).position),'static');
  await page.locator('.ai-more-tools summary').click();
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

test('closed production AI features remain locked and explanations translate for each language',async t=>{
 const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client';
 import {AITools} from './src/AITools';
 const lang=location.search.slice(1);
 window.calls=[];
 createRoot(document.body).render(<main className="workspace" data-palette="green"><section className="ai-chat">
  <AITools lang={lang} plan="PREMIUM" quota={{plan:'PREMIUM',enabled:true,features:['assistant','forecast','advisor','product','invoice']}} busy={false} current="assistant" choose={m=>window.calls.push(m)} scan={{product:()=>window.calls.push('product'),invoice:()=>window.calls.push('invoice')}} client={{rpc:()=>{window.calls.push('rpc')}}} business="synthetic" />
  <div className="ai-welcome"><button>Sample prompt</button></div><form className="ai-compose"><textarea aria-label="Sample question"/><div className="controls"><button>Send</button></div></form></section><nav className="bottom-navigation"><button>Home</button></nav></main>);
 `},define:{'import.meta.env':'{"VITE_SMART_AI_104":"0"}','process.env.NODE_ENV':'"production"'},jsx:'automatic',bundle:true,write:false});
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:700}});
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));
 for(const [lang,explanation] of [['uz','Bu vositalar hozircha yoqilmagan. Tarifni almashtirishning o‘zi yetarli emas.'],['ru','Эти инструменты пока не включены. Смена тарифа сама по себе их не активирует.'],['en','These tools are not enabled yet. Changing your plan alone will not activate them.']]){
  await page.goto('http://127.0.0.1/?'+lang);
  for(const path of ['src/style.css','src/retail.css','src/client.css'])await page.addStyleTag({path});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.locator('.ai-more-tools summary').click();
  assert.equal(await page.locator('[data-tool]:enabled').count(),1);
  assert.equal(await page.locator('[data-tool]:disabled').count(),4);
  assert.ok((await page.locator('.ai-tool-explanation').innerText()).includes(explanation));
  for(const width of [320,360,390,430]){
   await page.setViewportSize({width,height:700});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const [welcome,compose]=await Promise.all([page.locator('.ai-welcome').boundingBox(),page.locator('.ai-compose').boundingBox()]);
   assert.ok(compose.y>=welcome.y+welcome.height,'composer must not cover welcome');
   await page.locator('.ai-compose textarea').scrollIntoViewIfNeeded();
   await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
   const [input,nav]=await Promise.all([page.locator('.ai-compose').boundingBox(),page.locator('.bottom-navigation').boundingBox()]);
   assert.ok(input.y+input.height<=nav.y,'composer must be reachable above navigation');
  }
  assert.deepEqual(await page.evaluate(()=>window.calls),[]);
 }
});

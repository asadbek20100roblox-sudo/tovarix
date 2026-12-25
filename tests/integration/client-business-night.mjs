import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';

// Isolated UI fixture: no live backend, account, or provider. Every request is intercepted.
test('Business workbench: draft-only prompts, scope-safe context, sortable reports and daily drill-down', {timeout:180000},async t=>{
 const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client';
 import {AIChat} from './src/AIChat';
 import {Dashboard} from './src/Dashboard';
 import {AnalyticsReport} from './src/AnalyticsReport';
 import {useState} from 'react';
 window.calls=[];window.reports=[];
 const client={auth:{getSession:async()=>({data:{session:{user:{id:'fixture-user'},access_token:'fixture'}}})},rpc:async (name,args)=>{
  window.calls.push([name,args]);
  if(name==='smart_ai_access')return {data:{enabled:true,features:['assistant','forecast','advisor'],plan:'STANDARD',remaining:8,limit:8}};
  if(name==='ai_analytics_context')return new Promise(resolve=>window.reports.push(resolve));
  if(name==='ai_conversations')return {data:args.p_action==='list'?[]:{id:'fixture-chat'}};
  return {data:null};
 },functions:{invoke:async(name,{body})=>{window.calls.push([name,body]);return {data:new Response('data: '+JSON.stringify({done:{id:'response1',answer:'Fixture response',chart:[]}}))};}}};
 const report={totals:{sales:14,revenue:1500000,profit:400000,cash:800000,card:500000},popular:[{id:'p-private',name:'Coffee',units:3},{id:'p-b',name:'Tea',units:12},{id:'p-c',name:'Apple',units:8}],slow:[],branches:[{id:'branch-fixture',name:'Shop branch',sales:14,revenue:1500000}],operators:[{operator_id:'00000000-0000-0000-0000-000000000001',sales:14,revenue:1500000}]};
 function Demo(){const [period,setPeriod]=useState(7);const [lang,setLang]=useState('en');const [screen,setScreen]=useState('dashboard');const [business,setBusiness]=useState('fixture-a');const [dark,setDark]=useState(false);
  return <main className={'workspace '+(dark?'dark':'light')} data-palette="green"><div className="controls fixture-nav"><button onClick={()=>setScreen('dashboard')}>Dash fixture</button><button onClick={()=>setScreen('report')}>Report fixture</button><button onClick={()=>setScreen('ai')}>AI fixture</button><button onClick={()=>setBusiness('fixture-b')}>Change scope fixture</button><button onClick={()=>setDark(v=>{document.documentElement.dataset.tvxMode=v?'light':'dark';return !v})}>Theme fixture</button><select aria-label="Fixture language" value={lang} onChange={e=>setLang(e.target.value)}>{['uz','ru','en'].map(l=><option key={l}>{l}</option>)}</select></div>
    {screen==='dashboard'&&<Dashboard lang={lang} days={period} setDays={setPeriod} storeName="Fixture branch" money={v=>new Intl.NumberFormat(lang).format(v)+' UZS'} go={()=>{}} data={{revenue:1500000,profit:400000,count:14,inventoryValue:2500000,expenses:10000,openingCash:100000,critical:[],recent:[],days:Array.from({length:period===30?30:7},(_,i)=>({date:new Date(Date.UTC(2026,11,i+1)),value:i===0?-50000:i===1?1000000:i===2?330000:1000*i}))}}/>}
    {screen==='report'&&<AnalyticsReport report={report} previous={null} period={{from:'2026-12-01',until:'2026-12-08'}} lang={lang} showCost={false}/>}
    {screen==='ai'&&<AIChat key={business} client={client} business={business} user="fixture-user" shop="fixture-shop" lang={lang} analytics canEdit={false} updated={()=>{}} notify={()=>{}}/>}
  </main>
 }createRoot(document.body).render(<Demo/>);
 `},define:{'import.meta.env':'{"VITE_SMART_AI_104":"1","VITE_EXTENDED_RETAIL":"1"}','process.env.NODE_ENV':'"production"'},jsx:'automatic',bundle:true,write:false,loader:{'.css':'empty'}});
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.TVX_SERVERLESS_CHROMIUM==='1'?['--no-zygote','--single-process','--disable-gpu']:[])]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(12000); const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body></body></html>'}));
 await page.goto('http://127.0.0.1/');
 await page.evaluate(()=>{document.documentElement.dataset.tvxPalette='green';document.documentElement.dataset.tvxMode='light';});
 for(const path of ['src/style.css','src/retail.css','src/client.css','src/client-theme.css','src/client-night.css','src/analytics-report.css','src/business-night.css'])await page.addStyleTag({path});
 await page.addScriptTag({content:bundle.outputFiles[0].text});
 await page.getByRole('button',{name:'Dash fixture'}).waitFor();
 assert.equal(await page.locator('.tvx-day-column').count(),7);
 assert.match(await page.locator('.tvx-chart-best').innerText(),/1,000,000/);
 await page.locator('.tvx-day-column').first().click();
 assert.equal(await page.locator('.tvx-day-column').first().getAttribute('aria-pressed'),'true');
 assert.match(await page.locator('.tvx-chart-pick').innerText(),/-50,000/);
 assert.ok(parseFloat(await page.locator('.tvx-day-negative').first().evaluate(el=>el.style.height))>0);
 await page.getByRole('combobox',{name:'Period',exact:true}).selectOption('30');
 assert.equal(await page.locator('.tvx-day-column').count(),30);
 assert.equal(await page.locator('.tvx-day-column').first().getAttribute('aria-pressed'),'true');
 assert.ok((await page.locator('.tvx-day-column').first().boundingBox()).width>=44);
 assert.ok(await page.locator('.tvx-daily-chart').evaluate(e=>e.scrollWidth>e.clientWidth));
 const out=process.env.TVX_BUSINESS_SCREENSHOTS;
 if(out){await mkdir(out,{recursive:true});await page.screenshot({path:out+'/dashboard-390.png',fullPage:true});}
 await page.getByRole('button',{name:'Report fixture'}).click();
 const list=page.locator('.ta-list').first();await list.locator('summary').click();
 await list.getByRole('combobox').selectOption('high');
 assert.deepEqual(await list.locator('li b').allTextContents(),['Tea','Apple','Coffee']);
 await list.getByRole('searchbox').fill('coffee');
 assert.deepEqual(await list.locator('li b').allTextContents(),['Coffee']);
 await list.getByRole('searchbox').fill('p-private');assert.equal(await list.locator('li b').count(),0);
 await list.getByRole('button',{name:'Reset'}).click();assert.equal(await list.locator('li b').count(),3);
 await list.getByRole('combobox').selectOption('low');
 assert.deepEqual(await list.locator('li b').allTextContents(),['Coffee','Apple','Tea']);
 if(out)await page.screenshot({path:out+'/analytics-390.png',fullPage:true});
 await page.getByRole('button',{name:'AI fixture'}).click();
 await page.locator('[data-starter=month-revenue]').waitFor();
 await page.locator('textarea').fill('My unsent draft');
 await page.locator('[data-starter=month-revenue]').click();
 assert.equal(await page.locator('textarea').inputValue(),'My unsent draft');
 await page.getByRole('button',{name:'Append to draft'}).click();
 assert.match(await page.locator('textarea').inputValue(),/^My unsent draft\n\nAnalyze revenue/);
 await page.locator('[data-starter=today-sales]').click();
 await page.getByRole('button',{name:'Replace draft'}).click();
 assert.equal(await page.locator('textarea').inputValue(),'Analyze today’s sales.');
 assert.equal(await page.getByRole('combobox',{name:'Reporting period'}).inputValue(),'today');
 // A pending mode switch must not reinterpret the draft or reporting dates. Cancel is lossless.
 await page.locator('.ai-more-tools summary').click();
 await page.locator('[data-tool=forecast]').click();
 assert.equal(await page.locator('[data-tool=assistant]').getAttribute('aria-pressed'),'true');
 assert.equal(await page.getByRole('combobox',{name:'Reporting period'}).inputValue(),'today');
 assert.equal(await page.locator('textarea').inputValue(),'Analyze today’s sales.');
 assert.equal(await page.getByRole('button',{name:'Send',exact:true}).isEnabled(),false);
 await page.getByRole('button',{name:'Keep current mode',exact:true}).click();
 assert.equal(await page.locator('[data-tool=assistant]').getAttribute('aria-pressed'),'true');
 assert.equal(await page.getByRole('combobox',{name:'Reporting period'}).inputValue(),'today');
 await page.locator('[data-tool=forecast]').click();
 await page.getByRole('button',{name:'Switch mode',exact:true}).click();
 assert.equal(await page.locator('[data-tool=forecast]').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('textarea').inputValue(),'Analyze today’s sales.');
 assert.equal(await page.getByRole('combobox',{name:'Reporting period'}).count(),0);
 assert.equal(await page.locator('.tvx-ai-starters').count(),0);
 assert.match(await page.locator('.tvx-starter-mode-note').innerText(),/Assistant mode/);
 await page.locator('[data-tool=assistant]').click();
 assert.equal(await page.locator('[data-tool=forecast]').getAttribute('aria-pressed'),'true');
 await page.getByRole('button',{name:'Switch mode',exact:true}).click();
 assert.equal(await page.locator('[data-tool=assistant]').getAttribute('aria-pressed'),'true');
 assert.equal(await page.getByRole('combobox',{name:'Reporting period'}).inputValue(),'today');
 assert.equal(await page.locator('textarea').inputValue(),'Analyze today’s sales.');
 assert.equal(await page.evaluate(()=>window.calls.some(c=>c[0]==='tovarix-ai')),false);
 // Current quota still applies; selecting a template itself did not use any generation.
 await page.getByRole('button',{name:'Send',exact:true}).click();await page.getByText('Fixture response').waitFor();
 await page.locator('[data-starter=month-revenue]').click();
 assert.equal(await page.locator('textarea').inputValue(),'Analyze revenue since the start of this calendar month.');
 assert.equal(await page.getByRole('combobox',{name:'Reporting period'}).inputValue(),'custom');
 assert.equal(await page.evaluate(()=>window.calls.filter(c=>c[0]==='tovarix-ai').length),1);
 await page.locator('.ai-report summary').click();
 await page.waitForFunction(()=>window.reports.length===1);
 await page.locator('.ai-report summary').click();
 await page.locator('.tvx-ai-context').waitFor({state:'detached'});
 await page.locator('.ai-report summary').click();
 await page.waitForFunction(()=>window.reports.length===2);
 await page.evaluate(()=>window.reports[1]({data:{current_7_days:{revenue:712,profit:-20},previous_7_days:{revenue:302,profit:100},recorded_expenses_7_days:0}}));
 await page.getByText('712',{exact:true}).waitFor();
 await page.evaluate(()=>window.reports[0]({data:{current_7_days:{revenue:99999}}}));
 assert.equal(await page.getByText('99,999',{exact:true}).count(),0);
 await page.getByText('Change: -120%',{exact:true}).waitFor();
 // A tap on previous-message retry or New chat must not silently discard an unsent draft.
 const unsent=await page.locator('textarea').inputValue();
 let asked=0;const discardHandler=async dialog=>{asked++;await dialog.dismiss()};
 page.on('dialog',discardHandler);
 await page.getByRole('button',{name:'Retry request',exact:true}).click();
 assert.equal(await page.locator('textarea').inputValue(),unsent,'retry overwrote unsent draft');
 await page.getByRole('button',{name:'New chat',exact:true}).click();
 assert.equal(await page.locator('textarea').inputValue(),unsent,'new chat silently discarded the draft');
 assert.equal(asked,2,'both destructive draft changes require confirmation');
 page.off('dialog',discardHandler);
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'New chat',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('textarea')?.value==='');
 assert.equal(await page.evaluate(()=>window.calls.filter(c=>c[0]==='tovarix-ai').length),1,'draft actions do not trigger generation');
 await page.getByRole('button',{name:'Change scope fixture'}).click();
 await page.locator('[data-starter=month-revenue]').waitFor();
 assert.equal(await page.locator('.tvx-context-current').count(),0);
 for(const lang of ['en','ru','uz']){
   await page.getByRole('combobox',{name:'Fixture language'}).selectOption(lang);
   await page.locator('[data-starter=month-revenue]').waitFor();
   assert.equal(await page.locator('[data-starter=month-revenue]').isEnabled(),true);
   for(const width of [320,390,768,1440]){
     await page.setViewportSize({width,height:844});
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),lang+' '+width+' overflows');
   }
 }
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'Theme fixture'}).click();
 if(out)await page.screenshot({path:out+'/ai-390.png',fullPage:true});
 assert.deepEqual(errors,[]);
});

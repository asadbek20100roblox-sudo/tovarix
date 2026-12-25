import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {chromium} from 'playwright';

// Component-level fixture. No production origin, credentials, RPC or invitation delivery.
const fixture = `import React from 'react';
import {createRoot} from 'react-dom/client';
import {ControlPeople} from '/src/ControlPeople.tsx';
import {ControlShops} from '/src/ControlShops.tsx';
import {ControlTerm} from '/src/ControlTerm.tsx';
import '/src/style.css';import '/src/premium.css';
const recent = new Date(Date.now()-86400000).toISOString();
const past = new Date(Date.now()-15*86400000).toISOString();
const people = [
 {id:'10000000-0000-4000-8000-000000000001',email:'recent@example.invalid',given_name:'Recent fixture',banned:false,last_sign_in_at:recent,businesses:0,shops:[]},
 {id:'10000000-0000-4000-8000-000000000002',email:'past@example.invalid',given_name:'Past fixture',banned:false,last_sign_in_at:past,businesses:0,shops:[]},
 {id:'10000000-0000-4000-8000-000000000003',email:'none@example.invalid',given_name:'Never fixture',banned:false,last_sign_in_at:null,businesses:0,shops:[]},
];
const shops = [
 {id:'shop-1',name:'Failed fixture',owner_name:'Fixture owner',phone:null,email:'failed@example.invalid',status:'pending',delivery:'failed',plan:'FREE',trial:false,created_at:'invalid',address:null},
 {id:'shop-2',name:'Ready fixture',owner_name:'Fixture owner',phone:null,email:'ready@example.invalid',status:'active',delivery:'existing',plan:'FREE',trial:false,created_at:recent,address:null},
 {id:'shop-3',name:'Expired fixture',owner_name:'Fixture owner',phone:null,email:'expired@example.invalid',status:'expired',delivery:'sent',plan:'FREE',trial:false,created_at:past,address:null},
];
const term={id:'10000000-0000-4000-8000-000000000004',name:'Synthetic term',plan:'START',effective_plan:'START',paid_until:new Date(Date.now()+15*86400000).toISOString(),trial_until:null};
window.calls=[];
const client={rpc:async (name,args)=>{
 window.calls.push({name,args});
 if(name==='control_platform'&&args.p_area==='users') return {data:people};
 if(name==='control_shop_list'){
 if(args.p_search==='new query')await new Promise(resolve=>setTimeout(resolve,500));
 if(args.p_search==='reject')throw new Error('fixture failure');
 return {data:args.p_search?'new query'===args.p_search?[]:null:shops};}
 if(name==='control_platform'&&args.p_area==='subscriptions')return {data:[term]};
 throw new Error('unexpected '+name);
},functions:{invoke:async (name,args)=>{window.calls.push({name,args});throw new Error('unexpected write')}}};
const t=['Search','Back','Next','Empty','Loading','Failed','Reason','Suspend','Restore','Revoke','','','','','','','Archive'];
const root=createRoot(document.querySelector('main'));
const lang=new URLSearchParams(location.search).get('lang')||'en';
root.render(<><section id="people"><ControlPeople client={client} t={t} lang={lang} manage={()=>{}}/></section><section id="shops"><ControlShops client={client} lang={lang}/></section><section id="terms"><ControlTerm client={client} row={term} lang={lang} search="" offset={0} busy={false} setBusy={()=>{}} update={()=>{}} notify={()=>{}}/></section></>);`;

async function fixtureBrowser(t){
 const result=await build({stdin:{contents:fixture.replaceAll("'/src/","'./src/"),resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'esm',outdir:'fixture',loader:{'.svg':'dataurl'},define:{"import.meta.env":'{}'},jsx:'automatic'});
 const assets=new Map(result.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]));
 const server=createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname==='/directory-fixture'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/stdin.css"><main class="control-workspace control-content"></main><script type="module" src="/stdin.js"></script></html>');return;}
  const body=assets.get(url.pathname);
  if(body){res.setHeader('Content-Type',url.pathname.endsWith('.css')?'text/css':'application/javascript');res.end(body);return;}res.statusCode=404;res.end();
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());

 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.TVX_SERVERLESS_CHROMIUM==='1'?['--no-zygote','--single-process','--disable-gpu']:[])]});t.after(()=>browser.close());
 return {browser,url:'http://127.0.0.1:'+server.address().port+'/directory-fixture'};
}

test('CONTROL shop query invalidates old rows before the new RPC completes; failure remains recoverable',async t=>{
 const {browser,url}=await fixtureBrowser(t);
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});page.setDefaultTimeout(10000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url,{waitUntil:'domcontentloaded'});const shops=page.locator('#shops');
 const card=shops.locator('.control-record').filter({hasText:'Failed fixture'});
 await card.waitFor();if(process.env.TVX_DIRECTORY_BASELINE_SHOT)await page.screenshot({path:process.env.TVX_DIRECTORY_BASELINE_SHOT,fullPage:true});
 await shops.getByRole('searchbox').fill('new query');
 assert.equal(await card.count(),0,'old actionable shop rows must disappear while searching');
 await shops.getByText('No shops found',{exact:true}).waitFor();
 await shops.getByRole('searchbox').fill('reject');
 await shops.getByRole('button',{name:'The operation did not complete. Check the status and retry.',exact:true}).waitFor();
 await shops.getByRole('searchbox').fill('');await card.waitFor();
 await card.getByRole('button',{name:'Shop details'}).click();
 assert.equal(await card.getByRole('button',{name:'Shop details'}).getAttribute('aria-expanded'),'true');
 assert.equal(errors.length,0,'invalid optional date must not throw while opening shop details');
 assert.equal((await page.evaluate(()=>window.calls)).some(c=>c.name==='control-shop-invite'),false);
});

test('page-scoped directory triage, select visible accounts, invitation delivery triage and expiry presets',async t=>{
 const {browser,url}=await fixtureBrowser(t);
 let sharedPage;
 for(const width of [320,390,768,1440]){
  const page=process.env.TVX_SERVERLESS_CHROMIUM==='1'?(sharedPage??=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true})):await browser.newPage({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768});
  await page.setViewportSize({width,height:844});
  page.setDefaultTimeout(15000);
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const people=page.locator('#people'),shops=page.locator('#shops'),terms=page.locator('#terms');
  await people.locator('.cp-person').first().waitFor();
  await people.getByRole('button',{name:'Last 7 days · 1',exact:true}).click();
  assert.equal(await people.locator('.cp-person').count(),1);
  await people.getByRole('button',{name:'Select visible page',exact:true}).click();
  assert.equal(await people.locator('.cp-person input:checked').count(),1);
  await people.getByRole('button',{name:'Never signed in · 1',exact:true}).click();
  assert.equal(await people.locator('.cp-person').count(),1);
  assert.equal(await people.locator('.cp-person input:checked').count(),0,'hidden selections must be cleared');
  await shops.getByRole('button',{name:'Needs attention · 2',exact:true}).click();
  assert.equal(await shops.locator('.control-record').count(),2);
  assert.equal(await shops.getByText('Ready fixture · FREE',{exact:true}).count(),0);
  await terms.locator('summary').click();await terms.locator('select[name=plan]').selectOption('PLUS');
  await terms.getByRole('button',{name:'30 days from today',exact:true}).click();
  assert.match(await terms.locator('input[type=date]').inputValue(),/^\d{4}-\d{2}-\d{2}$/);
  await terms.getByText(/New expiry preview/).waitFor();
  assert.equal((await page.evaluate(()=>window.calls)).some(c=>c.args?.p_command||c.name==='control-shop-invite'),false);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'directory fixture width '+width);
  if(!sharedPage)await page.close();
 }
});

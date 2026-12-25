import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {chromium} from 'playwright';

// Component-level fixture. The wallet is explicitly enabled against in-memory
// data; all production network requests are refused.
const fixture=`
 import React from 'react';
 import {createRoot} from 'react-dom/client';
 import {ControlShops} from './src/ControlShops';
 let shop={id:'shop-1',business_id:'business-1',name:'Target shop',owner_name:'Fixture owner',phone:null,email:'target@example.invalid',address:null,status:'active',delivery:'existing',trial:false,plan:'FREE',created_at:'2026-12-01T00:00:00Z',activated_at:null,trial_until:null,expires_at:null};
 const other={...shop,id:'shop-2',business_id:'business-2',name:'Other shop',email:'other@example.invalid'};
 function wallet(){return {version:window.mutations+1,cash:window.mutations*10000,bonus:0,contract:'FREE',plan:'FREE',renew:false,eligible:false,price:0,months:1,ending:false,low:false,history:[]}}
 window.mutations=0;window.calls=[];window.deferList=false;window.deferMutation=false;window.replaceBusiness=false;
 window.releaseList=()=>{};window.releaseMutation=()=>{};
 const client={rpc:async (name,args)=>{
   window.calls.push({name,args});
   if(name==='control_shop_list'){
     if(window.deferList){window.deferList=false;await new Promise(resolve=>window.releaseList=resolve);}
     const rows=[shop,other].filter(row=>row.name.toLowerCase().includes(args.p_search.toLowerCase()));
     return {data:rows,error:null};
   }
   if(name==='shop_balance'){
     if(args.p_data.preview)return {data:{at:'2026-12-25T12:00:00Z',cashAfter:wallet().cash+10000,bonusAfter:0,plan:'FREE'},error:null};
     if(args.p_data.action){
       if(window.deferMutation){window.deferMutation=false;await new Promise(resolve=>window.releaseMutation=resolve);}
       window.mutations++;
       if(window.replaceBusiness)shop={...shop,business_id:'replacement-business'};
     }
     return {data:wallet(),error:null};
   }
   throw Error('unexpected fixture RPC '+name);
 }};
 createRoot(document.getElementById('root')).render(<main className="control-workspace"><ControlShops client={client} lang="en"/></main>);
`;

async function start(t){
 const result=await build({stdin:{contents:fixture,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'esm',outdir:'fixture',jsx:'automatic',define:{'import.meta.env.VITE_BALANCE_74':'"1"'}});
 const assets=new Map(result.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]));
 const server=createServer((req,res)=>{
  if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/stdin.css"><div id="root"></div><script type="module" src="/stdin.js"></script></html>');return;}
  if(assets.has(req.url)){res.setHeader('Content-Type',req.url.endsWith('.css')?'text/css':'application/javascript');res.end(assets.get(req.url));return;}
  res.statusCode=404;res.end();
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.TVX_SERVERLESS_CHROMIUM==='1'?['--no-zygote','--single-process','--disable-gpu']:[])]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await page.goto(url);
 const target=page.locator('.control-record').filter({hasText:'Target shop · FREE'});
 await target.getByRole('button',{name:'Shop details',exact:true}).click();
 const wallet=target.locator('.balance-panel');
 await wallet.locator('input[name=amount]').waitFor();
 async function review(){
   await wallet.locator('input[name=amount]').fill('10000');
   await wallet.locator('input[name=reference]').fill('fixture-01');
   await wallet.locator('input[name=reason]').fill('Fixture credit');
   await wallet.getByRole('button',{name:'Review',exact:true}).click();
   await wallet.getByRole('button',{name:'Confirm',exact:true}).waitFor();
 }
 return {page,target,wallet,review};
}

test('same-query wallet refresh removes stale rows and reopens only the matching fresh shop',async t=>{
 const {page,target,wallet,review}=await start(t);
 await review();
 await page.evaluate(()=>window.deferList=true);
 await wallet.getByRole('button',{name:'Confirm',exact:true}).click();
 await page.getByRole('status',{name:'Loading',exact:true}).waitFor({state:'attached'});
 assert.equal(await target.count(),0);
 await page.waitForFunction(()=>window.calls.filter(c=>c.name==='control_shop_list').length===2);
 await page.evaluate(()=>window.releaseList());
 await target.getByRole('button',{name:'Shop details',exact:true,expanded:true}).waitFor();
 await wallet.getByText('10,000 UZS',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.mutations),1);
});

test('wallet completion during a changed query does not restore old visible rows or start a stale refresh',async t=>{
 const {page,target,wallet,review}=await start(t);
 await review();
 await page.evaluate(()=>window.deferMutation=true);
 await wallet.getByRole('button',{name:'Confirm',exact:true}).click();
 await page.waitForFunction(()=>window.calls.some(c=>c.name==='shop_balance'&&c.args.p_data.action&&!c.args.p_data.preview));
 await page.getByRole('searchbox',{name:'Shop, owner, phone or email'}).fill('other');
 await page.getByText('Other shop · FREE',{exact:true}).waitFor();
 const count=await page.evaluate(()=>window.calls.filter(c=>c.name==='control_shop_list').length);
 assert.equal(await target.count(),0);
 await page.evaluate(()=>window.releaseMutation());
 await page.waitForFunction(()=>window.mutations===1&&window.calls.filter(c=>c.name==='shop_balance'&&!c.args.p_data.action).length>=2);
 await page.waitForTimeout(250); // The stale callback's debounced refresh would have started by now.
 assert.equal(await page.evaluate(()=>window.calls.filter(c=>c.name==='control_shop_list').length),count);
 assert.equal(await target.count(),0);
 assert.equal(await page.locator('.balance-panel').count(),0);
});

test('a fresh shop row with a different business does not auto-open another wallet',async t=>{
 const {page,target,wallet,review}=await start(t);
 await review();
 await page.evaluate(()=>window.replaceBusiness=true);
 await wallet.getByRole('button',{name:'Confirm',exact:true}).click();
 await page.waitForFunction(()=>window.calls.filter(c=>c.name==='control_shop_list').length===2);
 await target.getByRole('button',{name:'Shop details',exact:true,expanded:false}).waitFor();
 assert.equal(await page.locator('.balance-panel').count(),0);
 assert.equal(await page.evaluate(()=>window.calls.some(c=>c.name==='shop_balance'&&c.args.p_business==='replacement-business')),false);
});

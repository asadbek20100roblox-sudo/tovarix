// Real retail components in an isolated in-memory fixture. Never touches a live database.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
const { outputFiles } = await build({entryPoints:['tests/integration/fixtures/retail-workflow.jsx'],bundle:true,minify:true,write:false,outdir:'unused',platform:'browser',format:'esm',jsx:'automatic',loader:{'.woff2':'dataurl','.svg':'dataurl','.png':'dataurl'},define:{'import.meta.env':'{}','process.env.NODE_ENV':'"production"'}});
const files=new Map(outputFiles.map(f=>[f.path.split('/').pop(),f.contents]));
const server=createServer((req,res)=>{
 const f=new URL(req.url,'http://localhost').pathname.slice(1);
 if(files.has(f)){res.setHeader('content-type',f.endsWith('.js')?'application/javascript':'text/css');res.end(files.get(f));}
 else if(!f){res.setHeader('content-type','text/html;charset=utf-8');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/retail-workflow.css"><div id="root"></div><script type="module" src="/retail-workflow.js"></script>');}
 else{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.TVX_SERVERLESS_CHROMIUM==='1'?['--no-zygote','--single-process','--disable-gpu']:[])]});
const external=[],errors=[];
let sharedPage;
const serverless=process.env.TVX_SERVERLESS_CHROMIUM==='1';
async function fixture(params=''){
 if(serverless&&sharedPage){await sharedPage.setViewportSize({width:390,height:844});await sharedPage.goto(base+'/'+params);return sharedPage;}
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce",serviceWorkers:'block'});
 if(serverless)sharedPage=page;
 page.setDefaultTimeout(15000);
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{if(new URL(route.request().url()).origin===base)return route.continue();external.push(route.request().url());return route.abort();});
 await page.goto(base+'/'+params);
 return page;
}
try{
 await test('POS cash denominations may be added, replaced, and cleared without changing due',async()=>{
  const page=await fixture();try{
   const tender=page.locator('.tender');
   await tender.getByRole('button',{name:'10,000',exact:true}).click();
   assert.equal(await tender.getByRole('textbox').inputValue(),'10000');
   await tender.getByRole('button',{name:'Add notes',exact:true}).click();
   await tender.getByRole('button',{name:'+20,000',exact:true}).click();
   await tender.getByRole('button',{name:'+10,000',exact:true}).click();
   assert.equal(await tender.getByRole('textbox').inputValue(),'40000');
   assert.match(await tender.getByRole('status').innerText(),/Due 39,000.*Change 1,000/);
   await tender.getByRole('button',{name:'Clear',exact:true}).click();
   assert.equal(await tender.getByRole('textbox').inputValue(),'');
   await tender.getByRole('button',{name:'Exact amount',exact:true}).click();
   assert.equal(await tender.getByRole('textbox').inputValue(),'39000');
   assert.deepEqual(await page.evaluate(()=>window.requests),[]);
  }finally{if(!serverless)await page.close();}
 });
 await test('remaining stock button fills net stock and reports insufficient stock explicitly',async()=>{
  const page=await fixture('?quantity=1');try{
   const dialog=page.getByRole('dialog');
   await dialog.getByRole('textbox',{name:/Gross weight/}).fill('1.125');
   await dialog.getByRole('textbox',{name:/Tare/}).fill('0.125');
   await dialog.getByRole('button',{name:'By quantity',exact:true}).click();
   assert.equal(await dialog.getByRole('textbox',{name:/Gross weight/}).inputValue(),'1.125','pressing already-selected quantity mode must not erase gross weight');
   assert.equal(await dialog.getByRole('textbox',{name:/Tare/}).inputValue(),'0.125','pressing already-selected mode must not erase tare');
   await dialog.getByRole('textbox',{name:/Gross weight/}).fill('1.5');
   await dialog.getByRole('textbox',{name:/Tare/}).clear();
   await dialog.getByRole('alert').filter({hasText:'Not enough stock'}).waitFor();
   assert.equal(await dialog.getByRole('button',{name:'Add to cart'}).isDisabled(),true);
   await dialog.getByRole('textbox',{name:/Tare/}).fill('0.3');
   await dialog.getByRole('button',{name:'Use remaining stock',exact:true}).click();
   assert.equal(await dialog.getByRole('textbox',{name:/Gross weight/}).inputValue(),'1.375');
   assert.equal(await dialog.getByRole('textbox',{name:/Tare/}).inputValue(),'');
   await dialog.getByRole('button',{name:'Add to cart'}).click();
   assert.equal(await page.getByTestId('quantity').innerText(),'1.375');
   assert.deepEqual(await page.evaluate(()=>window.requests),[]);
  }finally{if(!serverless)await page.close();}
 });
 await test('bulk prices search transliterates, preserves selected rows across filtering, and sends selected rows only',async()=>{
  const page=await fixture();try{
   const pricing=page.locator('section[aria-label="Pricing fixture"]');
   await pricing.getByText('Bulk pricing',{exact:true}).click();
   await pricing.getByRole('searchbox',{name:'Search products',exact:true}).fill('shokolad');
   assert.equal(await pricing.getByRole('checkbox').count(),1);
   await pricing.getByRole('button',{name:'Select visible',exact:true}).click();
   await pricing.getByRole('searchbox',{name:'Search products',exact:true}).fill('choy');
   await pricing.getByRole('button',{name:'Select visible',exact:true}).click();
   assert.match(await pricing.getByRole('status').filter({hasText:/Selected/}).innerText(),/Selected 2.*Hidden 1/);
   page.once('dialog',dialog=>dialog.accept());
   await pricing.getByRole('button',{name:'Confirm',exact:true}).click();
   await pricing.getByText('Updated · 2',{exact:true}).waitFor();
   const [req]=await page.evaluate(()=>window.requests);
   assert.equal(req.name,'retail_prices');
   assert.deepEqual(req.payload.p_rows.map(({id,price,cost,proposed})=>({id,price,cost,proposed})),[
    {id:'a',price:10000,cost:9000,proposed:10800},{id:'b',price:12000,cost:8000,proposed:9600}
   ]);
   assert.equal((await page.evaluate(()=>window.requests)).length,1);
  }finally{if(!serverless)await page.close();}
 });
 await test('product lots sort by expiry, offer visible expiry filters and recover from a failed read',async()=>{
  const page=await fixture('?retry=1');try{
   const batches=page.locator('section[aria-label="Lots fixture"]');
   await batches.getByText('Batches',{exact:true}).click();
   await batches.getByRole('alert').waitFor();
   await batches.getByRole('button',{name:'Refresh batches',exact:true}).click();
   await batches.getByText('Fixture expired',{exact:true}).waitFor();
   assert.equal(await batches.getByRole('alert').count(),0);
   assert.deepEqual(await batches.locator('li strong').allTextContents(),['Fixture expired','Fixture soon','Fixture later']);
   await batches.getByRole('button',{name:'Within 7 days',exact:true}).click();
   assert.deepEqual(await batches.locator('li strong').allTextContents(),['Fixture soon']);
   await batches.getByRole('button',{name:'Expired',exact:true}).click();
   assert.deepEqual(await batches.locator('li strong').allTextContents(),['Fixture expired']);
   assert.deepEqual((await page.evaluate(()=>window.requests)).map(r=>r.name),['inventory_lots','inventory_lots']);
  }finally{if(!serverless)await page.close();}
 });
 await test('batch filter distinguishes no matching batches from empty inventory',async()=>{
  const page=await fixture('?noSoon=1');try{
   const batches=page.locator('section[aria-label="Lots fixture"]');
   await batches.getByText('Batches',{exact:true}).click();
   await batches.getByText('Fixture expired',{exact:true}).waitFor();
   await batches.getByRole('button',{name:'Within 7 days',exact:true}).click();
   assert.equal(await batches.getByText('No batches match this filter.',{exact:true}).count(),1);
   assert.equal(await batches.getByText('No batches',{exact:true}).count(),0);
   assert.match(await batches.getByRole('status').innerText(),/Showing 0 \/ 2/);
   await batches.getByRole('button',{name:'All',exact:true}).click();
   assert.equal(await batches.locator('li').count(),2);
  }finally{if(!serverless)await page.close();}
 });
 if(process.env.TVX_RETAIL_SHOTS){await mkdir(process.env.TVX_RETAIL_SHOTS,{recursive:true});}
 await test('retail layout fits narrow widths, three languages, light/dark, keyboard dismissal',async()=>{
  for(const lang of ['uz','ru','en'])for(const [theme,palette] of [['light','green'],['dark','black']]){
   const page=await fixture('?lang='+lang+'&theme='+theme+'&palette='+palette);
   try{
    await page.locator('section[aria-label="Pricing fixture"] summary').click();
    await page.locator('section[aria-label="Lots fixture"] summary').click();
    await page.locator('section[aria-label="Lots fixture"] li').first().waitFor();
    for(const width of [320,360,390,768,1440]){
     await page.setViewportSize({width,height:844});
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),true,`${lang} ${theme} ${width}`);
    }
    if(lang==='ru'&&theme==='light'){
     await page.setViewportSize({width:320,height:844});
     await page.locator('main').evaluate(el=>{
      const nodes=[el,...el.querySelectorAll('*')].filter(node=>node instanceof HTMLElement);
      const sizes=nodes.map(node=>parseFloat(getComputedStyle(node).fontSize));
      nodes.forEach((node,i)=>node.style.fontSize=(sizes[i]*2)+'px');
     });
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),true,'200% text 320px');
     await page.locator('main').evaluate(el=>[el,...el.querySelectorAll('*')].filter(n=>n instanceof HTMLElement).forEach(n=>n.style.removeProperty('font-size')));
    }
    await page.setViewportSize({width:390,height:844});
    if(process.env.TVX_RETAIL_SHOTS&&lang==='uz')await page.screenshot({path:join(process.env.TVX_RETAIL_SHOTS,theme+'-retail-workflow.png'),fullPage:true});
    await page.getByText('Open scale fixture',{exact:true}).click();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({state:'detached'});
   }finally{if(!serverless)await page.close();}
  }
  assert.deepEqual(external,[]);
  assert.deepEqual(errors,[]);
 });
}finally{
 await browser.close();
 await new Promise(r=>server.close(r));
}

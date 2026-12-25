import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import test from 'node:test';
import {build} from 'esbuild';
import {chromium} from 'playwright';

test('stock checklist uses scoped snapshot and explicit selected copy, including offline and unknown rows', {timeout:120000},async t=>{
 const {outputFiles}=await build({entryPoints:['tests/integration/fixtures/replenishment.jsx'],bundle:true,minify:true,write:false,outdir:'unused',platform:'browser',format:'esm',jsx:'automatic',define:{'import.meta.env':'{}','process.env.NODE_ENV':'"production"'}});
 const files=new Map(outputFiles.map(f=>[f.path.split('/').pop(),f.contents]));
 const server=createServer((req,res)=>{
   const path=new URL(req.url,'http://localhost').pathname.slice(1);
   if(files.has(path)){res.setHeader('content-type',path.endsWith('.js')?'text/javascript':'text/css');res.end(files.get(path));}
   else if(!path){res.setHeader('content-type','text/html;charset=utf-8');res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/replenishment.css"><div id="root"></div><script type="module" src="/replenishment.js"></script>');}
   else res.writeHead(404).end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--single-process','--disable-gpu']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:760},hasTouch:true,isMobile:true,reducedMotion:'reduce',serviceWorkers:'block'});
 await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{if(window.__denyCopy)throw Error('Denied');window.__copied=value}}}));
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);
 const panel=page.locator('.replenishment-workbench');
 await panel.locator('summary').click();
 await panel.getByRole('status').filter({hasText:'Stock has not loaded yet.'}).waitFor();
 assert.equal(await panel.locator('.replenishment-row').count(),0);
 await page.locator('[data-test="load"]').click();
 await panel.getByText('Based on the currently loaded snapshot. Check actual stock before ordering.').waitFor();
 assert.equal(await panel.locator('.replenishment-row').count(),4);
 assert.equal(await panel.locator('summary svg').count(),1);
 assert.notEqual(await panel.locator('summary').evaluate(el=>getComputedStyle(el,'::after').content),'none');
 if(process.env.ESSENTIAL_SHOTS){await page.setViewportSize({width:390,height:844});await page.screenshot({path:process.env.ESSENTIAL_SHOTS+'/stock-checklist-390.png',fullPage:true});}
 const row=name=>panel.locator('.replenishment-row').filter({has:page.getByText(name,{exact:true})});
 assert.deepEqual(await row('Choy').locator('dd').allTextContents(),['—','3 kg','—']);
 assert.equal(await row('Choy').getByRole('checkbox').count(),0);
 assert.equal(await row('Choy').getByRole('button').count(),0);
 assert.deepEqual(await row('Olma').locator('dd').allTextContents(),['0.4 kg','1.2 kg','0.8 kg']);
 assert.equal(await row('Suv').getByRole('checkbox').count(),0);
 await panel.getByRole('searchbox',{name:'Name or barcode'}).fill('QR-a');
 assert.equal(await panel.locator('.replenishment-row').count(),1);
 await panel.getByRole('button',{name:'Select shown gaps',exact:true}).click();
 assert.ok(await row('Olma').getByRole('checkbox').isChecked());
 assert.equal(await page.evaluate(()=>window.__copied),undefined);
 await page.locator('[data-test="offline"]').click();
 await panel.getByText('Offline: the last loaded snapshot may be outdated. Check stock before ordering.').waitFor();
 await panel.getByRole('button',{name:'Copy list',exact:true}).click();
 const text=await page.evaluate(()=>window.__copied);
 assert.ok(text.includes('Offline:'));
 assert.ok(text.includes('Olma · QR-a — 0.8 kg'));
 assert.ok(!text.includes('Non')&&!text.includes('12345')&&!text.includes('PRIVATE-FIXTURE'));
 await row('Olma').getByRole('button',{name:'Open item in stock · Olma',exact:true}).click();
 assert.equal(await page.locator('output').innerText(),'a');
 await page.evaluate(()=>{window.__denyCopy=true});
 await panel.getByRole('button',{name:'Copy list',exact:true}).click();
 const fallback=panel.locator('textarea[readonly]');
 await fallback.waitFor();assert.equal(await fallback.inputValue(),text);
 await panel.getByRole('button',{name:'Clear selection',exact:true}).click();
 assert.equal(await fallback.count(),0);
 assert.ok(await panel.getByRole('button',{name:'Copy list',exact:true}).isDisabled());
 await panel.getByRole('searchbox').fill('');
 await panel.getByRole('combobox',{name:'Stock status'}).selectOption('unknown');
 assert.equal(await panel.locator('.replenishment-row').count(),1);
 assert.ok(await row('Choy').isVisible());
 for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:760});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 assert.deepEqual(errors,[]);
});

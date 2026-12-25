import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url);
const {build}=createRequire(require.resolve('vite/package.json'))('esbuild');

test('purchase workbench searches and filters authorized orders, receives once, retries and ignores old branches', {timeout:120000}, async t=>{
 const {outputFiles}=await build({entryPoints:['tests/integration/fixtures/purchase-workbench.jsx'],bundle:true,minify:true,write:false,outdir:'unused',platform:'browser',format:'esm',jsx:'automatic',loader:{'.woff2':'dataurl','.svg':'dataurl','.png':'dataurl'},define:{'import.meta.env':'{}','process.env.NODE_ENV':'"production"'}});
 const files=new Map(outputFiles.map(f=>[f.path.split('/').pop(),{data:f.contents,type:f.path.endsWith('.css')?'text/css':'text/javascript'}]));
 const server=createServer((req,res)=>{
 const f=new URL(req.url,'http://localhost').pathname.slice(1);
 if(files.has(f)){const x=files.get(f);res.setHeader('content-type',x.type);res.end(x.data);}
 else if(!f){res.setHeader('content-type','text/html');res.end('<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/purchase-workbench.css"><div id="root"></div><script type="module" src="/purchase-workbench.js"></script>');}
 else res.writeHead(404).end();});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.TVX_SERVERLESS_CHROMIUM?['--single-process','--no-zygote']:[])]});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:780},isMobile:true,hasTouch:true});
 const errors=[],external=[];page.on('pageerror',err=>errors.push(err.message));
 await page.route('**/*',route=>{const u=new URL(route.request().url());if(['data:','blob:'].includes(u.protocol)||u.hostname==='127.0.0.1')return route.continue();external.push(u.origin);return route.abort();});
 await page.goto('http://127.0.0.1:'+server.address().port+'/');
 const work=page.locator('.purchase-workbench');await work.locator(':scope>summary').click();
 const cards=work.locator('.purchase-order-card:visible');
 await cards.first().waitFor();assert.equal(await cards.count(),3);
 const partial=work.getByRole('button',{name:'Partially received 1'});await partial.click();assert.equal(await cards.count(),1);
 assert.equal(await cards.locator('progress').getAttribute('value'),'1');assert.equal(await cards.locator('progress').getAttribute('max'),'2');
 if(process.env.ESSENTIAL_SHOTS){await page.setViewportSize({width:390,height:844});await page.screenshot({path:process.env.ESSENTIAL_SHOTS+'/purchase-workbench-390.png',fullPage:true});await page.setViewportSize({width:320,height:780});}
 assert.equal(await cards.locator('.purchase-line-quantities').last().locator('dd').last().textContent(),'500');
 const search=work.getByRole('searchbox');await search.fill('vendor beta rice');assert.equal(await cards.count(),1);
 await search.fill('coffee');await work.getByText('No orders match these filters.').waitFor();
 await work.getByRole('button',{name:'Clear filters'}).click();assert.equal(await cards.count(),3);
 // Filtering does not destroy already entered receipt details.
 const open=cards.filter({hasText:'O-01'});await open.locator('details>summary').click();
 const qty=open.locator('input[name=qty]');await qty.fill('0.1');
 await search.fill('rice');await search.clear();assert.equal(await qty.inputValue(),'0.1');
 assert.equal(await qty.getAttribute('max'),'0.3');
 await open.getByRole('button',{name:'Receive'}).click();
 await page.waitForFunction(()=>window.fixture.writes.length===1&&[...document.querySelectorAll('.purchase-order-card h4')].some(e=>e.textContent==='O-01')&&[...document.querySelectorAll('.purchase-order-card')].find(e=>e.querySelector('h4')?.textContent==='O-01')?.querySelector('.purchase-status').dataset.status==='partial');
 const writes=await page.evaluate(()=>window.fixture.writes);
 assert.equal(writes.length,1);assert.equal(writes[0].args.p_quantity,.1);assert.ok(writes[0].args.p_request);
 assert.equal(await open.locator('.purchase-line-quantities dd').last().textContent(),'0.2');
 // Failed read shows unavailable, not stale rows or a false empty result.
 await page.evaluate(()=>window.fixture.error=true);
 await work.getByRole('button',{name:'Refresh',exact:true}).click();
 await work.getByRole('alert').getByText(/Could not load orders/).waitFor();
 assert.equal(await cards.count(),0);assert.equal(await work.getByText('No orders',{exact:true}).count(),0);
 await work.getByRole('button',{name:'Retry'}).click();await cards.first().waitFor();assert.equal(await cards.count(),3);
 // Simulate an old delayed response followed by a branch change. Only current branch can render.
 await page.evaluate(()=>window.fixture.defer=true);await work.getByRole('button',{name:'Refresh',exact:true}).click();
 await page.waitForFunction(()=>typeof window.fixture.resolve==='function');
 await page.getByRole('button',{name:'Switch branch'}).click();
 await work.locator(':scope>summary').click();
 await work.getByRole('heading',{name:'Other branch'}).waitFor();
 await page.evaluate(()=>window.fixture.resolve());
 assert.equal(await cards.count(),1);assert.match(await cards.textContent(),/Other branch/);
 assert.equal(await work.getByRole('heading',{name:'O-01'}).count(),0);
 await page.getByRole('button',{name:'RU',exact:true}).click();await work.getByRole('heading',{name:'Состояние заказов'}).waitFor();
 await page.getByRole('button',{name:'UZ',exact:true}).click();await work.getByRole('heading',{name:'Buyurtmalar holati'}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
});

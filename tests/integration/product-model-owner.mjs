// Synthetic owner workflow with a real bounded GLB; no live RPC, storage or account.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url),{build}=createRequire(require.resolve('vite/package.json'))('esbuild');
test('Owner can validate, upload, replace and remove real GLB; PLUS cap/errors and staff isolation stay explicit',{timeout:180000},async t=>{
 const bundle=await build({stdin:{loader:'tsx',resolveDir:process.cwd(),contents:`
 import {createRoot} from 'react-dom/client';import ProductModelPanel from './src/ProductModelPanel';import './src/style.css';import './src/client.css';import './src/product-model.css';
 const q=new URLSearchParams(location.search),role=q.get('role')??'owner';let present=role==='staff',stored=false;
 window.calls=[];window.failNext=q.get('fail')??null;
 const client={rpc(name){if(name!=='product_model_access')throw Error('unexpected mock');const view=role!=='locked',manage=role==='owner';const response=Promise.resolve({data:{view,manage,present,reserved:present,limits_version:2,plan_cap:view?5:0},error:null});response.abortSignal=()=>response;return response;},
 functions:{invoke:async(name,options)=>{if(!name.startsWith('product-model?'))throw Error('wrong endpoint');
  const method=options.method;window.calls.push({method,size:options.body?.size??0});
  if(method==='GET')return {data:await(await fetch('/demo-phone.glb')).blob(),error:null};
  if(role!=='owner')throw Error('unauthorized fixture write');
  if(window.failNext){const code=window.failNext;window.failNext=null;if(code==='malformed')return {data:{code:'unexpected'},error:null};return {data:null,error:{context:new Response(JSON.stringify({code}),{status:409,headers:{'Content-Type':'application/json'}})}}}
  if(method==='PUT'){if(!(options.body instanceof File)||!options.body.size)throw Error('missing file');present=true;stored=true;return {data:{code:'saved'},error:null};}
  if(method==='DELETE'){present=false;stored=false;return {data:{code:'removed'},error:null};}
  throw Error('unknown method');
 }}};
 createRoot(document.getElementById('root')).render(<main className="workspace" data-palette="green"><ProductModelPanel client={client} business="fixture-shop" product="fixture-product" name="Synthetic smartphone" barcode="12345678" lang="en" online={true}/></main>);
 `},bundle:true,minify:true,write:false,outdir:'unused',platform:'browser',format:'esm',jsx:'automatic',loader:{'.woff2':'dataurl','.svg':'dataurl','.png':'dataurl'},define:{'import.meta.env':'{}','process.env.NODE_ENV':'"production"'}});
 const files=new Map(bundle.outputFiles.map(f=>[f.path.split('/').pop(),{data:f.contents,type:f.path.endsWith('.css')?'text/css':'text/javascript'}]));files.set('demo-phone.glb',{data:await readFile('tests/fixtures/demo-phone.glb'),type:'model/gltf-binary'});
 // esbuild stdin CSS/JS may be named stdin.*; discover from emitted bundle rather than assume.
 const js=[...files.keys()].find(n=>n.endsWith('.js')),css=[...files.keys()].find(n=>n.endsWith('.css'));
 const server=createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname.slice(1);if(files.has(p)){const f=files.get(p);res.setHeader('Content-Type',f.type);res.end(f.data)}else if(!p){res.setHeader('Content-Type','text/html');res.end('<!doctype html><html data-tvx-palette="green" data-tvx-mode="light"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/'+css+'"><div id="root"></div><script type="module" src="/'+js+'"></script></html>')}else res.writeHead(404).end()});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});page.setDefaultTimeout(25000);const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>{const u=new URL(r.request().url());if(['data:','blob:'].includes(u.protocol)||u.hostname==='127.0.0.1')return r.continue();external.push(u.origin);return r.abort()});
 const origin='http://127.0.0.1:'+server.address().port+'/';await page.goto(origin);const panel=page.locator('.product-model-panel');const input=panel.locator('input[type=file]');await input.waitFor();assert.match(await panel.innerText(),/5\s*(?:MiB|MB)/i);assert.match(await panel.innerText(),/5\s*(?:models|slots)/i);
 const writes=()=>page.evaluate(()=>window.calls.filter(c=>c.method==='PUT'||c.method==='DELETE'));
 await input.setInputFiles({name:'broken.glb',mimeType:'model/gltf-binary',buffer:Buffer.from('invalid')});
 await panel.getByRole('alert').waitFor();assert.deepEqual(await writes(),[]);
 await input.setInputFiles('tests/fixtures/demo-phone.glb');const save=panel.getByRole('button',{name:'Save model',exact:true});await save.waitFor();await save.click();
 await panel.getByText('Model saved',{exact:true}).waitFor();await panel.locator('model-viewer').waitFor();
 assert.equal((await writes()).length,1);
 const shot=process.env.PRO3D_OWNER_SHOTS;if(shot){await mkdir(shot,{recursive:true});await page.waitForFunction(()=>document.querySelector('model-viewer')?.loaded===true);await page.screenshot({path:shot+'/plus-owner-390.png',fullPage:true})}
 await input.setInputFiles('tests/fixtures/demo-phone.glb');page.once('dialog',d=>d.accept());await panel.getByRole('button',{name:'Replace model',exact:true}).click();await panel.getByText('Model saved',{exact:true}).waitFor();assert.equal((await writes()).length,2);
 page.once('dialog',d=>d.accept());await panel.getByRole('button',{name:'Remove model',exact:true}).click();await panel.getByText('Model removed',{exact:true}).waitFor();assert.equal((await writes()).length,3);
 // Server-specific quota rejection and unknown confirmation must not claim success or auto-retry.
 await page.goto(origin+'?fail=capacity');await input.waitFor();await input.setInputFiles('tests/fixtures/demo-phone.glb');await save.click();await panel.getByRole('alert').waitFor();assert.equal(await panel.getByText('Model saved',{exact:true}).count(),0);assert.equal((await writes()).length,1);
 await page.goto(origin+'?fail=malformed');await input.waitFor();await input.setInputFiles('tests/fixtures/demo-phone.glb');await save.click();await panel.getByRole('alert').waitFor();assert.equal(await panel.getByText('Model saved',{exact:true}).count(),0);assert.equal((await writes()).length,1);
 await page.goto(origin+'?role=staff');await panel.locator('model-viewer').waitFor();assert.equal(await input.count(),0);assert.equal(await panel.getByRole('button',{name:'Remove model',exact:true}).count(),0);assert.deepEqual(await writes(),[]);
 await page.goto(origin+'?role=locked');await panel.locator('.product-model-fallback').filter({hasText:/PLUS.*PRO.*PREMIUM/}).waitFor();assert.equal(await input.count(),0);assert.equal(await panel.locator('model-viewer').count(),0);assert.deepEqual(await writes(),[]);
 for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
});

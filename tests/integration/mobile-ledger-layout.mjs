// Run: node tests/integration/mobile-ledger-layout.mjs [optional screenshot dir]
// No Supabase project, product account, or real customer data is used.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {build} from 'esbuild';
import {chromium} from 'playwright';
const {outputFiles}=await build({entryPoints:['tests/integration/fixtures/mobile-workspace.jsx'],bundle:true,minify:true,write:false,outdir:'unused',platform:'browser',format:'esm',jsx:'automatic',loader:{'.woff2':'dataurl','.svg':'dataurl','.png':'dataurl'},define:{'import.meta.env':'{}','process.env.NODE_ENV':'"production"'}});
const files=new Map(outputFiles.map(f=>[f.path.split('/').pop(),f.contents]));
const server=createServer((req,res)=>{const file=new URL(req.url,'http://localhost').pathname.slice(1);
 if(files.has(file)){res.setHeader('cache-control','public, max-age=3600');res.setHeader('content-type',file.endsWith('.js')?'text/javascript':'text/css');res.end(files.get(file));}
 else if(!file){res.setHeader('content-type','text/html;charset=utf-8');res.end('<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/mobile-workspace.css"><div id="root"></div><script type="module" src="/mobile-workspace.js"></script>');}
 else{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:320,height:780},hasTouch:true,isMobile:true});
 page.setDefaultTimeout(12000);
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Page error:',e.stack)});
 await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 const shots=process.argv[2]; if(shots)await mkdir(shots,{recursive:true});
 async function bounds(screen,width){
   const bad=await screen.evaluate(e=>[...e.querySelectorAll('button,summary,input,select,textarea,strong,article,label')].filter(x=>x.checkVisibility()&&x.getBoundingClientRect().width>0).map(x=>[x.tagName,x.className,x.getBoundingClientRect()]).filter(([, ,r])=>r.left<-.5||r.right>document.documentElement.clientWidth+.5).map(([tag,c])=>[tag,c]));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,'document overflow');assert.deepEqual(bad,[],'off-screen contents');
 }
 async function fontSize(scope,factor){
   await scope.evaluate((e,scale)=>{const nodes=[e,...e.querySelectorAll('*:not(svg):not(path)')].filter(n=>n instanceof HTMLElement);const sizes=nodes.map(n=>Number.parseFloat(getComputedStyle(n).fontSize));nodes.forEach((n,i)=>n.style.fontSize=(sizes[i]*scale)+'px')},factor);
 }
 for(const [width,scale,lang] of [[320,1,'uz'],[360,1,'ru'],[390,1,'uz'],[412,1,'ru'],[320,1.3,'ru'],[360,1.3,'uz'],[390,1.3,'ru'],[412,1.3,'uz'],[320,2,'uz'],[360,2,'ru']]){
   await page.setViewportSize({width,height:780});
   console.log('fixture',width,scale,lang);await page.goto('http://127.0.0.1:'+server.address().port+'/?lang='+lang+'&theme='+(width===360||width===412?'dark':'light'));
   async function open(name){await page.locator('.bottom-navigation button').last().click();await page.locator('dialog[open]').getByRole('button',{name,exact:true}).click();}
   await open(lang==='uz'?'Mijozlar':'Клиенты');
   const customers=page.locator('[data-screen="6"]');await customers.locator('article strong').first().waitFor();
   await customers.locator('.customer-profile summary').first().click();await customers.locator('.customer-balance').waitFor();
   if(scale!==1)await fontSize(customers,scale);
   await bounds(customers,width);
   const pair=await Promise.all([customers.getByRole('button',{name:lang==='uz'?'Filtrlar':'Фильтры',exact:true}).boundingBox(),customers.getByRole('button',{name:/XLSX/}).boundingBox()]);
   assert.ok(pair[1].x>=pair[0].x+pair[0].width+7||pair[1].y>=pair[0].y+pair[0].height+7,'customer filter/export have no separation');
   assert.ok((await customers.locator('.customer-profile summary').first().boundingBox()).height>=44,'customer profile touch target');
   if(shots&&width===390&&scale===1){await customers.locator('.customer-actions').scrollIntoViewIfNeeded();await page.screenshot({path:join(shots,'customers.png')});}
   await open(lang==='uz'?'Qarz daftari':'Долговая книга');
   const ledger=page.locator('[data-screen="15"]');const person=ledger.locator('.debt-person').first();await person.waitFor();
   if(scale!==1)await fontSize(ledger,scale);
   await bounds(ledger,width);
   const contrasts=await person.locator('.debt-identity strong,.debt-identity small,.debt-value strong,.debt-value small').evaluateAll(nodes=>{
     function luminance(rgb){const [r,g,b]=rgb.match(/[\d.]+/g).map(Number).slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;}
     return nodes.map(el=>{const fg=getComputedStyle(el).color;let bg='rgb(255,255,255)';for(let a=el;a;a=a.parentElement){const c=getComputedStyle(a).backgroundColor;if(c!=='rgba(0, 0, 0, 0)'&&c!=='transparent'){bg=c;break;}}const a=luminance(fg),b=luminance(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);});
   });
   assert.ok(contrasts.length===4&&Math.min(...contrasts)>=4.5,'ledger name, amount, date and status text contrast '+contrasts.join(','));
   const [id,value]=await Promise.all([person.locator('.debt-identity').boundingBox(),person.locator('.debt-value').boundingBox()]);
   assert.ok(id.width>=width*0.43&&value.y>=id.y+id.height-1,'debt identity squeezed beside amount');
   if(shots&&width===390&&scale===1){await person.scrollIntoViewIfNeeded();await page.screenshot({path:join(shots,'ledger.png')});}
   await person.click();const dialog=ledger.locator('dialog[open]');await dialog.locator('.debt-history li').waitFor();await bounds(dialog,width);
   await dialog.locator('.notice-title button').click();
   if(width===320&&scale===1){
     await page.locator('.app-bar .quick-add').click();
     await page.locator('dialog.shortcuts[open]').getByRole('button',{name:'Qarz yozish',exact:true}).click();
     await ledger.getByRole('dialog',{name:'Qarz qo‘shish',exact:true}).waitFor();
     await ledger.locator('dialog[open] .notice-title button').click();
   }
   await open(lang==='uz'?'Moliya':'Финансы');const finance=page.locator('[data-screen="12"]');await finance.locator('.expense-entry').waitFor();await finance.locator('.grid article strong').first().waitFor();
   if(scale!==1)await fontSize(finance,scale);await bounds(finance,width);
   const controls=await finance.locator('.expense-entry').locator('input, select, button').evaluateAll(list=>list.map(e=>e.getBoundingClientRect().height));
   assert.ok(controls.every(x=>x>=44),'expense touch targets');
   if(shots&&width===390&&scale===1){await finance.locator('.expense-entry').scrollIntoViewIfNeeded();await page.screenshot({path:join(shots,'finance.png')});}
   console.log('PASS',width+'px',scale+'x text',lang,'customers / ledger / debt dialog / finance');assert.deepEqual(errors,[]);
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}

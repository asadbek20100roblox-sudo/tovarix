// Run only against synthetic in-memory Workspace. No production login/API or records.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import ExcelJS from 'exceljs';
const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',c='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
test('receipt lookup on actual history screen: exact scope, invalid/retry, filters, export, clear',{timeout:120000},async t=>{
 const {outputFiles}=await build({entryPoints:['tests/integration/fixtures/receipt-search-workspace.jsx'],bundle:true,minify:true,write:false,outdir:'unused',platform:'browser',format:'esm',jsx:'automatic',loader:{'.woff2':'dataurl','.svg':'dataurl','.png':'dataurl'},define:{'import.meta.env':'{}','process.env.NODE_ENV':'"production"'}});
 const files=new Map(outputFiles.map(f=>[f.path.split('/').pop(),f.contents]));
 const server=createServer((req,res)=>{
  const file=new URL(req.url,'http://localhost').pathname.slice(1);
  if(files.has(file)){res.setHeader('content-type',file.endsWith('.js')?'text/javascript':'text/css');res.end(files.get(file));}
  else if(!file){res.setHeader('content-type','text/html;charset=utf-8');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/receipt-search-workspace.css"><div id="root"></div><script type="module" src="/receipt-search-workspace.js"></script>');}
  else res.writeHead(404).end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
 page.setDefaultTimeout(12000);
 const external=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const base='http://127.0.0.1:'+server.address().port;
 await page.route('**/*',r=>{if(new URL(r.request().url()).origin===base)return r.continue();external.push(r.request().url());return r.abort()});
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.copiedReceipt=value}}}));
 await page.goto(base+'/');
 await page.locator('.bottom-navigation').getByRole('button',{name:'Ещё',exact:true}).click();
 await page.locator('dialog[open]').getByRole('button',{name:'Продажи',exact:true}).click();
 const screen=page.locator('[data-screen="14"]');
 const lookup=screen.getByRole('textbox',{name:'Полный ID чека',exact:true});
 await lookup.waitFor();
 const listed=()=>screen.locator('.receipt-id-copy code').allTextContents();
 await screen.locator('.receipt-id-copy code').filter({hasText:a}).waitFor();
 await screen.locator('.receipt-id-copy code').filter({hasText:c}).waitFor();
 assert.equal((await listed()).includes(b),false);
 const exactRequests=()=>page.evaluate(()=>window.saleRequests.filter(r=>r.operations.some(op=>op[0]==='eq'&&op[1]==='id')));
 let prior=(await exactRequests()).length;
 await lookup.fill('bad-id');await screen.getByRole('button',{name:'Найти чек',exact:true}).click();
 await screen.getByText(/Введите полный ID чека/).waitFor();
 assert.equal((await exactRequests()).length,prior);
 assert.deepEqual((await listed()).sort(),[a,c]);
 await lookup.fill(a.toUpperCase());await lookup.press('Enter');
 await screen.locator('.receipt-id-copy code').filter({hasText:a}).waitFor();
 assert.deepEqual(await listed(),[a]);
 assert.equal((await exactRequests()).length,++prior);
 if(process.env.ESSENTIAL_SHOTS){await page.setViewportSize({width:390,height:844});await page.screenshot({path:process.env.ESSENTIAL_SHOTS+'/receipt-search-390.png',fullPage:true});}
 await screen.getByRole('button',{name:'Копировать ID чека',exact:true}).click();
 await screen.getByText('ID скопирован.',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.copiedReceipt),a);
 // Re-submitting the same ID must still produce a fresh exact request.
 await screen.getByRole('button',{name:'Найти чек',exact:true}).click();
 await screen.locator('.receipt-id-copy code').filter({hasText:a}).waitFor();
 assert.equal((await exactRequests()).length,++prior);

 await screen.getByRole('button',{name:'Фильтры',exact:true}).click();
 const filters=page.getByRole('dialog',{name:'Фильтры'});
 await filters.locator('input[name="from"]').fill('2026-12-27');
 await filters.locator('input[name="to"]').fill('2026-12-27');
 await filters.getByRole('button',{name:'Применить',exact:true}).click();
 await screen.getByText('Чек в этом филиале с выбранными фильтрами не найден.',{exact:true}).waitFor();
 assert.deepEqual(await listed(),[]);
 const filtered=(await exactRequests()).at(-1);
 assert.ok(filtered.operations.some(op=>op[0]==='gte'&&op[1]==='created_at'&&op[2]==='2026-12-27T00:00:00+05:00'));
 assert.ok(filtered.operations.some(op=>op[0]==='lt'&&op[1]==='created_at'&&op[2]==='2026-12-27T19:00:00.000Z'));
 await screen.getByRole('button',{name:/Фильтры/}).click();
 await filters.getByRole('button',{name:'Сбросить',exact:true}).click();
 await screen.locator('.receipt-id-copy code').filter({hasText:a}).waitFor();
 assert.deepEqual(await listed(),[a]);

 const pendingDownload=page.waitForEvent('download');
 await screen.getByRole('button',{name:'XLSX · Продажи',exact:true}).click();
 const download=await pendingDownload,book=new ExcelJS.Workbook();
 await book.xlsx.readFile(await download.path());
 const sheet=book.worksheets[0];
 assert.equal(sheet.rowCount,2);assert.equal(sheet.getCell('A2').value,a);
 const exportQuery=(await exactRequests()).at(-1);
 assert.doesNotMatch(exportQuery.columns,/items|cost|operator_id/);

 await lookup.fill(b);await screen.getByRole('button',{name:'Найти чек',exact:true}).click();
 await screen.getByText('Чек в этом филиале с выбранными фильтрами не найден.',{exact:true}).waitFor();
 assert.deepEqual(await listed(),[]);
 for(const call of await exactRequests()){
  assert.equal(call.limit,1);
  assert.deepEqual(call.operations.slice(0,2),[['eq','business_id','fixture-business'],['eq','store_id','fixture-branch']]);
  assert.equal(call.operations[2][0],'eq');assert.equal(call.operations[2][1],'id');
 }
 prior=(await exactRequests()).length;
 await screen.getByRole('button',{name:'Очистить ID',exact:true}).click();
 await screen.locator('.receipt-id-copy code').filter({hasText:c}).waitFor();
 assert.deepEqual((await listed()).sort(),[a,c]);assert.equal((await exactRequests()).length,prior);
 for(const width of [320,390,430,768]){
  await page.setViewportSize({width,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'receipt search overflow at '+width);
 }
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
});

// Actual PrinterSetup with synthetic authorized WebUSB and OS print APIs.
// No physical device, account, real sale, external API, or system print is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
const require=createRequire(import.meta.url);
const {build}=createRequire(require.resolve('vite/package.json'))('esbuild');
test('printer discovery is click-only; select exact authorized device, test receipt, detach and system fallback', {timeout:120000}, async t=>{
 const fixture=`
  import React,{useState} from 'react';
  import {createRoot} from 'react-dom/client';
  import {PrinterSetup} from './src/PrinterSetup.tsx';
  function Screen(){const [d,pair]=useState();return <main className="workspace light"><PrinterSetup scope="synthetic-printer" lang="ru" update={()=>{}} usbPrinter={d} onUsb={pair}/></main>}
  createRoot(document.querySelector('#root')).render(<Screen/>);`;
 const {outputFiles}=await build({stdin:{contents:fixture,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,format:'iife',platform:'browser',jsx:'automatic',define:{'process.env.NODE_ENV':'"development"'}});
 const css=(await Promise.all(['style.css','retail.css','printer-followup.css'].map(f=>readFile('src/'+f,'utf8')))).join('\n');
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(10000);
 const external=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{
  const url=new URL(r.request().url());
  if(url.origin!=='http://localhost'){external.push(url.origin);return r.abort()}
  if(url.pathname==='/fixture.html')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><div id="root"></div><script src="/fixture.js"></script>'});
  if(url.pathname==='/fixture.js')return r.fulfill({contentType:'application/javascript',body:Buffer.from(outputFiles[0].contents)});
  return r.abort();
 });
 await page.addInitScript(()=>{
  window.calls={reads:0,chooser:0,opened:[],closed:[],jobs:0,dialogs:0,writes:0};
  window.cancelChooser=false;window.failUsb=false;
  const listeners=new Set();
  function device(name,id,interfaceClass=7){
    const a={interfaceClass,interfaceProtocol:2,alternateSetting:0,endpoints:[{direction:'out',type:'bulk',endpointNumber:3}]};
    const cfg={configurationValue:1,interfaces:[{interfaceNumber:0,alternate:a,alternates:[a]}]};
    return {productName:name,vendorId:0x1234,productId:id,serialNumber:'DO-NOT-PERSIST-'+id,
      configurations:[cfg],opened:false,configuration:null,
      async open(){this.opened=true;window.calls.opened.push(id)},async selectConfiguration(){this.configuration=cfg},
      async claimInterface(){},async releaseInterface(){},async close(){this.opened=false;window.calls.closed.push(id)},
      async transferOut(n,data){window.calls.writes++;if(data[0]===27)window.calls.jobs++;return {status:'ok',bytesWritten:window.failUsb?0:data.length}}
    };
  }
  const first=device('Synthetic First',1),second=device('Synthetic Second',2),notPrinter=device('Synthetic HID',3,3);
  Object.defineProperty(navigator,'usb',{configurable:true,value:{
    async requestDevice(opts){window.calls.chooser++;if(opts.filters[0].classCode!==7)throw Error('unexpected filter');if(window.cancelChooser)throw new DOMException('cancel','NotFoundError');return first},
    async getDevices(){window.calls.reads++;return[first,second,notPrinter]},
    addEventListener(type,fn){if(type==='disconnect')listeners.add(fn)},
    removeEventListener(type,fn){if(type==='disconnect')listeners.delete(fn)}
  }});
  window.detach=id=>{const device=id===1?first:second;for(const fn of [...listeners])fn({device})};
  window.print=()=>{throw Error('unexpected current document print')};
  window.open=()=>{const doc=document.implementation.createHTMLDocument('mock print preview');return {document:doc,opener:null,print(){window.calls.dialogs++;window.testPage=doc.body.textContent}}};
 });
 await page.goto('http://localhost/fixture.html');
 const click=name=>page.getByRole('button',{name,exact:true}).click();
 const values=()=>page.evaluate(()=>window.calls);
 await page.getByRole('heading',{name:'Выбор принтера'}).waitFor();
 const shots=process.env.PRINTER_SHOTS;if(shots)await mkdir(shots,{recursive:true});const shot=async name=>{if(shots)await page.screenshot({path:shots+'/'+name+'.png',fullPage:true,animations:'disabled'})};
 assert.deepEqual(await values(),{reads:0,chooser:0,opened:[],closed:[],jobs:0,dialogs:0,writes:0});
 await click('Показать разрешённые USB-принтеры');
 const selector=page.getByRole('combobox',{name:'Выберите принтер'});
 await selector.waitFor();
 assert.equal(await selector.locator('option').count(),3);await shot('available-printers-390');
 assert.equal(await selector.locator('option').filter({hasText:'Synthetic HID'}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Подключить выбранный принтер'}).isDisabled(),true);
 await page.getByRole('searchbox',{name:'Поиск по названию'}).fill('second');
 assert.equal(await selector.locator('option').count(),2);
 await selector.selectOption('1');
 assert.deepEqual((await values()).opened,[]);
 await click('Подключить выбранный принтер');
 await page.getByRole('button',{name:'Отключить · Synthetic Second'}).waitFor();
 assert.deepEqual((await values()).opened,[2]);await shot('connected-printer-390');
 assert.equal((await values()).jobs,0);
 assert.equal((await values()).chooser,0);
 assert.deepEqual(await page.evaluate(()=>Object.entries(localStorage)),[['tvx.printer.transport.synthetic-printer','usb']]);
 await click('Тестовый USB-чек (без продажи)');
 await page.getByText('Данные теста отправлены по USB. Проверьте, вышел ли чек на бумаге.',{exact:true}).waitFor();
 assert.equal((await values()).jobs,1);assert.equal((await values()).dialogs,0);
 await page.evaluate(()=>window.detach(1));
 assert.equal(await page.getByRole('button',{name:'Отключить · Synthetic Second'}).count(),1);
 await page.evaluate(()=>window.detach(2));
 await page.getByText('USB-устройство отключено. Для повторного подключения выберите его вручную.',{exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Тестовый USB-чек (без продажи)'}).count(),0);
 assert.deepEqual((await values()).opened,[2]);
 assert.deepEqual((await values()).closed,[2]);

 // Remembering the method does not reconnect, and system printing is a distinct explicit action.
 await click('Выбрать системную печать');
 assert.equal(await page.evaluate(()=>localStorage.getItem('tvx.printer.transport.synthetic-printer')),'system');
 assert.equal((await values()).dialogs,0);
 await click('Выбрать системный принтер · тест');
 assert.equal((await values()).dialogs,1);
 assert.match(await page.evaluate(()=>window.testPage),/ТЕСТ · НЕФИСКАЛЬНЫЙ ЧЕК/);

 await page.evaluate(()=>{window.cancelChooser=true});
 await click('Подключить USB-принтер ESC/POS');
 await page.getByText('Принтер не выбран.',{exact:true}).waitFor();
 assert.deepEqual((await values()).opened,[2]);
 await page.evaluate(()=>{window.cancelChooser=false});
 await click('Подключить USB-принтер ESC/POS');
 await page.getByRole('button',{name:'Отключить · Synthetic First'}).waitFor();
 assert.deepEqual((await values()).opened,[2,1]);
 assert.equal((await values()).jobs,1);

 // On partial test transfer there is no retry or fallback dialog.
 await page.evaluate(()=>{window.failUsb=true});
 const writesBefore=(await values()).writes;
 await click('Тестовый USB-чек (без продажи)');
 await page.getByText(/Печать теста не подтверждена/).waitFor();
 assert.equal((await values()).writes,writesBefore+1);
 assert.equal((await values()).jobs,2);assert.equal((await values()).dialogs,1);
 assert.equal(await page.getByRole('button',{name:'Тестовый USB-чек (без продажи)'}).count(),0);
 await page.reload();
 await page.getByText(/Последний выбранный способ: USB-термопринтер/).waitFor();
 assert.deepEqual((await values()).opened,[]);
 assert.equal((await values()).chooser,0);assert.equal((await values()).reads,0);
 for(const width of [320,390,430,768]){
  await page.setViewportSize({width,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),true,'overflow at '+width+'px');
 }
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
});

// Synthetic checkout signal; actual receipt effect, setup UI, text renderer and WebUSB transport. No external API.
import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {build}=createRequire(require.resolve('vite/package.json'))('esbuild');
test('visible digital receipt + explicitly paired USB, no writes on history or failed checkout, no retry on loss', {timeout:120000}, async t=>{
 const fixture=`
  import React,{StrictMode,useRef,useState} from 'react';
  import {createRoot} from 'react-dom/client';
  import {PrinterSetup} from './src/PrinterSetup.tsx';
  import {useConfirmedReceipt} from './src/useConfirmedReceipt.ts';
  import {receiptBands,sendUsbReceipt} from './src/automatic-receipts.ts';
  function Screen(){
    const job=useRef(''),[n,save]=useState(0),[d,pair]=useState(),[id,show]=useState(''),[err,warn]=useState('');
    const output=useConfirmedReceipt(id,job,false,d?()=>sendUsbReceipt(d,receiptBands('Fiskal chek emas\\nҚайтим: 12 000 UZS',58)):null,warn);
    return <><PrinterSetup scope="synthetic-checkout" lang="uz" update={()=>{}} usbPrinter={d} onUsb={pair}/>
     <button onClick={()=>{const id='sale-'+(n+1);job.current=id;save(n+1);warn('');show(id)}}>Confirm</button>
     <button onClick={()=>show('historical')}>History</button><button onClick={()=>show('')}>Pending</button>
     <div style={{height:'150vh'}}/><section className="receipt" ref={output} tabIndex={-1}>{id}</section>
     <output data-test="saved">{n}</output><output data-test="failed">{err}</output></>;
  }createRoot(document.querySelector('#root')).render(<StrictMode><Screen/></StrictMode>);`;
 const {outputFiles}=await build({stdin:{contents:fixture,loader:'tsx',resolveDir:process.cwd()},
  bundle:true,write:false,format:'iife',platform:'browser',jsx:'automatic',
  define:{'process.env.NODE_ENV':'"development"'}});
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await page.route('**/fixture.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><div id="root"></div><script src="/fixture.js"></script>'}));
 await page.route('**/fixture.js',r=>r.fulfill({contentType:'application/javascript',body:Buffer.from(outputFiles[0].contents)}));
 await page.addInitScript(()=>{
  window.jobs=0;window.dialogs=0;window.failUsb=false;window.print=()=>{window.dialogs++};
  const a={interfaceClass:7,interfaceProtocol:2,alternateSetting:0,endpoints:[{direction:'out',type:'bulk',endpointNumber:3}]};
  const cfg={configurationValue:1,interfaces:[{interfaceNumber:0,alternate:a,alternates:[a]}]};
  const dev={productName:'Synthetic ESC/POS',configurations:[cfg],opened:false,configuration:null,
   async open(){this.opened=true},async selectConfiguration(){this.configuration=cfg},async claimInterface(){},async releaseInterface(){},async close(){this.opened=false},
   async transferOut(n,arr){if(arr[0]===27)window.jobs++;if(window.failUsb)throw Error('detached');return {status:'ok',bytesWritten:arr.length}}};
  Object.defineProperty(navigator,'usb',{configurable:true,value:{requestDevice:async()=>dev}});
 });
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost/fixture.html',{timeout:60000});
 const click=name=>page.getByRole('button',{name,exact:true}).click();
 await click('Pending');assert.equal(await page.evaluate(()=>window.jobs),0);
 await click('Confirm');await page.waitForFunction(()=>document.activeElement?.className==='receipt'&&document.activeElement?.textContent==='sale-1');
 assert.ok(await page.locator('.receipt').evaluate(el=>el.getBoundingClientRect().top<innerHeight));
 assert.deepEqual(await page.evaluate(()=>[window.jobs,window.dialogs]),[0,0]);
 await click('USB ESC/POS printerni ulash');await page.getByRole('button',{name:/Synthetic ESC/}).waitFor();
 await click('Confirm');await page.waitForFunction(()=>window.jobs===1);await click('History');
 await page.waitForTimeout(80);assert.equal(await page.evaluate(()=>window.jobs),1);
 await page.evaluate(()=>{window.failUsb=true});await click('Confirm');
 await page.waitForFunction(()=>document.querySelector('[data-test="failed"]')?.textContent==='sale-3');
 assert.equal(await page.locator('.receipt').innerText(),'sale-3');
 assert.equal(await page.locator('[data-test=saved]').innerText(),'3');
 assert.deepEqual(await page.evaluate(()=>[window.jobs,window.dialogs]),[2,0]);assert.deepEqual(errors,[]);
});

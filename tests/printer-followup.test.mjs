import test from 'node:test';
import assert from 'node:assert/strict';
import * as receipts from '../src/automatic-receipts.ts';

const endpoint={direction:'out',type:'bulk',endpointNumber:3};
function fakePrinter(overrides={}){
 const calls=[];
 const alt={interfaceClass:7,interfaceProtocol:2,alternateSetting:0,endpoints:[endpoint],...overrides};
 const config={configurationValue:1,interfaces:[{interfaceNumber:2,alternate:alt,alternates:[alt]}]};
 const d={productName:'Synthetic Printer',opened:false,configuration:null,configurations:[config],
  async open(){calls.push('open');d.opened=true},
  async selectConfiguration(){calls.push('config');d.configuration=config},
  async claimInterface(n){calls.push('claim'+n)},
  async releaseInterface(n){calls.push('release'+n)},
  async selectAlternateInterface(){calls.push('alternate')},
  async close(){calls.push('close');d.opened=false},
  async transferOut(n,bytes){calls.push(['transfer',n,bytes.length]);return {status:'ok',bytesWritten:bytes.length}}
 };
 return {d,calls};
}
function fakeUsb(devices){
 let chooser=0,reads=0;
 const listeners=new Set();
 return {async requestDevice(){chooser++;return devices[0]}, async getDevices(){reads++;return devices},
  addEventListener(type,fn){assert.equal(type,'disconnect');listeners.add(fn)},
  removeEventListener(type,fn){assert.equal(type,'disconnect');listeners.delete(fn)},
  detach(device){for(const fn of [...listeners])fn({device})},
  state:()=>({chooser,reads,listeners:listeners.size})
 };
}

test('explicit authorized-device list only returns compatible printer-class interfaces and never opens or writes',async()=>{
 assert.equal(typeof receipts.listAuthorizedPrinters,'function');
 const one=fakePrinter(),keyboard=fakePrinter({interfaceClass:3}),bad=fakePrinter({interfaceProtocol:3}),noOut=fakePrinter({endpoints:[{...endpoint,direction:'in'}]});
 const usb=fakeUsb([one.d,keyboard.d,bad.d,noOut.d]);
 assert.deepEqual(await receipts.listAuthorizedPrinters(usb),[one.d]);
 assert.deepEqual(usb.state(),{chooser:0,reads:1,listeners:0});
 for(const device of [one,keyboard,bad,noOut])assert.deepEqual(device.calls,[]);
});

test('explicit selected authorized printer opens only selected device, sends nothing until explicit action',async()=>{
 assert.equal(typeof receipts.connectUsbPrinter,'function');
 const first=fakePrinter(),second=fakePrinter(),usb=fakeUsb([first.d,second.d]);
 const printer=await receipts.connectUsbPrinter(usb,second.d);
 assert.deepEqual(first.calls,[]);
 assert.deepEqual(second.calls,['open','config','claim2']);
 assert.deepEqual(usb.state(),{chooser:0,reads:0,listeners:1});
 await printer.disconnect();
 assert.deepEqual(second.calls,['open','config','claim2','release2','close']);
 assert.equal(usb.state().listeners,0);
});

test('physical detach marks only exact selected device closed; never writes or reconnects',async()=>{
 assert.equal(typeof receipts.connectUsbPrinter,'function');
 const first=fakePrinter(),second=fakePrinter(),usb=fakeUsb([first.d,second.d]);
 const printer=await receipts.connectUsbPrinter(usb,second.d);
 let detached=0;printer.onDisconnect(()=>detached++);
 usb.detach(first.d);assert.equal(detached,0);
 usb.detach(second.d);assert.equal(detached,1);
 await assert.rejects(printer.send([Uint8Array.of(1,2)]));
 usb.detach(second.d);assert.equal(detached,1);
 await new Promise(r=>setImmediate(r));
 assert.deepEqual(usb.state(),{chooser:0,reads:0,listeners:0});
 assert.deepEqual(first.calls,[]);
 assert.deepEqual(second.calls,['open','config','claim2','release2','close']);
});

test('invalid or busy device never opens, no protocol fallback',async()=>{
 assert.equal(typeof receipts.connectUsbPrinter,'function');
 const invalid=fakePrinter({interfaceClass:3}),busy=fakePrinter();busy.d.opened=true;
 const usb=fakeUsb([invalid.d,busy.d]);
 await assert.rejects(receipts.connectUsbPrinter(usb,invalid.d),/incompatible/);
 await assert.rejects(receipts.connectUsbPrinter(usb,busy.d),/busy/);
 assert.deepEqual(invalid.calls,[]);assert.deepEqual(busy.calls,[]);
});

test('remembered printer method stores only scoped non-secret preference, never model or serial',()=>{
 assert.equal(typeof receipts.readPrinterTransport,'function');
 assert.equal(typeof receipts.rememberPrinterTransport,'function');
 const data=new Map();const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 assert.equal(receipts.readPrinterTransport('shopA',storage),undefined);
 receipts.rememberPrinterTransport('shopA','usb',storage);
 receipts.rememberPrinterTransport('shopB','system',storage);
 assert.equal(receipts.readPrinterTransport('shopA',storage),'usb');
 assert.equal(receipts.readPrinterTransport('shopB',storage),'system');
 assert.deepEqual([...data.values()],['usb','system']);
 data.set('tvx.printer.transport.shopA','invalid');
 assert.equal(receipts.readPrinterTransport('shopA',storage),undefined);
});

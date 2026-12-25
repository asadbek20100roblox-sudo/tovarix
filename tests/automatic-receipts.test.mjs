import test from 'node:test';
import assert from 'node:assert/strict';
import { pairUsbPrinter, sendUsbReceipt, rasterBand, wrapLines, printConfirmedReceipt } from '../src/automatic-receipts.ts';
const alt={interfaceClass:7,interfaceProtocol:2,alternateSetting:0,endpoints:[{direction:'out',type:'bulk',endpointNumber:3}]};
function device(changes={}) {
 const calls=[],config={configurationValue:1,interfaces:[{interfaceNumber:2,alternate:alt,alternates:[alt]}]};
 const d={opened:false,configuration:null,configurations:[config],async open(){calls.push('open');d.opened=true},async selectConfiguration(){d.configuration=config},async claimInterface(n){calls.push('claim'+n)},async selectAlternateInterface(){},async releaseInterface(n){calls.push('release'+n)},async close(){calls.push('close');d.opened=false},async transferOut(n,data){calls.push([n,[...data]]);return {status:'ok',bytesWritten:data.length}},...changes};
 return {calls,d};
}
test('pairing requires an explicitly chosen USB printer-class bulk OUT interface; no data sent',async()=>{
 const {d,calls}=device();let filters;
 const printer=await pairUsbPrinter({async requestDevice(opts){filters=opts.filters;return d}});
 assert.equal(d.opened,true,'pair keeps the authorized device open');await printer.disconnect();
 assert.deepEqual(filters,[{classCode:7}]);assert.deepEqual(calls,['open','claim2','release2','close']);
 const bad=device({configurations:[{configurationValue:1,interfaces:[{interfaceNumber:0,alternates:[{...alt,interfaceClass:3}]}]}]}).d;
 await assert.rejects(pairUsbPrinter({requestDevice:async()=>bad}));assert.equal(bad.opened,false);
});
test('sends each raster command once and releases device on partial failure; never retries',async()=>{
 const {d,calls}=device();const printer=await pairUsbPrinter({requestDevice:async()=>d});await sendUsbReceipt(printer,[Uint8Array.of(1,2),Uint8Array.of(3)]);assert.deepEqual(calls,['open','claim2',[3,[1,2]],[3,[3]]]);
 let times=0;d.transferOut=async()=>{times++;return {status:'ok',bytesWritten:0}};
 await assert.rejects(sendUsbReceipt(printer,[Uint8Array.of(1,2)]));assert.equal(times,1);assert.equal(d.opened,false);
 await assert.rejects(sendUsbReceipt(printer,[Uint8Array.of(1,2)]));assert.equal(times,1);
});
test('only foreground fresh receipt dispatch; no silent fallback dialog or duplicate writes on uncertain printing',async()=>{
 let dialogs=0,sends=0;const dialog=()=>{dialogs++},direct=async()=>{sends++};
 assert.equal(await printConfirmedReceipt(false,true,direct,dialog),'digital');
 assert.equal(await printConfirmedReceipt(true,false,null,dialog),'digital');
 assert.equal(await printConfirmedReceipt(true,true,direct,dialog),'sent');
 assert.equal(await printConfirmedReceipt(true,true,async()=>{throw Error('detached')},dialog),'failed');
 assert.equal(dialogs,0);assert.equal(sends,1);
 assert.equal(await printConfirmedReceipt(true,true,null,dialog),'dialog');assert.equal(dialogs,1);
 assert.equal(await printConfirmedReceipt(true,true,null,()=>{throw Error()}),'failed');
});
test('raster uses correct bit order and line breaks for Unicode, long IDs and narrow paper',()=>{
 assert.deepEqual([...rasterBand(Uint8ClampedArray.from([0,255,0,255,255,255,255,0].flatMap(x=>[x,x,x,255])),8,1)],[29,118,48,0,1,0,1,0,161]);
 assert.deepEqual(wrapLines('Жами\nABCDEF\n',3,s=>[...s].length),['Жам','и','ABC','DEF','']);
});

// Only cashier-selected, printer-class ESC/POS devices. No background enumeration,
// drawer pulse, cutting, vendor-specific probing, or fiscal commands.
type Endpoint={direction:string;type:string;endpointNumber:number};
type Alternate={interfaceClass:number;interfaceProtocol:number;alternateSetting:number;endpoints:Endpoint[]};
type Config={configurationValue:number;interfaces:{interfaceNumber:number;alternate:Alternate;alternates:Alternate[]}[]};
export type UsbDevice={
  opened:boolean;productName?:string;vendorId?:number;productId?:number;configuration:Config|null;configurations:Config[];
  open():Promise<void>;close():Promise<void>;selectConfiguration(n:number):Promise<void>;
  claimInterface(n:number):Promise<void>;releaseInterface(n:number):Promise<void>;selectAlternateInterface(n:number,alt:number):Promise<void>;
  transferOut(n:number,bytes:Uint8Array):Promise<{status:string;bytesWritten:number}>;
};
type DisconnectEvent={device:UsbDevice};
export type PrinterUsb={
  requestDevice(options:{filters:{classCode:number}[]}):Promise<UsbDevice>;
  getDevices?():Promise<UsbDevice[]>;
  addEventListener?(type:'disconnect',listener:(event:DisconnectEvent)=>void):void;
  removeEventListener?(type:'disconnect',listener:(event:DisconnectEvent)=>void):void;
};
export function browserPrinterUsb(){
  if(typeof navigator==='undefined')return undefined;
  const usb=(navigator as Navigator & {usb?:PrinterUsb}).usb;
  return typeof usb?.requestDevice==='function'?usb:undefined;
}
export type ReceiptDevice={
  productName?:string;disconnect():Promise<void>;send(bands:Iterable<Uint8Array>):Promise<void>;
  onDisconnect?:(listener:()=>void)=>()=>void;
};
function findPrinterEndpoint(device:UsbDevice){
  for(const config of device.configurations??[])for(const iface of config.interfaces)for(const alternate of iface.alternates){
    const endpoint=alternate.endpoints.find(e=>e.direction==='out'&&e.type==='bulk');
    if(alternate.interfaceClass===7&&[1,2].includes(alternate.interfaceProtocol)&&endpoint)return {config,iface,alternate,endpoint};
  }
  return undefined;
}
// Call only from the cashier's explicit list/refresh action. WebUSB exposes only
// previously authorized, currently connected devices; never request permission here.
export async function listAuthorizedPrinters(usb:PrinterUsb):Promise<UsbDevice[]>{
  if(!usb.getDevices)return [];
  const devices=await usb.getDevices();
  return devices.filter(device=>!!findPrinterEndpoint(device));
}
export async function pairUsbPrinter(usb:PrinterUsb):Promise<ReceiptDevice>{
  const device=await usb.requestDevice({filters:[{classCode:7}]});
  return connectUsbPrinter(usb,device);
}
// Connect an exact device selected from the browser chooser or authorized list.
// Browser permission is authoritative and may require an OS prompt even for known devices.
export async function connectUsbPrinter(usb:PrinterUsb,device:UsbDevice):Promise<ReceiptDevice>{
  if(device.opened)throw Error('printer busy');
  const target=findPrinterEndpoint(device);
  if(!target)throw Error('incompatible USB printer');
  const {config,iface,alternate,endpoint}=target;
  let claimed:number|undefined,closed=false,writing=false,listening=false;
  const listeners=new Set<()=>void>();
  const disconnect=async()=>{
    if(closed)return;
    closed=true;listeners.clear();
    if(listening)usb.removeEventListener?.('disconnect',detached);
    if(claimed!==undefined)await device.releaseInterface(claimed).catch(()=>{});
    if(device.opened)await device.close().catch(()=>{});
  };
  const detached=(event:DisconnectEvent)=>{
    if(closed||event.device!==device)return;
    const callbacks=[...listeners];
    void disconnect();
    for(const callback of callbacks)callback();
  };
  try{
    await device.open();
    if(device.configuration?.configurationValue!==config.configurationValue)await device.selectConfiguration(config.configurationValue);
    await device.claimInterface(iface.interfaceNumber);claimed=iface.interfaceNumber;
    const current=device.configuration?.interfaces.find(i=>i.interfaceNumber===iface.interfaceNumber)?.alternate;
    if(current?.alternateSetting!==alternate.alternateSetting)await device.selectAlternateInterface(iface.interfaceNumber,alternate.alternateSetting);
    usb.addEventListener?.('disconnect',detached);
    listening=!!usb.addEventListener;
    return {productName:device.productName,disconnect,onDisconnect(listener){
      if(closed){listener();return ()=>{}}
      listeners.add(listener);return ()=>{listeners.delete(listener)};
    },async send(bands){
      if(closed||writing||!device.opened)throw Error('USB unavailable or busy');
      writing=true;
      try{
        for(const bytes of bands){
          if(closed||!device.opened)throw Error('USB unavailable');
          const result=await device.transferOut(endpoint.endpointNumber,bytes);
          if(result.status!=='ok'||result.bytesWritten!==bytes.length)throw Error('incomplete printer transfer');
        }
      }catch(error){await disconnect();throw error}finally{writing=false}
    }};
  }catch(error){await disconnect();throw error}
}

export type PrinterTransport='usb'|'system';
type PrinterPreferenceStorage=Pick<Storage,'getItem'|'setItem'>;
const preferenceKey=(scope:string)=>'tvx.printer.transport.'+scope;
// Preference is an informational last choice only. No device ids or serials are
// written, no automatic reconnect and no hidden print or permission prompt.
export function readPrinterTransport(scope:string,storage?:PrinterPreferenceStorage):PrinterTransport|undefined{
  try{const value=(storage??localStorage).getItem(preferenceKey(scope));return value==='usb'||value==='system'?value:undefined}catch{return undefined}
}
export function rememberPrinterTransport(scope:string,transport:PrinterTransport,storage?:PrinterPreferenceStorage){
  try{if(transport==='usb'||transport==='system')(storage??localStorage).setItem(preferenceKey(scope),transport)}catch{/* optional local preference */}
}
export function sendUsbReceipt(printer:ReceiptDevice,bands:Iterable<Uint8Array>){return printer.send(bands)}
export async function printConfirmedReceipt(visible:boolean,systemAuto:boolean,direct:(()=>Promise<void>)|null,dialog:()=>void){
  if(!visible)return 'digital' as const;
  try{
    if(direct){await direct();return 'sent' as const}
    if(systemAuto){dialog();return 'dialog' as const}
  }catch{return 'failed' as const}
  return 'digital' as const;
}
// Wrap using actual font metrics; even a continuous barcode/name stays inside the paper.
export function wrapLines(text:string,width:number,measure:(s:string)=>number){
  const lines:string[]=[];
  for(const raw of text.split('\n')){
    let line='';
    for(const ch of raw){
      if(line&&measure(line+ch)>width){lines.push(line);line=''}
      line+=ch;
    }
    lines.push(line);
  }
  return lines;
}
export function rasterBand(rgba:Uint8ClampedArray,width:number,height:number):Uint8Array{
  const stride=Math.ceil(width/8),out=new Uint8Array(8+stride*height);
  out.set([29,118,48,0,stride&255,stride>>8,height&255,height>>8]);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4;
    if(rgba[i+3]>127 && rgba[i]<160)out[8+y*stride+(x>>3)]|=128>>(x&7);
  }
  return out;
}
// Rendering Unicode as monochrome pixels avoids ESC/POS code-page differences and prevents text from becoming commands.
export function* receiptBands(text:string,mm:58|80):Generator<Uint8Array>{
  const canvas=document.createElement('canvas');
  canvas.width=mm===58?384:576;canvas.height=112; // four 28-dot rows; never allocate one huge receipt bitmap
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw Error('canvas unavailable');
  ctx.font='20px sans-serif';ctx.textBaseline='top';ctx.direction='ltr';
  const lines=wrapLines(text,canvas.width-20,s=>ctx.measureText(s).width);
  yield Uint8Array.of(27,64);
  for(let k=0;k<lines.length;k+=4){
    const block=lines.slice(k,k+4),height=block.length*28;
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,height);ctx.fillStyle='#000';
    block.forEach((line,i)=>ctx.fillText(line,10,i*28+1));
    yield rasterBand(ctx.getImageData(0,0,canvas.width,height).data,canvas.width,height);
  }
  yield Uint8Array.of(10,10,10);
}

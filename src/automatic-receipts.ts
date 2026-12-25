// Only a cashier-selected, printer-class ESC/POS device. No enumeration, drawer pulse, cutting or fiscal commands.
type Endpoint={direction:string;type:string;endpointNumber:number};
type Alternate={interfaceClass:number;interfaceProtocol:number;alternateSetting:number;endpoints:Endpoint[]};
type Config={configurationValue:number;interfaces:{interfaceNumber:number;alternate:Alternate;alternates:Alternate[]}[]};
type UsbDevice={
  opened:boolean;productName?:string;configuration:Config|null;configurations:Config[];
  open():Promise<void>;close():Promise<void>;selectConfiguration(n:number):Promise<void>;
  claimInterface(n:number):Promise<void>;releaseInterface(n:number):Promise<void>;selectAlternateInterface(n:number,alt:number):Promise<void>;
  transferOut(n:number,bytes:Uint8Array):Promise<{status:string;bytesWritten:number}>;
};
export type PrinterUsb={requestDevice(options:{filters:{classCode:number}[]}):Promise<UsbDevice>};
export function browserPrinterUsb(){return (navigator as Navigator & {usb?:PrinterUsb}).usb;}
export type ReceiptDevice={
  productName?:string;disconnect():Promise<void>;send(bands:Iterable<Uint8Array>):Promise<void>;
};
export async function pairUsbPrinter(usb:PrinterUsb):Promise<ReceiptDevice>{
  const device=await usb.requestDevice({filters:[{classCode:7}]});
  if(device.opened)throw Error('printer busy');
  await device.open();
  let claimed:number|undefined,closed=false,writing=false;
  const disconnect=async()=>{
    if(closed)return;
    closed=true;
    if(claimed!==undefined)await device.releaseInterface(claimed).catch(()=>{});
    await device.close().catch(()=>{});
  };
  try{
    for(const c of device.configurations)for(const iface of c.interfaces)for(const a of iface.alternates){
      const endpoint=a.endpoints.find(e=>e.direction==='out'&&e.type==='bulk');
      if(a.interfaceClass!==7||![1,2].includes(a.interfaceProtocol)||!endpoint)continue;
      if(device.configuration?.configurationValue!==c.configurationValue)await device.selectConfiguration(c.configurationValue);
      await device.claimInterface(iface.interfaceNumber);claimed=iface.interfaceNumber;
      const current=device.configuration?.interfaces.find(i=>i.interfaceNumber===iface.interfaceNumber)?.alternate;
      if(current?.alternateSetting!==a.alternateSetting)await device.selectAlternateInterface(iface.interfaceNumber,a.alternateSetting);
      return {productName:device.productName,disconnect,async send(bands){
        if(closed||writing)throw Error('USB unavailable or busy');
        writing=true;
        try{
          for(const bytes of bands){
            const result=await device.transferOut(endpoint.endpointNumber,bytes);
            if(result.status!=='ok'||result.bytesWritten!==bytes.length)throw Error('incomplete printer transfer');
          }
        }catch(error){await disconnect();throw error}finally{writing=false}
      }};
    }
    throw Error('incompatible USB printer');
  }catch(error){await disconnect();throw error}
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

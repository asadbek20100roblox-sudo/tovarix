import {useState} from 'react';
import type {Language} from './labels';
import {scaleKg} from './retail105';

type Port={open:(config:{baudRate:number})=>Promise<void>;close:()=>Promise<void>;readable:ReadableStream<Uint8Array>};
export function SerialScale({lang,authorize}:{lang:Language;authorize:()=>Promise<boolean>}){
 const [value,set]=useState(''),[busy,lock]=useState(false);
 const serial=(navigator as Navigator&{serial?:{requestPort:()=>Promise<Port>}}).serial;
 const t={uz:['Tarozini tekshirish','Mos emas yoki vazn barqaror emas'],ru:['Проверить весы','Нет стабильного веса или устройство несовместимо'],en:['Test scale','No stable reading or incompatible device']}[lang];
 if(!serial)return null;
 async function read(){
  lock(true);set('');
  try{
   const port=await serial!.requestPort();
   if(!await authorize())throw Error();
   await port.open({baudRate:9600});
   try{
    const reader=port.readable.getReader();
    const timeout=setTimeout(()=>void reader.cancel().catch(()=>{}),5000);
    try{
     let data='';
     while(data.length<4096){
      const chunk=await reader.read();
      if(chunk.done)break;
      data+=new TextDecoder().decode(chunk.value);
      const kg=data.split(/[\r\n]+/).slice(0,-1).map(scaleKg).find(Boolean);
      if(kg){set(kg+' kg');return}
     }
     throw Error();
    }finally{clearTimeout(timeout);reader.releaseLock()}
   }finally{await port.close()}
  }catch{set(t[1])}finally{lock(false)}
 }
 return <div><button disabled={busy} onClick={()=>void read()}>{t[0]} · ST,GS · 9600</button><output>{value}</output></div>
}

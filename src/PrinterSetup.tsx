import {useState} from 'react';
import type {Language} from './labels';
import {defaults,type PrintOptions} from './retail105';
import {HardwareDiagnostics} from './HardwareDiagnostics';
const copy={
 uz:['Uskunalar va chek','Manzil','Telefon','Logotip','Tasdiqlangan savdodan so‘ng chop etish oynasini ochish','Saqlash','Shu qurilmada saqlandi','Fayl yoki xotirani tekshiring','USB / Bluetooth skaner · klaviatura rejimi. Wi-Fi yoki USB printer · tizim orqali. Kassa tortmasi uchun mos drayver kerak.','Olib tashlash'],
 ru:['Оборудование и чек','Адрес','Телефон','Логотип','Открывать печать после подтверждённой продажи','Сохранить','Сохранено на этом устройстве','Проверьте файл или доступ к памяти','USB / Bluetooth-сканер в режиме клавиатуры. Wi-Fi или USB-принтер через систему. Для ящика нужен совместимый драйвер.','Убрать'],
 en:['Hardware and receipts','Address','Phone','Logo','Open print dialog after confirmed checkout','Save','Saved on this device','Check file or local storage','USB / Bluetooth keyboard scanners. Wi-Fi or USB printers via the system dialog. Cash drawer requires a compatible driver.','Remove']
};
export function PrinterSetup({scope,lang,value=defaults,update}:{scope:string;lang:Language;value?:PrintOptions;update:(v:PrintOptions)=>void}){
 const [draft,set]=useState(value),[msg,report]=useState(''),[busy,lock]=useState(false);
 const t=copy[lang];
 async function logo(file:File){
  lock(true);
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>3000000)throw Error();
   const bitmap=await createImageBitmap(file);
   try{
    const c=document.createElement('canvas'),ratio=Math.min(1,280/bitmap.width,140/bitmap.height);
    c.width=Math.max(1,Math.round(bitmap.width*ratio));c.height=Math.max(1,Math.round(bitmap.height*ratio));
    c.getContext('2d')!.drawImage(bitmap,0,0,c.width,c.height);
    set(o=>({...o,logo:c.toDataURL()}));report('');
   }finally{bitmap.close()}
  }catch{report(t[7])}finally{lock(false)}
 }
 return <section className="print-setup"><h3>{t[0]}</h3>
 <p>{t[8]}</p>
 <label>{t[1]}<input maxLength={160} value={draft.address} onChange={e=>set({...draft,address:e.target.value})}/></label>
 <label>{t[2]}<input type="tel" maxLength={32} value={draft.phone} onChange={e=>set({...draft,phone:e.target.value})}/></label>
 <label>{t[3]}<input type="file" disabled={busy} accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void logo(f);e.target.value=''}}/></label>
 {draft.logo&&<div><img className="slip-logo" alt={t[3]} src={draft.logo}/><button onClick={()=>set({...draft,logo:''})}>{t[9]}</button></div>}
 <select aria-label={t[0]+" · mm"} value={draft.width} onChange={e=>set({...draft,width:Number(e.target.value) as 58|80})}><option value={58}>58 mm</option><option value={80}>80 mm</option></select>
 <label><input type="checkbox" checked={draft.auto} onChange={e=>set({...draft,auto:e.target.checked})}/> {t[4]}</label>
 <button disabled={busy} className="primary-button" onClick={()=>{
  try{localStorage.setItem('tvx.print.'+scope,JSON.stringify(draft));update(draft);report(t[6])}catch{report(t[7])}
 }}>{t[5]}</button>
 {msg&&<output>{msg}</output>}
 <HardwareDiagnostics key={draft.width} lang={lang} paper={draft.width}/>
 </section>
}

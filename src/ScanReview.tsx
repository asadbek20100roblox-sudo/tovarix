import {useEffect,useRef,useState} from 'react';
import {ScanLine} from 'lucide-react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
import {attachment} from './ai-image';
import {modeNames,getSmartAccess,liveTools,allowance,type Access} from './SmartAI';
import {milli,unitName,units} from './units';
import {saleTotal} from './commerce';
import {validCode,detectedFormat} from './barcode-lookup';

type Product={id:string;name:string;attributes?:Record<string,string>};
export type ScanProduct={name:string;unit:string;brand:string;category:string;barcode:string};
export type PurchaseLine={product_id:string;quantity:number;total:number};
type Row={name:string;quantity:string;cost:string;product_id:string};
type Props={autoOpen?:boolean;lang:Language;products:Product[];client?:SupabaseClient;business?:string;sample?:boolean;
 onProduct?:(p:ScanProduct)=>void;onInvoice?:(rows:PurchaseLine[])=>void};
const copy={
 uz:['Nomi','Brend','Kategoriya','Birlik','Shtrix-kod','Miqdor','Tannarx / birlik','Tekshirib, qoralamaga o‘tkazish','Bekor qilish','Ma’lumotlarni tekshiring','Rasmni o‘qib bo‘lmadi','Avval shaxsiy ma’lumotlarni yoping. Surat Gemini xizmatiga yuboriladi.','Namunani ko‘rish','Qoralama tayyor. Saqlashdan oldin tekshiring.','AI limiti tugadi','AI vaqtincha mavjud emas','Yuborish','Katalogdan tanlang'],
 ru:['Название','Бренд','Категория','Единица','Штрихкод','Количество','Закупка за единицу','Проверить и перенести в черновик','Отмена','Проверьте данные','Не удалось прочитать фото','Скройте личные данные. Фото будет отправлено в Gemini.','Посмотреть пример','Черновик готов. Проверьте перед сохранением.','Лимит AI исчерпан','AI временно недоступен','Отправить','Выберите из каталога'],
 en:['Name','Brand','Category','Unit','Barcode','Quantity','Unit cost','Review and use draft','Cancel','Check the values','Unreadable photo','Hide personal details first. The photo will be sent to Gemini.','View example','Draft ready. Check before saving.','AI limit reached','AI temporarily unavailable','Send','Choose from catalog']
};
export function ScanReview({autoOpen,client,business,products,lang,onProduct,onInvoice,sample}:Props){
 const kind=onProduct?'product':'invoice',t=copy[lang];
 const [access,set]=useState<Access>(),[file,pick]=useState<File>(),[busy,lock]=useState(false),[status,notice]=useState('');
 const [product,edit]=useState<ScanProduct>(),[rows,change]=useState<Row[]>([]);
 const sending=useRef(false);
 const section=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{
  if(autoOpen&&section.current){section.current.open=true;section.current.scrollIntoView({block:'center'})}
 },[autoOpen,access?.enabled]);
 useEffect(()=>{
  if(!client||!business)return;
  let active=true;
  void getSmartAccess(client,business).then(r=>{if(active&&!r.error)set(r.data)});
  return ()=>{active=false};
 },[client,business]);
 if(!sample&&!product&&!rows.length&&(!access?.enabled||!access.features?.includes(kind)))return autoOpen?<p role="status">{t[15]} · PRO+</p>:null;
 function clear(){edit(undefined);change([]);pick(undefined);notice('')}
 async function scan(){
  if(sending.current)return;
  sending.current=true;lock(true);notice('');
  try{
   if(sample){
    if(onProduct)edit({name:'Olma',unit:'kg',brand:'DEMO',category:'Meva',barcode:''});
    else change(products.slice(0,2).map(p=>({name:p.name,product_id:p.id,quantity:'5',cost:'5000'})));
    return;
   }
   if(!client||!business||!file)return;
   const image=await attachment(file);
   const result=await client.functions.invoke(liveTools?'tovarix-smart-tools':'tovarix-ai',{body:{business,feature:kind,requestId:crypto.randomUUID(),language:lang,question:modeNames[lang][kind],image}});
   if(result.error){
    const code=result.error.context?.status;
    notice(t[code===429?14:code===422?10:15]);return;
   }
   const value=result.data.extracted;
   if(onProduct)edit(value);
   else change(value.rows.map((r:Row)=>{
    const matches=products.filter(p=>p.name.trim().toLowerCase()===r.name.trim().toLowerCase());
    return {...r,product_id:matches.length===1?matches[0].id:''};
   }));
   pick(undefined);
  }catch{notice(t[10])}
  finally{
   if(client&&business)void getSmartAccess(client,business).then(r=>{if(!r.error)set(r.data)});
   if(liveTools)window.dispatchEvent(new Event('tvx-ai-refresh'));
   sending.current=false;lock(false);
  }
 }
 function accept(){
  try{
   if(product&&onProduct){
    const code=product.barcode.trim();
    if(!product.name.trim()||!product.unit||(code&&(!validCode(code,detectedFormat(code))||(/^([0-9]{8}|[0-9]{12,13})$/.test(code)&&detectedFormat(code)==='code128'))))throw Error();
    onProduct({...product,name:product.name.trim(),barcode:code});
   }else if(onInvoice&&rows.length){
    if(new Set(rows.map(r=>r.product_id)).size!==rows.length)throw Error();
    const draft=rows.map(r=>{
     const p=products.find(p=>p.id===r.product_id);
     const qty=milli(r.quantity),price=Number(r.cost);
     if(!p||!qty||(!units.find(u=>u.id===unitName(p.attributes?.unit))?.digits&&qty%1000n!==0n)||!Number.isSafeInteger(price)||price<=0||price>1e12)throw Error();
     const quantity=Number(qty)/1000;
     return {product_id:p.id,quantity,total:saleTotal([{price,quantity}],0)};
    });
    if(!Number.isSafeInteger(draft.reduce((a,b)=>a+b.total,0)))throw Error();
    onInvoice(draft);
   }
   clear();notice(t[13]);
  }catch{notice(t[9])}
 }
 return <details ref={section} data-update-blocked={busy||!!file||!!product||!!rows.length} className="scan-review"><summary><ScanLine size={18}/>{modeNames[lang][kind]} {sample?'· DEMO':''}</summary>
 {access&&<small>{allowance(lang,access)}</small>}
 {!product&&!rows.length&&<>
 {!sample&&<><p>{t[11]}</p><input type="file" aria-label={modeNames[lang][kind]} accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>pick(e.target.files?.[0])}/></>}
 <button type="button" disabled={busy||(!sample&&(!file||!access?.remaining))} onClick={()=>void scan()}>{t[sample?12:16]}</button>
 {busy&&<progress/>}</>}
 {product&&(['name','brand','category','unit','barcode'] as const).map((k,i)=><label key={k}>{t[i]}
 {k==='unit'?<select value={product.unit} onChange={e=>edit({...product,unit:e.target.value})}><option value="">—</option>{units.map(u=><option key={u.id}>{u.id}</option>)}</select>:
 <input value={product[k]} maxLength={120} onChange={e=>edit({...product,[k]:e.target.value})}/>}</label>)}
 {rows.map((r,i)=><fieldset key={i}><legend>{r.name}</legend>
 <select aria-label={t[17]} value={r.product_id} onChange={e=>change(rows.map(x=>x===r?{...x,product_id:e.target.value}:x))}><option value="">{t[17]}</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} · {unitName(p.attributes?.unit)}</option>)}</select>
 {(['quantity','cost'] as const).map((k,n)=><label key={k}>{t[5+n]}<input inputMode="decimal" value={r[k]} onChange={e=>change(rows.map(x=>x===r?{...x,[k]:e.target.value}:x))}/></label>)}
 <button type="button" onClick={()=>change(rows.filter(x=>x!==r))}>− {r.name}</button>
 </fieldset>)}
 {(product||!!rows.length)&&<div className="controls"><button type="button" className="primary-button" onClick={accept}>{t[7]}</button><button type="button" onClick={clear}>{t[8]}</button></div>}
 {status&&<p role="status">{status}</p>}
 </details>
}

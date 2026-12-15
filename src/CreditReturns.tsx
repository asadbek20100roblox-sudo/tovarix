import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';

type Line={product_id:string;name:string;quantity:number;weighted?:boolean;partial_returnable?:boolean};
type Returned={product_id:string;quantity:number};
const copy={
 uz:['Qarz savdosini qaytarish','To‘liq qaytarish','Qisman qaytarish','Miqdor','Sabab','Qaytarish usuli','Naqd','Karta','O‘tkazma','Tasdiqlash','Operatsiya serverda tasdiqlandi. Qoldiq va qarz yangilandi.','Operatsiya tasdiqlanmadi. Shu so‘rovni qayta yuboring.','Internetga ulaning.','Qayta yuborish','Bekor qilish','Natija noma’lum. Qayta yuborishda shu operatsiya ishlatiladi.'],
 ru:['Возврат кредитной продажи','Полный возврат','Частичный возврат','Количество','Причина','Способ возврата','Наличные','Карта','Перевод','Подтвердить','Сервер подтвердил операцию. Остатки и долг обновлены.','Операция не подтверждена. Повторите этот запрос.','Подключитесь к интернету.','Повторить','Отмена','Результат неизвестен. Повтор использует ту же операцию.'],
 en:['Credit sale return','Full return','Partial return','Quantity','Reason','Refund method','Cash','Card','Transfer','Confirm','Server confirmed the return. Stock and debt have been updated.','Return unconfirmed. Retry this request.','Connect to the internet.','Retry','Cancel','Outcome unknown. Retry will use the same operation.'],
} as const;
type Intent={id:string;product:string|null;quantity:number|null;reason:string;method:string};
export function CreditReturns({client,business,user,sale,items,returned,completed,lang,done}:{
 client:SupabaseClient;business:string;user:string;sale:string;items:Line[];returned:Returned[];completed:boolean;lang:Language;done:()=>void;
}){
 const t=copy[lang];
 const key='tovarix.credit-return.'+user+'.'+business+'.'+sale;
 const [intent,setIntent]=useState<Intent|null>(()=>{try{return JSON.parse(localStorage.getItem(key)??sessionStorage.getItem(key)??'null');}catch{return null;}});
 const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState(intent?t[15]:'');
 const [success,setSuccess]=useState(false);
 const [amounts,setAmounts]=useState<{reversed:string;refunded:string}>();
 const sending=useRef(false);
 const [product,setProduct]=useState('');
 const line=items.find(item=>item.product_id===product);
 const maximum=line?Math.max(0,line.quantity-returned.filter(row=>row.product_id===product).reduce((sum,row)=>sum+Number(row.quantity),0)):0;
 async function send(value:Intent){
   if(sending.current)return;
   if(!navigator.onLine){setStatus(t[12]);return;}
   sending.current=true;setBusy(true);setStatus('');
   try{
     localStorage.setItem(key,JSON.stringify(value));
     sessionStorage.removeItem(key);
     const args={p_business:business,p_sale:sale,p_request:value.id,p_reason:value.reason,p_method:value.method};
     const result=value.product
       ?await client.rpc('partial_credit_return',{...args,p_product:value.product,p_quantity:value.quantity})
       :await client.rpc('return_credit_sale',args);
     if(result.error)throw result.error;
     const summary=await client.rpc('credit_return_result',{p_business:business,p_request:value.id});
     if(summary.error)throw summary.error;
     setAmounts(summary.data);
     localStorage.removeItem(key);sessionStorage.removeItem(key);setIntent(null);setSuccess(true);setStatus(t[10]);done();
   }catch{setStatus(t[11]);}finally{sending.current=false;setBusy(false);}
 }
 function submit(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   if(intent||sending.current)return;
   const fields=new FormData(event.currentTarget);
   const value:Intent={id:crypto.randomUUID(),product:product||null,quantity:product?Number(fields.get('quantity')):null,
     reason:String(fields.get('reason')).trim(),method:String(fields.get('method'))};
   try{localStorage.setItem(key,JSON.stringify(value));}catch{setStatus(t[11]);return;}
   setIntent(value);void send(value);
 }
 return <details><summary>{t[0]}</summary>
   {!success&&!intent&&!completed&&<form onSubmit={submit}>
     <select aria-label={t[0]} value={product} onChange={event=>setProduct(event.target.value)}>
       {!returned.length&&<option value="">{t[1]}</option>}
       <option value="" disabled={returned.length>0}>{t[2]}</option>
       {items.filter(item=>item.partial_returnable).map(item=><option key={item.product_id} value={item.product_id}>{item.name}</option>)}
     </select>
     {product&&<label>{t[3]}<input name="quantity" type="number" min={line?.weighted?'0.001':'1'}
       step={line?.weighted?'0.001':'1'} max={maximum} required/></label>}
     <label>{t[4]}<input name="reason" required maxLength={300}/></label>
     <label>{t[5]}<select name="method">{['cash','card','transfer'].map((method,index)=><option key={method} value={method}>{t[6+index]}</option>)}</select></label>
     <button disabled={busy||(!product&&returned.length>0)}>{t[9]}</button>
   </form>}
   {intent&&<><p>{intent.reason} · {intent.quantity??t[1]} · {intent.method}</p><button disabled={busy} onClick={()=>void send(intent)}>{t[13]}</button></>}
   {amounts&&<p>{({uz:'Qarz bekor qilindi / qaytarilgan pul',ru:'Долг сторнирован / деньги возвращены',en:'Debt reversed / money refunded'})[lang]}
     {' · '}{BigInt(amounts.reversed).toLocaleString(lang)} / {BigInt(amounts.refunded).toLocaleString(lang)} UZS</p>}
   {(status||completed)&&<p role="status">{status||t[10]}</p>}
 </details>;
}

import {useEffect,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {CalendarClock} from 'lucide-react';
import type {Language} from './labels';
import type {Notice} from './NoticeCenter';
import {tashkentDate} from './report-period';
import {unitLabel} from './units';
import {operationIntent,resolveIntent} from './operation-intent';

const words={
 uz:['Yaroqlilik muddati','Barchasi','30 kun ichida','Muddati o‘tgan','Bugun','kun','Tavsiya','Hisobdan chiqarish','Tasdiqlash','Bekor qilish','Partiyalar yo‘q','Yo‘qotishlar','Amal bajarilmadi. Qoldiqni tekshiring.','Tannarx noma’lum','Partiyalarni ko‘rish','Ishlab chiqarilgan'],
 ru:['Сроки годности','Все','До 30 дней','Просрочено','Сегодня','дн.','Предлагаемая скидка','Списать','Подтвердить','Отмена','Нет партий','Потери','Ошибка операции. Проверьте остаток.','Себестоимость неизвестна','Открыть партии','Произведено'],
 en:['Expiry dates','All','Within 30 days','Expired','Today','days','Suggested discount','Write off','Confirm','Cancel','No batches','Losses','Operation failed. Check stock.','Unknown cost','View batches','Produced']
};
export type Lot={id:string;name:string;label:string;expires_on:string;quantity:number;unit?:string;made?:string;supplier?:string};
type Loss={name:string;label:string;created_at:string;quantity:number;loss:string|null};
export type SmartData={lots:Lot[];history:Loss[];expiry:boolean;reports:boolean};
function remaining(l:Lot,today:string){return (Date.parse(l.expires_on)-Date.parse(today))/86400000}
export function expiryNotices(lots:Lot[],lang:Language,open:()=>void):Notice[]{
 const t=words[lang],today=tashkentDate();
 return lots.flatMap(l=>{
  const d=remaining(l,today);
  const level=[-1,0,1,3,7,30].find(n=>d<=n);
  if(level===undefined)return [];
  return [{id:'expiry:'+l.id+':'+l.expires_on+':'+level,kind:0 as const,important:d<=3,
   title:d<0?t[3]:t[0],body:l.name+' · '+l.label+' · '+l.expires_on,label:t[14],action:open}];
 });
}
export function useSmartData(client:SupabaseClient,business:string,store:string,revision:number,enabled:boolean){
 const [result,set]=useState<{scope:string;data:SmartData}>();
 const scope=business+'.'+store;
 useEffect(()=>{
  if(!enabled||!store||!business)return;
  let active=true;
  const refresh=async()=>{
   const r=await client.rpc('smart_stock',{p_business:business,p_store:store,p_action:'read',p_data:{}});
   if(active)set(r.error?undefined:{scope,data:r.data});
  };
  void refresh();
  const focus=()=>{if(!document.hidden)void refresh()};
  document.addEventListener('visibilitychange',focus);
  const timer=setInterval(focus,300000);
  return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',focus)};
 },[business,client,enabled,revision,scope,store]);
 return enabled&&result?.scope===scope?result.data:undefined;
}
export function Expiry({lots,lang,history=[],discard}:{lots:Lot[];lang:Language;history?:Loss[];discard?:(l:Lot)=>Promise<void>}){
 const [filter,choose]=useState(1),[confirm,ask]=useState(''),[busy,lock]=useState(false),[error,fail]=useState(false);
 const t=words[lang],today=tashkentDate();
 const shown=lots.filter(l=>{const n=remaining(l,today);return filter===1||(filter===2?n>=0&&n<=30:n<0)});
 async function submit(l:Lot){
  if(busy||!discard)return;
  lock(true);fail(false);
  try{await discard(l);ask('')}catch{fail(true)}finally{lock(false)}
 }
 return <section className="expiry-panel" tabIndex={-1}>
  <h2><CalendarClock size={20}/>{t[0]} <small>FEFO</small></h2>
  <div className="controls">{[1,2,3].map(i=><button key={i} aria-pressed={filter===i} onClick={()=>{choose(i);ask('')}}>{t[i]}</button>)}</div>
  {error&&<p role="alert">{t[12]}</p>}
  {!shown.length&&<p>{t[10]}</p>}
  <div className="expiry-rows">{shown.map(l=>{
   const d=remaining(l,today);
   return <div key={l.id}>
    <strong>{l.name} · {l.label}</strong>
    <span>{l.quantity} {unitLabel(l.unit,lang)} · {l.expires_on}</span>
    <small>{l.supplier} {l.made&&t[15]+' '+l.made}</small>
    <b className={d<=1?'stock-low':''}>{d<0?t[3]:d===0?t[4]:d+' '+t[5]}</b>
    {d>=0&&d<=7&&<small>{t[6]} · {d<=1?30:d<=3?20:10}%</small>}
    {discard&&d<0&&(confirm!==l.id?<button disabled={busy} onClick={()=>ask(l.id)}>{t[7]}</button>:<div className="controls">
      <strong>{t[7]} · {l.quantity} {unitLabel(l.unit,lang)}?</strong>
      <button disabled={busy} onClick={()=>void submit(l)}>{t[8]}</button><button disabled={busy} onClick={()=>ask('')}>{t[9]}</button>
    </div>)}
   </div>;
  })}</div>
  {!!history.length&&<details><summary>{t[11]} · {history.length}</summary>{history.map((h,i)=><p key={i}>{tashkentDate(new Date(h.created_at))} · {h.name} · {h.label} × {h.quantity} · {h.loss==null?t[13]:BigInt(h.loss).toLocaleString(lang)+' UZS'}</p>)}</details>}
 </section>;
}
export async function writeOff(client:SupabaseClient,business:string,store:string,scope:string,l:Lot){
 const key='tovarix.loss.'+scope+'.'+l.id;
 const data={lot:l.id,quantity:l.quantity};
 const r=await client.rpc('smart_stock',{p_business:business,p_store:store,p_action:'discard',p_data:{...data,request:operationIntent(key,data)}});
 resolveIntent(key,r.error);
 if(r.error)throw r.error;
}

import {useEffect,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
import {ask} from './ControlUI';

const fullAI=import.meta.env.VITE_SMART_AI_104==='1';
export const liveTools=!fullAI&&(import.meta.env.VITE_TVX_TOOLS==='1'||(typeof location!=='undefined'&&['tovarix-cloud.vercel.app','tovarix-cloud-control.vercel.app'].includes(location.hostname)));
export const smartAI=fullAI||liveTools;
export async function getSmartAccess(client:SupabaseClient,business:string){
 if(!liveTools)return client.rpc('smart_ai_access',{p_business:business});
 const result=await client.functions.invoke('tovarix-smart-tools',{body:{action:'access',business}});
 if(!result.error)return result;
 const fallback=await client.rpc('ai_remaining',{p_business:business});
 return {...fallback,data:fallback.error?null:{...fallback.data,features:['assistant'],unavailable:true}};
}
async function overview(client:SupabaseClient,change?:object){
 return liveTools?client.functions.invoke('tovarix-smart-tools',{body:{action:'control',change}}):client.rpc('control_smart_ai',{p_change:change??null});
}
export type Mode='assistant'|'forecast'|'advisor'|'product'|'invoice';
export type Access={unavailable?:boolean;plan?:string;enabled:boolean;remaining:number;weekly?:boolean;limit?:number;features?:Mode[]};
export const modeNames={
 uz:{assistant:'Yordamchi',forecast:'Talab prognozi',advisor:'Biznes maslahatchi',product:'Mahsulotni aniqlash',invoice:'Yukxatni o‘qish'},
 ru:{assistant:'Помощник',forecast:'Прогноз спроса',advisor:'Бизнес-советник',product:'Распознать товар',invoice:'Распознать накладную'},
 en:{assistant:'Assistant',forecast:'Demand forecast',advisor:'Business advisor',product:'Scan product',invoice:'Scan invoice'}
};
export const prompts={
 uz:{forecast:'Keyingi 7 kun uchun xarid miqdorini, tanqislik va sekin sotilayotgan mahsulotlarni ko‘rsat.',advisor:'Oxirgi 7 kunni oldingi hafta bilan solishtir. Foyda, xarajat va mahsulotlar bo‘yicha tavsiya ber.'},
 ru:{forecast:'Оцени закупки на 7 дней. Покажи дефицит и товары с низким спросом.',advisor:'Сравни последние 7 дней с предыдущей неделей. Откуда изменения прибыли, какие расходы и товары стоит проверить?'},
 en:{forecast:'Estimate seven-day replenishment. Identify shortages and slow products.',advisor:'Compare the past seven days with the previous week. Explain profit changes, expenses and product performance.'}
};
export function allowance(lang:Language,q:Access){
 return (q.weekly?{uz:'Hafta',ru:'Неделя',en:'Week'}:{uz:'Kun',ru:'День',en:'Day'})[lang]+' · '+q.remaining+' / '+q.limit;
}
type Plan={revision?:string;plan:string;limit:number;features:Mode[];options:Mode[];weekly:boolean};
type Overview={plans:Plan[];stats:{feature:Mode;status:string;total:number}[]};
export function AIPlans({client,lang}:{client:SupabaseClient;lang:Language}){
 const [data,set]=useState<Overview>(),[busy,lock]=useState(false),[error,fail]=useState(false);
 const [saved,ack]=useState(''),[reload,retry]=useState(0);
 const words={uz:['Saqlandi','Yangilash','Sozlamalar o‘zgardi. Yangilang.'],ru:['Сохранено','Обновить','Настройки изменились. Обновите список.'],en:['Saved','Refresh','Settings changed. Refresh the list.']}[lang];
 const [stale,conflict]=useState(false);
 const t={uz:['Tariflar','Saqlash','Oxirgi 7 kun','So‘rov bajarilmadi','hafta','kun'],ru:['Тарифы','Сохранить','Последние 7 дней','Ошибка запроса','неделя','день'],en:['Plans','Save','Last 7 days','Request failed','week','day']}[lang];
 useEffect(()=>{
  let active=true;
  void overview(client).then(r=>{if(active){if(r.error)fail(true);else set(r.data)}});
  return ()=>{active=false};
 },[client,reload]);
 async function save(p:Plan,form:FormData){
  const limit=liveTools?p.limit:Number(form.get('limit')),features=form.getAll('feature');
  if(busy)return;
  lock(true);ack('');fail(false);conflict(false);
  try{
   if(!await ask(lang,p.plan+' · '+limit+' / '+t[p.weekly?4:5]+' · '+features.map(n=>modeNames[lang][n as Mode]).join(', ')+'?'))return;
   const r=await overview(client,liveTools?{plan:p.plan,revision:p.revision,features}:{plan:p.plan,limit,features});
   if(r.error?.context?.status===409)conflict(true);
   if(r.error)throw r.error;
   set(r.data);ack(p.plan+' · '+words[0]);
  }catch{fail(true)}finally{lock(false)}
 }
 return <section className="ai-plan-control">
 <h3>{t[0]} · AI</h3>
 {saved&&<p role="status">{saved}</p>}
 {!data&&!error&&<progress/>}
 {error&&<p role="alert">{stale?words[2]:t[3]} <button type="button" disabled={busy} onClick={()=>{set(undefined);fail(false);retry(n=>n+1)}}>{words[1]}</button></p>}
 {data?.plans.map(p=>liveTools&&!p.options.length?<p key={p.plan}>{p.plan} · {modeNames[lang].assistant} · {p.limit} / {t[5]}</p>:<details key={p.plan}><summary>{p.plan} · {p.limit} / {t[p.weekly?4:5]}</summary>
 <form key={JSON.stringify(p)} onSubmit={e=>{e.preventDefault();void save(p,new FormData(e.currentTarget))}}>
 {!liveTools&&<label>{p.plan} · {t[p.weekly?4:5]}<input required name="limit" type="number" min="0" max="100000" defaultValue={p.limit}/></label>}
 {p.options.map(k=><label key={k}><input type="checkbox" disabled={busy} name="feature" value={k} defaultChecked={p.features.includes(k)}/>{modeNames[lang][k]}</label>)}
 <button disabled={busy}>{t[1]}</button></form></details>)}
 {data&&<><h3>Gemini · {t[2]}</h3>{!data.stats.length&&<p>0</p>}
 {data.stats.map(s=><p key={s.feature+s.status}>{modeNames[lang][s.feature]} · {s.status} · {s.total}</p>)}</>}
 </section>;
}

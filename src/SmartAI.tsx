import {useEffect,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
import {ask} from './ControlUI';

export const smartAI=import.meta.env.VITE_SMART_AI_104==='1';
export type Mode='assistant'|'forecast'|'advisor'|'product'|'invoice';
export type Access={plan?:string;enabled:boolean;remaining:number;weekly?:boolean;limit?:number;features?:Mode[]};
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
type Plan={plan:string;limit:number;features:Mode[];options:Mode[];weekly:boolean};
type Overview={plans:Plan[];stats:{feature:Mode;status:string;total:number}[]};
export function AIPlans({client,lang}:{client:SupabaseClient;lang:Language}){
 const [data,set]=useState<Overview>(),[busy,lock]=useState(false),[error,fail]=useState(false);
 const t={uz:['Tariflar','Saqlash','Oxirgi 7 kun','So‘rov bajarilmadi','hafta','kun'],ru:['Тарифы','Сохранить','Последние 7 дней','Ошибка запроса','неделя','день'],en:['Plans','Save','Last 7 days','Request failed','week','day']}[lang];
 useEffect(()=>{
  let active=true;
  void client.rpc('control_smart_ai',{p_change:null}).then(r=>{if(active){if(r.error)fail(true);else set(r.data)}});
  return ()=>{active=false};
 },[client]);
 async function save(p:Plan,form:FormData){
  const limit=Number(form.get('limit')),features=form.getAll('feature');
  if(busy||!await ask(lang,p.plan+' · '+limit+' / '+t[p.weekly?4:5]+' · '+features.map(n=>modeNames[lang][n as Mode]).join(', ')+'?'))return;
  lock(true);fail(false);
  try{
   const r=await client.rpc('control_smart_ai',{p_change:{plan:p.plan,limit,features}});
   if(r.error)throw r.error;
   set(r.data);
  }catch{fail(true)}finally{lock(false)}
 }
 return <section className="ai-plan-control">
 <h3>{t[0]} · AI</h3>
 {error&&<p role="alert">{t[3]}</p>}
 {data?.plans.map(p=><details key={p.plan}><summary>{p.plan} · {p.limit} / {t[p.weekly?4:5]}</summary>
 <form key={JSON.stringify(p)} onSubmit={e=>{e.preventDefault();void save(p,new FormData(e.currentTarget))}}>
 <label>{p.plan} · {t[p.weekly?4:5]}<input required name="limit" type="number" min="0" max="100000" defaultValue={p.limit}/></label>
 {p.options.map(k=><label key={k}><input type="checkbox" name="feature" value={k} defaultChecked={p.features.includes(k)}/>{modeNames[lang][k]}</label>)}
 <button disabled={busy}>{t[1]}</button></form></details>)}
 {data&&<><h3>Gemini · {t[2]}</h3>{!data.stats.length&&<p>0</p>}
 {data.stats.map(s=><p key={s.feature+s.status}>{modeNames[lang][s.feature]} · {s.status} · {s.total}</p>)}</>}
 </section>;
}

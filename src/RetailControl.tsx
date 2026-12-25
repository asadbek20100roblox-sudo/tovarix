import {useEffect,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
import {ask} from './ControlUI';
type Rule={plan:string;feature:'scale'|'prices'|'import'|'payments';enabled:boolean};
type Report={access:Rule[];errors:{kind:string;code:string;n:number;latest:string}[];payments:{provider:string;kind:string;n:number;amount:string}[]};
export function RetailControl({client,lang,active}:{client:SupabaseClient;lang:Language;active:boolean}){
 const [report,set]=useState<Report>(),[busy,lock]=useState(false),[error,fail]=useState(false);
 const t={uz:['Server moduli faol emas','Ulanmagan','Tarozi','Ommaviy narxlar','Import','To‘lovlar','Xatolar · 7 kun','Saqlanmadi','Qurilmani kassada tekshiring'],
 ru:['Серверный модуль не активирован','Не подключено','Весы','Массовые цены','Импорт','Платежи','Ошибки за 7 дней','Не сохранено','Оборудование проверяется на кассе'],
 en:['Server module inactive','Disconnected','Scales','Bulk pricing','Import','Payments','Errors · 7 days','Not saved','Check hardware at checkout']}[lang];
 useEffect(()=>{
  if(!active)return;
  let live=true;
  void client.rpc('control_retail_settings',{p_change:null}).then(r=>{if(live){if(r.error)fail(true);else set(r.data)}});
  return ()=>{live=false};
 },[client,active]);
 async function toggle(r:Rule,label:string){
  if(busy||!await ask(lang,r.plan+' · '+label+' → '+(r.enabled?'OFF':'ON')))return;
  lock(true);
  try{
   const result=await client.rpc('control_retail_settings',{p_change:{...r,enabled:!r.enabled}});
   if(result.error)throw result.error;
   set(result.data);fail(false);
  }catch{fail(true)}finally{lock(false)}
 }
 return <details data-update-blocked={busy}><summary>Smart Retail · 1.0.5</summary>
 {!active&&<p>{t[0]}</p>}
 <p>VCR · ASL BELGISI — {t[1]}</p><p>Click · Payme · Uzum · UzQR — {t[1]}</p>
 <small>{t[8]}</small>
 {error&&<p role="alert">{t[7]}</p>}
 {report&&<>
 {Array.from(new Set(report.access.map(r=>r.plan))).map(plan=><details key={plan}><summary>{plan}</summary>
 {report.access.filter(r=>r.plan===plan).map(r=>{
  const label=t[{scale:2,prices:3,import:4,payments:5}[r.feature]];
  return <button key={r.feature} aria-pressed={r.enabled} disabled={busy} onClick={()=>void toggle(r,label)}>{label} · {r.enabled?'ON':'OFF'}</button>
 })}</details>)}
 <h4>{t[6]}</h4>{!report.errors.length&&<p>0</p>}{report.errors.map(e=><p key={e.kind+e.code}>{e.kind} · {e.code} × {e.n} · {e.latest}</p>)}
 <h4>{t[5]} · 7d</h4>{!report.payments.length&&<p>0</p>}{report.payments.map(p=><p key={p.kind+p.provider}>{p.provider} · {p.kind} × {p.n} · {p.amount} UZS</p>)}
 </>}
 </details>
}

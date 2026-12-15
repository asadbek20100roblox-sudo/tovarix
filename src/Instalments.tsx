import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';
import { outstandingSchedule } from './retail';
import { tashkentDate } from './report-period';
import { savedInstalments } from './capabilities';

type Plan = {balance:number; count:number; start:string; due:string};
export function Instalments({client,business,debt,balance,due,lang,choose}: {
  client:SupabaseClient; business:string; debt:string; balance:number; due:string; lang:Language;
  choose:(amount:string)=>void;
}) {
  const [count,setCount]=useState(Math.min(3,balance));
  const [saved,setSaved]=useState<Plan|null>(null);
  const [busy,setBusy]=useState(savedInstalments);
  const [error,setError]=useState(false);
  const t={
    uz:['Taxminiy to‘lov jadvali','To‘lovlar soni','Muddat yoki qoldiq yetarli emas','Jadvalni saqlash','To‘lov jadvali','Muddati o‘tgan','Qarzni qayta oching'],
    ru:['Предварительный график','Число платежей','Недостаточно дней или суммы','Сохранить график','График платежей','Просрочено','Откройте долг заново'],
    en:['Proposed schedule','Payments','Insufficient days or balance','Save schedule','Payment schedule','Overdue','Reopen this debt'],
  }[lang];
  useEffect(()=>{
    if(!savedInstalments) return;
    let active=true;
    void client.rpc('instalment_plan',{p_business:business,p_debt:debt,p_plan:null}).then(result=>{
      if (!active) return;
      setError(Boolean(result.error)); setSaved(result.data); setBusy(false);
    });
    return ()=>{active=false;};
  },[business,client,debt]);
  const today=tashkentDate();
  const valid=saved && saved.due===due && saved.balance>=balance;
  const plan=valid?saved:{balance,count,start:today,due};
  const rows=outstandingSchedule(plan,balance);
  const overdue=valid && rows.some(row=>row.date<today && row.outstanding>0);
  async function save() {
    if (busy || !savedInstalments || valid || error || !rows.length) return;
    setBusy(true);
    try {
      const result=await client.rpc('instalment_plan',{p_business:business,p_debt:debt,p_plan:{...plan,previous:saved}});
      if(result.error) throw result.error;
      setSaved(result.data);
    } catch {setError(true);}
    finally {setBusy(false);}
  }
  return <details className="instalments" aria-busy={busy}>
    <summary>{valid?t[4]:t[0]} {overdue && <span className="status-chip warning">{t[5]}</span>}</summary>
    {busy ? <div className="loading-skeleton"/> : error ? <p role="alert">{t[6]}</p> : <>
      {!valid && <label>{t[1]} <select value={count} onChange={e=>setCount(Number(e.target.value))}>
        {Array.from({length:11},(_,i)=><option key={i}>{i+2}</option>)}
      </select></label>}
      {!rows.length && <p>{t[2]}</p>}
      {rows.map(row=><div key={row.date} className="shift-line"><time>{row.date}</time>
        <button type="button" disabled={!row.outstanding} onClick={()=>choose(String(row.outstanding))}>
          {row.outstanding.toLocaleString(lang)} UZS
        </button></div>)}
      {savedInstalments && !valid && rows.length>0 && <button type="button" onClick={()=>void save()}>{t[3]}</button>}
    </>}
  </details>;
}

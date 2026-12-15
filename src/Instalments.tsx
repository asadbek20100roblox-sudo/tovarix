import { useState } from 'react';
import type { Language } from './labels';
import { instalments } from './retail';
import { tashkentDate } from './report-period';

export function Instalments({balance,due,lang}: {balance:number;due:string;lang:Language}) {
  const [count,setCount] = useState(3);
  const t = {
    uz:['Taxminiy to‘lov jadvali','To‘lovlar soni','Muddat yoki qoldiq yetarli emas'],
    ru:['Предварительный график платежей','Число платежей','Недостаточно дней или суммы для разделения'],
    en:['Proposed instalment schedule','Payments','Insufficient days or balance to split'],
  }[lang];
  const rows=instalments(balance,count,tashkentDate(),due);
  return <details className="instalments"><summary>{t[0]}</summary>
    <label>{t[1]} <select value={count} onChange={e=>setCount(Number(e.target.value))}>
      {Array.from({length:11},(_,i)=><option key={i}>{i+2}</option>)}
    </select></label>
    {!rows.length && <p>{t[2]}</p>}
    {rows.map(row=><div key={row.date} className="shift-line"><time>{row.date}</time>
      <strong>{row.amount.toLocaleString(lang)} UZS</strong></div>)}
  </details>;
}

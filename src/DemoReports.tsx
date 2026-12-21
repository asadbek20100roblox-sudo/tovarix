import {useState} from 'react';
import {message} from '../supabase/functions/tovarix-telegram/message';
import type {Language} from './labels';
import {tashkentDate} from './report-period';

export function DemoReports({lang,sales,debt,expenses}:{lang:Language;sales:{date:string;total:number;cost:number}[];debt:number;expenses:number}){
 const [period,choose]=useState(0);
 const [preview,show]=useState(false);
 const t={uz:['Kun','Hafta','Oy','Ko‘rish','DEMO · Telegramga yuborilmaydi'],ru:['День','Неделя','Месяц','Посмотреть','ДЕМО · без отправки в Telegram'],en:['Day','Week','Month','Preview','DEMO · no Telegram delivery']}[lang];
 const day=tashkentDate(),date=new Date(day);
 if(period===1)date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
 if(period===2)date.setUTCDate(1);
 const from=date.toISOString().slice(0,10);
 const rows=sales.filter(s=>{const d=tashkentDate(new Date(s.date));return d>=from&&d<=day});
 const revenue=rows.reduce((a,b)=>a+b.total,0);
 const detail={shop:'DEMO',locale:lang,day,from,revenue,count:rows.length,debt,expenses,
  profit:rows.some(s=>s.cost<=0)?null:Math.round(revenue-rows.reduce((a,b)=>a+b.cost,0)-expenses),
  average:rows.length?Math.round(revenue/rows.length):0};
 return <section className="expiry-panel"><h2>Telegram Smart Reports</h2><p>{t[4]}</p>
 <div className="controls">{t.slice(0,3).map((v,i)=><button key={v} aria-pressed={i===period} onClick={()=>choose(i)}>{v}</button>)}</div>
 <button className="primary-button" onClick={()=>show(!preview)} aria-expanded={preview}>{t[3]}</button>
 {preview&&<p style={{whiteSpace:'pre-wrap',lineHeight:1.7}}>{message({event:['daily','weekly','monthly'][period],detail})}</p>}
 </section>;
}

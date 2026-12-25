import {useEffect,useState} from 'react';
import { aiContextRows } from './analytics-stats';
import {BarChart3,ChartNoAxesCombined,FileScan,LockKeyhole,ScanBarcode,Sparkles} from 'lucide-react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
import {modeNames,smartAI,type Access,type Mode} from './SmartAI';

type ChatMode='assistant'|'forecast'|'advisor';
type Scanner='product'|'invoice';
const tools=[['assistant','FREE',Sparkles],['forecast','STANDARD',ChartNoAxesCombined],['advisor','STANDARD',BarChart3],['product','PRO',ScanBarcode],['invoice','PRO',FileScan]] as const;
const copy={
 uz:['Server yangilanishi kerak','Ruxsat yo‘q','Oxirgi 7 kun · UZS','Tushum','Foyda','Xarajatlar','Hisobot mavjud emas','Avval qoralamani tekshiring','Oldingi 7 kun','AI vositalari','Qo‘shimcha vositalar','Bu vositalar server yangilanganidan keyin ishlaydi. Tarifni almashtirishning o‘zi yetarli emas.','Kerakli tarif'],
 ru:['Требуется обновление сервера','Нет доступа','Последние 7 дней · UZS','Выручка','Прибыль','Расходы','Отчёт недоступен','Проверьте текущий черновик','Предыдущие 7 дней','Инструменты AI','Дополнительные инструменты','Эти инструменты требуют обновления сервера. Смена тарифа сама по себе не поможет.','Необходимый тариф'],
 en:['Server update required','No access','Last 7 days · UZS','Revenue','Profit','Expenses','Report unavailable','Check your open draft','Previous 7 days','AI tools','More tools','These tools need a server update. Changing your plan alone will not enable them.','Required plan']
};
export function AITools({lang,quota,plan,current,busy,choose,scan,client,business,analytics}:{
 lang:Language;quota?:Access;plan?:string;current?:ChatMode;busy:boolean;choose:(mode:ChatMode)=>void;
 scan?:Partial<Record<Scanner,()=>void>>;client:SupabaseClient;business:string;analytics?:boolean
}){
 const t=copy[lang],effective=quota?.plan??plan;
 function reason(mode:Mode,min:string){
  if(mode==='assistant'&&!smartAI)return '';
  if(effective&&min!=='FREE'&&!(min==='PRO'?['PRO','PREMIUM']:['STANDARD','PLUS','PRO','PREMIUM']).includes(effective))return t[12]+': '+min+'+';
  if(!smartAI)return t[0];
  if(!quota?.enabled||!quota.features?.includes(mode))return t[1];
  if((mode==='product'||mode==='invoice')&&!scan?.[mode])return t[7];
  return '';
 }
 const renderTool=([mode,min,Icon]:typeof tools[number])=>{
  const why=reason(mode,min);
  return <button key={mode} type="button" data-tool={mode} disabled={!!why||busy}
   aria-pressed={mode==='product'||mode==='invoice'?undefined:(smartAI?current:'assistant')===mode}
   onClick={()=>mode==='product'||mode==='invoice'?scan?.[mode]?.():choose(mode)}>
   <Icon size={18}/><span>{modeNames[lang][mode]}{why&&<small><LockKeyhole size={14}/> {why}</small>}</span></button>
 };
 return <section className="ai-tools" aria-label={t[9]}>
 <div className="ai-tool-grid ai-assistant-tool">{renderTool(tools[0])}</div>
 <details className="ai-more-tools"><summary>{t[10]}</summary>
 <div className="ai-tool-grid">{tools.slice(1).map(renderTool)}</div>
 {!smartAI&&<p className="ai-tool-explanation">{t[11]}</p>}
 </details>
 {analytics&&<AIContextReport key={business} {...{lang,client,business}}/>}
 </section>
}

const reportCopy={
 uz:{scope:'Biznes bo‘yicha ruxsat etilgan ma’lumotlar · UZS',now:'Oxirgi 7 kun',previous:'Oldingi 7 kun',change:'O‘zgarish',loading:'Hisobot yuklanmoqda…',retry:'Qayta yuklash',missing:'Taqqoslash uchun ma’lumot yetarli emas'},
 ru:{scope:'Доступные данные бизнеса · UZS',now:'Последние 7 дней',previous:'Предыдущие 7 дней',change:'Изменение',loading:'Отчёт загружается…',retry:'Обновить отчёт',missing:'Недостаточно данных для сравнения'},
 en:{scope:'Authorized business data · UZS',now:'Last 7 days',previous:'Previous 7 days',change:'Change',loading:'Loading report…',retry:'Refresh report',missing:'Not enough data to compare'},
} as const;
function AIContextReport({lang,client,business}:{lang:Language;client:SupabaseClient;business:string}){
 const t=copy[lang],r=reportCopy[lang];
 const [open,setOpen]=useState(false);
 const [revision,refresh]=useState(0);
 const [result,setResult]=useState<{client:SupabaseClient;revision:number;rows:ReturnType<typeof aiContextRows>}|null>(null);
 useEffect(()=>{
  if(!open){setResult(null);return;}
  let active=true;
  // The result is scoped to this request, and never restored from a closed report.
  setResult(null);
  void (async()=>{
   try{
    const response=await client.rpc('ai_analytics_context',{p_business:business});
    if(!active)return;
    if(response.error)throw response.error;
    setResult({client,revision,rows:aiContextRows(response.data)});
   }catch{if(active)setResult({client,revision,rows:[]});}
  })();
  return ()=>{active=false};
 },[client,business,open,revision]);
 const data=result?.client===client&&result.revision===revision?result.rows:null;
 const format=(value:number|null)=>value===null?'—':new Intl.NumberFormat(lang).format(value);
 const percent=new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:1});
 const labels={revenue:t[3],profit:t[4],expenses:t[5]};
 return <details className="ai-report" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>{t[2]}</summary>
  {open&&<div className="tvx-ai-context">
    <p>{r.scope}</p>
    {!data?<p role="status">{r.loading}</p>:data.length?<div className="tvx-context-grid">
      {data.map(row=><article key={row.key} className="tvx-context-metric">
        <h4>{labels[row.key]}</h4><strong className="tvx-context-current">{format(row.current)}</strong>
        <span>{r.previous}: {format(row.previous)}</span>
        {row.delta===null?<small>{r.missing}</small>:<small className={'tvx-context-change '+(row.delta>0?'tvx-rise':row.delta<0?'tvx-fall':'')}>{r.change}: {row.delta>0?'+':''}{percent.format(row.delta)}</small>}
      </article>)}
    </div>:<p role="alert">{t[6]}</p>}
    <button type="button" disabled={!data} onClick={()=>refresh(n=>n+1)}>{r.retry}</button>
  </div>}
 </details>
}

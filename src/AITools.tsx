import {useRef,useState} from 'react';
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
 const [data,set]=useState<string[][]>(),[loading,lock]=useState(false);
 const flight=useRef(false);
 async function report(){
  if(flight.current)return;
  flight.current=true;lock(true);
  try{
   const r=await client.rpc('ai_analytics_context',{p_business:business});
   if(r.error||!r.data?.current_7_days)throw Error();
   const {current_7_days:a,previous_7_days:b,recorded_expenses_7_days:e}=r.data;
   const format=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)?v.toLocaleString(lang):'—';
   set([[t[3],format(a.revenue),format(b?.revenue)],...(a.profit!=null?[[t[4],format(a.profit),format(b?.profit)]]:[]),[t[5],format(e),'—']]);
  }catch{set([])}finally{flight.current=false;lock(false)}
 }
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
 {analytics&&<details className="ai-report" onToggle={e=>{if(e.currentTarget.open)void report();else set(undefined)}}>
 <summary>{t[2]}</summary>
 {loading?<progress/>:data?.length?<table><thead><tr><th>UZS</th><th>{t[2]}</th><th>{t[8]}</th></tr></thead>
 <tbody>{data.map(([key,a,b])=><tr key={key}><th>{key}</th><td>{a}</td><td>{b}</td></tr>)}</tbody></table>:<p>{t[6]}</p>}</details>}
 </section>
}

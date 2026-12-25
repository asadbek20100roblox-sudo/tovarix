import {useEffect,useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
import {recommend,type Velocity} from './planning';
import type {Notice} from './NoticeCenter';
import {stockFloor} from './retail';
import './business-revision.css';

type Plan={history:{at:string;amount:number;state:string;due:string}[]|null;entry:string;revision:number;title:string;kind:'goal'|'expense'|'income';metric:'revenue'|'profit'|'sales'|'cash';amount:number;period:string;due:string;first_day:string;last_day:string;current_value:string|null;previous_value:string|null;state:string;store_id:string|null;notes:string;category:string};
type Data={today:string;stock:Record<string,Velocity>;plans:Plan[]};
const labels={
 uz:['Savdo maqsadlari','Moliyaviy taqvim','Aqlli xaridlar','Nomi','Miqdor','Sana','Filial','Butun biznes','Kun','Hafta','Oy','Tushum','Savdolar','Yalpi foyda','Kirim','Chiqim','Rejalashtirilgan','Bajarilgan','Bekor qilingan','Bugun','Kechiktirilgan','Kelgusi','Ro‘yxat','Saqlash','Izoh','Toifa','Oldingi','Qoldi','Taxmin','Ma’lumot yetarli emas','Yetkazish, kun','Zaxira, kun','Ombor','Buyurtmada','Xarid','Maqsad bajarildi','Xato. Yangilang.','To‘lov yaratilmaydi','Tarix','Tahrirlash','Buyurtma qoralamasi','Kuniga','Sana bo‘yicha','Jami'],
 ru:['Цели продаж','Финансовый календарь','Умные закупки','Название','Значение','Дата','Филиал','Весь бизнес','День','Неделя','Месяц','Выручка','Продажи','Валовая прибыль','Доход','Расход','Запланировано','Выполнено','Отменено','Сегодня','Просрочено','Предстоит','Список','Сохранить','Заметка','Категория','Ранее','Осталось','Прогноз','Недостаточно данных','Доставка, дней','Резерв, дней','Остаток','Заказано','Закупить','Цель выполнена','Ошибка. Обновите данные.','Платёж не создаётся','История','Изменить','Черновик заказа','В день','По дате','Итого'],
 en:['Sales goals','Financial calendar','Smart purchases','Name','Value','Date','Branch','Entire business','Day','Week','Month','Revenue','Sales','Gross profit','Income','Expense','Planned','Done','Cancelled','Today','Overdue','Upcoming','List','Save','Notes','Category','Previous','Remaining','Estimate','Insufficient data','Lead time, days','Reserve, days','Stock','Ordered','Buy','Goal reached','Error. Refresh data.','No payment will be created','History','Edit','Draft order','Daily','By date','Total']
};
export type DraftLine={product:string;quantity:number;total:number};
type Product={id:string;name:string;attributes:Record<string,string>;cost:number|null};
const diff=(a:string,b:string)=>(Date.parse(a)-Date.parse(b))/86400000;
export function SmartPlanning({client,business,store,revision,lang,products,quantity,notify,draft}:{
 client:SupabaseClient;business:string;store:string;revision:number;lang:Language;products:Product[];quantity:(id:string)=>number;notify:(items:Notice[])=>void;draft?:(lines:DraftLine[])=>void
}){
 const t=labels[lang],loadText={
  uz:['Aqlli rejalashtirish','Rejalashtirish ma’lumotlari yuklanmoqda…','Qayta urinish','Ma’lumotlarni yangilash'],
  ru:['Умное планирование','Загрузка данных планирования…','Повторить','Обновить данные'],
  en:['Smart planning','Loading planning data…','Retry','Refresh data'],
 }[lang];
 const [fetching,setFetching]=useState(true);
 const [data,set]=useState<Data>(),[failed,fail]=useState(false),[busy,lock]=useState(false);
 const [editing,edit]=useState<Plan>(),[filter,select]=useState(22),[category,choose]=useState('');
 const [lead,setLead]=useState(7),[reserve,setReserve]=useState(3);
 const [chosen,pick]=useState<Record<string,number>>({});
 const [refresh,reload]=useState(0);
 const saving=useRef(false);
 const [date,focus]=useState('');
 useEffect(()=>{
  const abort=new AbortController();
  setFetching(true);
  void Promise.resolve(client.rpc('smart_business',{p_business:business,p_store:store}).abortSignal(abort.signal)).then(r=>{
    if(!abort.signal.aborted){
      const valid=!r.error&&r.data&&Array.isArray(r.data.plans)&&r.data.stock&&typeof r.data.today==='string';
      set(valid?r.data:undefined);fail(!valid);
    }
  }).catch(()=>{if(!abort.signal.aborted){set(undefined);fail(true)}}).finally(()=>{if(!abort.signal.aborted)setFetching(false)});
  return ()=>abort.abort();
 },[client,business,store,revision,refresh]);
 useEffect(()=>{
  if(!data){notify([]);return}
  const alerts:Notice[]=[];
  for(const p of data.plans){
   if(p.state!=='planned')continue;
   const goal=p.kind==='goal';
   if(goal?(!p.current_value||BigInt(p.current_value)<BigInt(p.amount)):diff(p.due,data.today)>1)continue;
   alerts.push({kind:goal?2:1,id:'plan:'+p.entry+':'+p.due,title:goal?t[35]:p.due<data.today?t[20]:t[1],body:p.title,important:!goal&&p.due<data.today,label:t[goal?0:1],action:()=>{
    const el=document.getElementById(p.entry);if(el){el.closest('details')?.setAttribute('open','');el.scrollIntoView()}
   }});
  }
  notify(alerts);
 },[data,notify,t]);
 const [intent,setIntent]=useState(()=>crypto.randomUUID());
 if(!data)return <section className="tvx-planning-status" aria-busy={fetching}>
   <h2>{loadText[0]}</h2>
   {fetching?<p role="status">{loadText[1]}</p>:failed?<><p role="alert">{t[36]}</p><button type="button" onClick={()=>reload(n=>n+1)}>{loadText[2]}</button></>:null}
 </section>;
 const {today,plans,stock}=data;
 const num=(n:number|bigint)=>n.toLocaleString(lang);
 const goals=plans.filter(p=>p.kind==='goal'&&p.state!=='cancelled');
 const events=plans.filter(p=>p.kind!=='goal'&&(
   filter===22||filter===19&&p.due===today||filter===20&&p.state==='planned'&&p.due<today||
   filter===21&&p.state==='planned'&&p.due>today||filter===10&&p.due.slice(0,7)===(date||today).slice(0,7)||
   filter===9&&diff(p.due,date||today)>=0&&diff(p.due,date||today)<7));
 const sum=(kind:string)=>num(events.reduce((n,p)=>n+(p.kind===kind&&p.state==='planned'?BigInt(p.amount):0n),0n));
 function editor(goal:boolean){
  const p=editing&&goal===(editing.kind==='goal')?editing:undefined;
  return <form key={p?.entry??intent} onSubmit={async e=>{
   e.preventDefault();if(saving.current)return;
   const f=Object.fromEntries(new FormData(e.currentTarget));
   saving.current=true;lock(true);fail(false);
   try{
    const r=await client.rpc('smart_business',{p_business:business,p_store:store,p_change:{
     ...f,entry:p?.entry??intent,request:intent,revision:(p?.revision??0)+1,
     ...goal?{kind:'goal'}:{period:'once',metric:'cash'}
    }});
    if(r.error)throw r.error;
    edit(undefined);setIntent(crypto.randomUUID());reload(x=>x+1);
   }catch{fail(true)}finally{saving.current=false;lock(false)}
  }}>
   <label>{t[3]}<input required name="title" maxLength={100} defaultValue={p?.title}/></label>
   <label>{t[4]}<input required name="amount" type="number" min="1" max={Number.MAX_SAFE_INTEGER} defaultValue={p?.amount}/></label>
   <label>{t[5]}<input required name="due" type="date" defaultValue={p?.due??today}/></label>
   <select aria-label={t[6]} name="scope" defaultValue={p&&!p.store_id?'business':'branch'}><option value="branch">{t[6]}</option><option value="business">{t[7]}</option></select>
   {goal?<><select aria-label={t[42]} name="period" defaultValue={p?.period}>{['day','week','month'].map((v,i)=><option key={v} value={v}>{t[8+i]}</option>)}</select>
   <select aria-label={t[0]} name="metric" defaultValue={p?.metric}>{['revenue','sales','profit'].map((v,i)=><option key={v} value={v}>{t[11+i]}</option>)}</select></>:<>
   <select aria-label={t[1]} name="kind" defaultValue={p?.kind}><option value="expense">{t[15]}</option><option value="income">{t[14]}</option></select>
   {!p&&<><label>{{uz:'Takrorlash soni',ru:'Число событий',en:'Occurrences'}[lang]}<input name="copies" type="number" min={1} max={24} defaultValue={1} required/></label>
   <select name="cadence" aria-label={t[42]}><option value="month">{t[10]}</option><option value="week">{t[9]}</option></select></>}
   <label>{t[25]}<input name="category" maxLength={60} defaultValue={p?.category}/></label>
   <label>{t[24]}<input name="notes" maxLength={500} defaultValue={p?.notes}/></label></>}
   <select aria-label={t[16]} name="state" defaultValue={p?.state}><option value="planned">{t[16]}</option>{!goal&&<option value="done">{t[17]}</option>}<option value="cancelled">{t[18]}</option></select>
   <button disabled={busy||fetching}>{t[23]}</button>
  </form>
 }
 const rows=products.map(p=>{
  const v=stock[p.id],qty=quantity(p.id),unit=p.attributes?.unit||'piece',floor=stockFloor(p.attributes?.minimum);
  const forecast=recommend(v,qty,floor,unit==='kg',lead,reserve,today);
  const amount=chosen[p.id]??forecast?.order??0;
  return {p,qty,unit,floor,v,forecast,amount,total:Math.round(amount*(p.cost??0))};
 });
 const selected=rows.filter(r=>chosen[r.p.id]>0);
 return <>
 {failed&&<div role="alert" className="tvx-planning-status"><p>{t[36]}</p><button type="button" disabled={fetching||busy} onClick={()=>reload(n=>n+1)}>{loadText[3]}</button></div>}
 <details className="smart-card"><summary>{t[0]} · {goals.length}</summary>
 {goals.map(p=>{
 const current=p.current_value===null?null:BigInt(p.current_value),target=BigInt(p.amount);
 const percent=current===null?0:Number(current*100n/target);
 const elapsed=diff(today,p.first_day);
 return <article key={p.entry} id={p.entry}><strong>{p.title} · {p.first_day} · {t[p.store_id?6:7]}</strong>
 <p>{t[11+['revenue','sales','profit'].indexOf(p.metric)]} · {current===null?t[29]:num(current)} / {num(target)} {p.metric!=='sales'&&'UZS'}</p>
 {current!==null&&<><progress aria-label={p.title} max={100} value={Math.max(0,percent)}/><p>{percent}% · {t[27]} {num(current<target?target-current:0n)} · {t[26]} {p.previous_value??'—'}</p>
 {elapsed>=3&&today<p.last_day&&<small>{t[28]} ≈ {num(Math.round(Number(current)*diff(p.last_day,p.first_day)/(elapsed+1)))}</small>}</>}
 <button disabled={busy} onClick={()=>{edit(p);setIntent(crypto.randomUUID())}}>{t[39]}</button></article>})}
 {editor(true)}</details>
 <details className="smart-card"><summary>{t[1]}</summary>
 <div className="controls">{[10,9,22,19,21,20].map(i=><button key={i} aria-pressed={filter===i} onClick={()=>select(i)}>{t[i]}</button>)}
 {[9,10].includes(filter)&&<input aria-label={t[5]} type="date" value={date||today} onChange={e=>focus(e.target.value)}/>}</div>
 <p>{t[14]} +{sum('income')} UZS · {t[15]} −{sum('expense')} UZS</p>
 {events.map(p=><article id={p.entry} key={p.entry}><strong>{p.due} · {p.title}</strong><p>{p.kind==='income'?'+':'−'}{num(p.amount)} UZS · {t[p.state==='cancelled'?18:p.state==='done'?17:p.due===today?19:p.due<today?20:16]}</p><p>{p.category} {p.notes}</p>
 {p.history&&<details><summary>{t[38]}</summary>{p.history.map(h=><p key={h.at}>{new Date(h.at).toLocaleString(lang,{timeZone:'Asia/Tashkent'})} · {h.due} · {num(h.amount)} UZS · {t[h.state==='done'?17:h.state==='cancelled'?18:16]}</p>)}</details>}<button disabled={busy} onClick={()=>{edit(p);setIntent(crypto.randomUUID())}}>{t[39]}</button></article>)}
 <small>{t[37]}</small>{editor(false)}</details>
 <details className="smart-card"><summary>{t[2]}</summary>
 <label>{t[30]}<input type="number" min={0} max={365} value={lead} onChange={e=>setLead(Math.max(0,Math.min(365,+e.target.value)))}/></label>
 <label>{t[31]}<input type="number" min={0} max={365} value={reserve} onChange={e=>setReserve(Math.max(0,Math.min(365,+e.target.value)))}/></label>
 <select aria-label={t[25]} value={category} onChange={e=>choose(e.target.value)}><option value="">{t[25]}</option>{Array.from(new Set(products.map(p=>p.attributes?.category).filter(Boolean))).map(c=><option key={c}>{c}</option>)}</select>
 {rows.filter(r=>!category||r.p.attributes?.category===category).map(({p,qty,unit,floor,v,forecast,amount,total})=><article key={p.id}>
 <strong style={{borderInlineStart:'4px solid '+(!forecast?'#8793a5':qty<=floor?'#cf3d36':forecast.order?'#ca7400':'#188862'),paddingInlineStart:8}}>{p.name}</strong>
 <p>{t[32]} {qty} {unit} · min {floor} · {t[33]} {v?.outstanding??0}</p>
 <p>7 / 30 / 90 · {v?.q7??0} / {v?.q30??0} / {v?.q90??0}</p>
 <small>{forecast?t[41]+' ≈ '+num(forecast.daily)+' · '+t[27]+' ≈ '+forecast.days+' '+t[8]:t[29]}</small>
 <label>{t[34]} · {total?num(total)+' UZS':'—'}<input type="number" min={0} step={unit==='kg'?'.001':'1'} value={amount} onChange={e=>pick({...chosen,[p.id]:Math.max(0,+e.target.value)})}/></label>
 <input type="checkbox" aria-label={p.name} checked={chosen[p.id]>0} onChange={e=>pick({...chosen,[p.id]:e.target.checked?amount||forecast?.order||1:0})}/></article>)}
 <p>{t[43]} · {selected.some(r=>!r.total)?'—':num(selected.reduce((a,b)=>a+b.total,0))+' UZS'}</p>
 <button disabled={!selected.length} onClick={()=>void import('./spreadsheet').then(m=>m.exportReport(selected.map(r=>[r.p.name,r.amount,r.unit,r.total||null]),'csv'))}>CSV</button>
 {draft&&<button disabled={!selected.length||selected.length>50||selected.some(r=>!r.total)} onClick={()=>draft(selected.map(r=>({product:r.p.id,quantity:r.amount,total:r.total})))}>{t[40]}</button>}
 </details></>
}

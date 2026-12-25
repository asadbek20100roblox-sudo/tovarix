import { useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';
import { operationDraft, operationIntent, resolveIntent } from './operation-intent';
import { tashkentDate } from './report-period';
import { expiryDays,lotFilters,visibleLots,type LotFilter } from './retail-workflow';
import './retail-workflow.css';

const labels = {
  uz: ['Partiyalar','Partiya raqami','Yaroqlilik muddati','Paket miqdori','Paketdagi asosiy birliklar','Qabul qilish','Partiya amali bajarilmadi','Partiya yo‘q','Yuklanmoqda'],
  ru: ['Партии','Номер партии','Годен до','Количество упаковок','Базовых единиц в упаковке','Принять','Не удалось обработать партию','Партий нет','Загрузка'],
  en: ['Batches','Batch reference','Expires on','Package count','Base units per package','Receive batch','Batch operation failed','No batches','Loading'],
};
const viewCopy={
  uz:{refresh:'Partiyalarni yangilash',all:'Barchasi',week:'7 kun ichida',expired:'Muddati o‘tgan',today:'Bugun',days:'kun',unknown:'Sana noma’lum',shown:'Ko‘rsatilgan',limit:'Server eng yaqin 100 ta partiyani qaytardi; ko‘proq bo‘lishi mumkin.',readError:'Partiyalarni yuklab bo‘lmadi. Qayta urinib ko‘ring.',noMatch:'Bu filtrga mos partiyalar yo‘q.'},
  ru:{refresh:'Обновить партии',all:'Все',week:'До 7 дней',expired:'Просрочено',today:'Сегодня',days:'дн.',unknown:'Дата неизвестна',shown:'Показано',limit:'Сервер вернул ближайшие 100 партий; партий может быть больше.',readError:'Не удалось загрузить партии. Повторите попытку.',noMatch:'Нет партий по выбранному фильтру.'},
  en:{refresh:'Refresh batches',all:'All',week:'Within 7 days',expired:'Expired',today:'Today',days:'days',unknown:'Unknown date',shown:'Showing',limit:'The server returned the first 100 by expiry; more batches may exist.',readError:'Could not load batches. Try again.',noMatch:'No batches match this filter.'},
} as const;
type Lot = {label:string;expires_on:string;quantity:number};
type Intake = {made?:string;supplier?:string;p_label:string;p_expires:string;p_quantity:number;p_units_per_package:number};

export function InventoryLots({client,business,store,product,user,lang,done,smart}:{smart?:boolean;
  client:SupabaseClient;business:string;store:string;product:string;user:string;lang:Language;done:()=>void;
}) {
  const t=labels[lang],w=viewCopy[lang];
  const key='tovarix.batch-intake.'+[user,business,store,product].join('.');
  const [lots,setLots]=useState<Lot[]>();
  const [busy,setBusy]=useState(false);
  const [issue,setIssue]=useState(false);
  const [readIssue,setReadIssue]=useState(false),[loading,setLoading]=useState(false),[filter,setFilter]=useState<LotFilter>('all');
  const [draft,setDraft]=useState(()=>operationDraft<Intake>(key));
  const readRun=useRef(0),submitting=useRef(false);
  const today=tashkentDate();
  const shown=visibleLots(lots??[],filter,today);
  async function refresh() {
    const run=++readRun.current;
    setLoading(true);setReadIssue(false);
    try{
      const response=await client.rpc('inventory_lots',{p_business:business,p_store:store,p_product:product});
      if(response.error||!Array.isArray(response.data))throw new Error('Read failed');
      if(run===readRun.current)setLots(response.data);
    }catch{
      if(run===readRun.current)setReadIssue(true);
    }finally{
      if(run===readRun.current)setLoading(false);
    }
  }
  async function receive(form:HTMLFormElement) {
    if (submitting.current) return;
    submitting.current=true;setBusy(true);setIssue(false);
    try {
      if (!navigator.onLine) throw new Error('Offline');
      const data=new FormData(form);
      const payload=draft??{...(smart?{made:String(data.get('made')||''),supplier:String(data.get('supplier')||'').trim()}:{}),p_label:String(data.get('label')).trim(),p_expires:String(data.get('expiry')),
        p_quantity:Number(data.get('packages')),p_units_per_package:Number(data.get('units'))};
      const request=operationIntent(key,payload);
      setDraft(payload);
      const result=payload.made!==undefined?await client.rpc('smart_stock',{p_business:business,p_store:store,p_action:'receive',
        p_data:{product,request,label:payload.p_label,expires:payload.p_expires,quantity:payload.p_quantity,units:payload.p_units_per_package,made:payload.made||null,supplier:payload.supplier}}):await client.rpc('receive_inventory_lot',{p_business:business,p_store:store,p_product:product,p_request:request,...payload});
      resolveIntent(key,result.error);setDraft(operationDraft<Intake>(key));
      if (result.error) throw result.error;
      form.reset();done();await refresh();
    } catch {setIssue(true);}
    finally {submitting.current=false;setBusy(false);}
  }
  return <details className="rw-lots" onToggle={event=>{if(event.currentTarget.open)void refresh();}}>
    <summary>{t[0]}</summary>
    <div className="rw-lot-header">
      <button type="button" className="rw-refresh" disabled={loading||busy} onClick={()=>void refresh()}>{w.refresh}</button>
      {lots&&!loading&&!readIssue&&<span role="status">{w.shown} {shown.length} / {lots.length}</span>}
    </div>
    <div className="rw-lot-filters">{lotFilters.map(f=><button key={f} type="button" aria-pressed={filter===f} onClick={()=>setFilter(f)}>{w[f]}</button>)}</div>
    {!readIssue&&!loading&&lots?.length===100&&<small>{w.limit}</small>}
    {readIssue&&<p role="alert" className="rw-alert">{w.readError}</p>}
    {loading&&<p role="status">{t[8]}</p>}
    {!loading&&!readIssue&&lots&&!shown.length&&<p>{lots.length?w.noMatch:t[7]}</p>}
    {!readIssue&&!loading&&shown.length>0&&<ul className="rw-lot-list">{shown.map(l=>{
      const days=expiryDays(l.expires_on,today);
      return <li key={l.label+'|'+l.expires_on}><strong>{l.label}</strong><span>{l.quantity} · <time>{l.expires_on}</time></span>
      <small className={days!==null&&days<0?'rw-alert':undefined}>{days===null?w.unknown:days<0?w.expired:days===0?w.today:days+' '+w.days}</small></li>;
    })}</ul>}
    {issue&&<p role="alert" className="rw-alert">{t[6]}</p>}
    <form onSubmit={event=>{event.preventDefault();void receive(event.currentTarget);}}>
      <label>{t[1]} <input name="label" maxLength={120} required defaultValue={draft?.p_label} readOnly={busy||!!draft}/></label>
      {smart&&<><label>{{uz:'Ishlab chiqarilgan',ru:'Дата производства',en:'Manufactured'}[lang]}<input type="date" name="made" defaultValue={draft?.made} readOnly={busy||!!draft}/></label>
      <label>{{uz:'Yetkazib beruvchi',ru:'Поставщик',en:'Supplier'}[lang]}<input name="supplier" maxLength={120} defaultValue={draft?.supplier} readOnly={busy||!!draft}/></label></>}
      <label>{t[2]} <input name="expiry" type="date" required defaultValue={draft?.p_expires} readOnly={busy||!!draft}/></label>
      <label>{t[3]} <input name="packages" type="number" step=".001" min=".001" required defaultValue={draft?.p_quantity} readOnly={busy||!!draft}/></label>
      <label>{t[4]} <input name="units" type="number" step=".001" min=".001" required defaultValue={draft?.p_units_per_package??1} readOnly={busy||!!draft}/></label>
      <button disabled={busy}>{t[5]}</button>
    </form>
  </details>;
}

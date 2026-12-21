import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';
import { operationDraft, operationIntent, resolveIntent } from './operation-intent';

const labels = {
  uz: ['Partiyalar','Partiya raqami','Yaroqlilik muddati','Paket miqdori','Paketdagi asosiy birliklar','Qabul qilish','Partiya amali bajarilmadi','Partiya yo‘q','Yuklanmoqda'],
  ru: ['Партии','Номер партии','Годен до','Количество упаковок','Базовых единиц в упаковке','Принять','Не удалось обработать партию','Партий нет','Загрузка'],
  en: ['Batches','Batch reference','Expires on','Package count','Base units per package','Receive batch','Batch operation failed','No batches','Loading'],
};
type Lot = {label:string;expires_on:string;quantity:number};
type Intake = {made?:string;supplier?:string;p_label:string;p_expires:string;p_quantity:number;p_units_per_package:number};

export function InventoryLots({client,business,store,product,user,lang,done,smart}:{smart?:boolean;
  client:SupabaseClient;business:string;store:string;product:string;user:string;lang:Language;done:()=>void;
}) {
  const t=labels[lang];
  const key='tovarix.batch-intake.'+[user,business,store,product].join('.');
  const [lots,setLots]=useState<Lot[]>();
  const [busy,setBusy]=useState(false);
  const [issue,setIssue]=useState(false);
  const [draft,setDraft]=useState(()=>operationDraft<Intake>(key));
  async function refresh() {
    const response=await client.rpc('inventory_lots',{p_business:business,p_store:store,p_product:product});
    if (response.error) throw response.error;
    setLots(response.data);
  }
  async function receive(form:HTMLFormElement) {
    if (busy) return;
    setBusy(true);setIssue(false);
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
    finally {setBusy(false);}
  }
  return <details onToggle={event=>{if(event.currentTarget.open) void refresh().catch(()=>setIssue(true));}}>
    <summary>{t[0]}</summary>
    {issue?<p role="alert">{t[6]}</p>:!lots?<p role="status">{t[8]}</p>:!lots.length&&<p>{t[7]}</p>}
    {lots&&lots.length>0&&<ul>{lots.map(l=><li key={l.label+'|'+l.expires_on}>{l.label} · <time>{l.expires_on}</time> · {l.quantity}</li>)}</ul>}
    <form onSubmit={event=>{event.preventDefault();void receive(event.currentTarget);}}>
      <label>{t[1]} <input name="label" maxLength={120} required defaultValue={draft?.p_label} readOnly={!!draft}/></label>
      {smart&&<><label>{{uz:'Ishlab chiqarilgan',ru:'Дата производства',en:'Manufactured'}[lang]}<input type="date" name="made" defaultValue={draft?.made} readOnly={!!draft}/></label>
      <label>{{uz:'Yetkazib beruvchi',ru:'Поставщик',en:'Supplier'}[lang]}<input name="supplier" maxLength={120} defaultValue={draft?.supplier} readOnly={!!draft}/></label></>}
      <label>{t[2]} <input name="expiry" type="date" required defaultValue={draft?.p_expires} readOnly={!!draft}/></label>
      <label>{t[3]} <input name="packages" type="number" step=".001" min=".001" required defaultValue={draft?.p_quantity} readOnly={!!draft}/></label>
      <label>{t[4]} <input name="units" type="number" step=".001" min=".001" required defaultValue={draft?.p_units_per_package??1} readOnly={!!draft}/></label>
      <button disabled={busy}>{t[5]}</button>
    </form>
  </details>;
}

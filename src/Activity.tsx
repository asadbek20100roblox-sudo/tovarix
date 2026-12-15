import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';

type Event = {id:string; action:string; created_at:string; actor_id:string; detail?:{delta?:number;previous?:number;count?:number;reason?:string}};
export function Activity({client,business,lang,product,store}: {
  client:SupabaseClient; business:string;lang:Language;product?:string;store?:string;
}) {
  const [events,setEvents]=useState<Event[]>([]);
  const [status,setStatus]=useState<'busy'|'error'|'done'>('busy');
  const t={
    uz:['Harakatlar jurnali','Ombor tuzatishlari','Yuklanmoqda…','Yuklab bo‘lmadi','Yozuvlar yo‘q'],
    ru:['Журнал действий','Корректировки склада','Загрузка…','Ошибка загрузки','Нет записей'],
    en:['Activity log','Stock adjustments','Loading…','Unable to load','No records'],
  }[lang];
  async function load() {
    setStatus('busy');
    let request=client.from('audit_log').select(product?'id,action,actor_id,created_at,detail':'id,action,actor_id,created_at')
      .eq('business_id',business).order('created_at',{ascending:false}).limit(50);
    if(product && store) request=request.eq('detail->>product',product).eq('detail->>store',store).in('action',['stock.adjust','stock.count']);
    const {data,error}=await request.overrideTypes<Event[],{merge:false}>();
    setEvents(data??[]);
    setStatus(error?'error':'done');
  }
  return <details className="retail-log" onToggle={e=>{if(e.currentTarget.open)void load();}}>
    <summary>{product?t[1]:t[0]}</summary>
    {status!=='done'?<p role="status">{status==='busy'?t[2]:t[3]}</p>:events.length===0?<p>{t[4]}</p>:
      events.map(item=><article key={item.id}><b>{item.action} {item.detail?.delta ?? (item.detail?.count!=null ? item.detail.previous+' → '+item.detail.count : '')}</b>{item.detail?.reason}
        <small>{new Date(item.created_at).toLocaleString(lang,{timeZone:'Asia/Tashkent'})} · {item.actor_id?.slice(0,8)}</small>
      </article>)}
  </details>;
}

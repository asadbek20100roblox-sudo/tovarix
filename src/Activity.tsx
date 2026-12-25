import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';

type Event = {id:string; action:string; created_at:string; actor_id:string; detail?:{delta?:number;previous?:number;count?:number;reason?:string}};
export function Activity({client,business,lang,product,store,staffNames}: {
  client:SupabaseClient; business:string;lang:Language;product?:string;store?:string;staffNames?:Record<string,string>;
}) {
  const [events,setEvents]=useState<Event[]>([]);
  const [status,setStatus]=useState<'busy'|'error'|'done'>('busy');
  const t={
    uz:['Harakatlar jurnali','Ombor tuzatishlari','Yuklanmoqda…','Yuklab bo‘lmadi','Yozuvlar yo‘q'],
    ru:['Журнал действий','Корректировки склада','Загрузка…','Ошибка загрузки','Нет записей'],
    en:['Activity log','Stock adjustments','Loading…','Unable to load','No records'],
  }[lang];
  const actions:Record<string,string[]>={'staff.created':['Xodim hisobi yaratildi','Аккаунт сотрудника создан','Employee account created'],'staff.change':['Xodim huquqlari o‘zgardi','Права сотрудника изменены','Employee access changed'],'staff.display_name':['Xodim ismi o‘zgardi','Имя сотрудника изменено','Employee name changed'],'staff.suspension':['Xodimning kirish holati o‘zgardi','Доступ сотрудника изменён','Employee access updated'],'staff.branch_scope':['Filiallarga ruxsat o‘zgardi','Доступ к филиалам изменён','Branch access changed'],'stock.adjust':['Ombor qoldig‘i tuzatildi','Остаток скорректирован','Stock adjusted'],'stock.count':['Ombor sanaldi','Инвентаризация','Stock counted']};
  const tr=(action:string)=>(actions[action]||['Do‘kon faoliyati','Операция магазина','Shop activity'])[{uz:0,ru:1,en:2}[lang]];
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
      events.map(item=><article key={item.id}><b>{staffNames?tr(item.action):item.action} {item.detail?.delta ?? (item.detail?.count!=null ? item.detail.previous+' → '+item.detail.count : '')}</b>{item.detail?.reason}
        <small>{new Date(item.created_at).toLocaleString(lang,{timeZone:'Asia/Tashkent'})}{staffNames?(staffNames[item.actor_id]?' · '+staffNames[item.actor_id]:''):' · '+item.actor_id?.slice(0,8)}</small>
      </article>)}
  </details>;
}

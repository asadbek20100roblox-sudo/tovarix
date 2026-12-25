import {AIPlans,smartAI} from './SmartAI';
import {ask} from './ControlUI';
import { useEffect, useRef, useState } from 'react';
import { displayInteger,quotaUsage } from './control-operations';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';

const copy = {
  uz: ['AI boshqaruvi','Global AI yoqilgan','Global AI o‘chiq','Yoqish','O‘chirish','Favqulodda to‘xtatish','Kunlik so‘rov chegarasi','Kunlik byudjet (USD)','Saqlash','Sinov korxonasi UUID','Sinov so‘rovlari','Sinovni yoqish','Sinovni bekor qilish','Bugungi so‘rovlar','Tokenlar (kirish / chiqish)','Ajratilgan / taxminiy xarajat','Amal bajarilmadi.'],
  ru: ['Управление AI','Глобальный AI включён','Глобальный AI выключен','Включить','Выключить','Аварийная остановка','Дневной лимит запросов','Дневной бюджет (USD)','Сохранить','UUID тестового предприятия','Запросы для пилота','Разрешить пилот','Остановить пилот','Запросы сегодня','Токены (вход / выход)','Резерв / оценка затрат','Операция не выполнена.'],
  en: ['AI control','Global AI enabled','Global AI disabled','Enable','Disable','Emergency stop','Daily request limit','Daily budget (USD)','Save','Test business UUID','Pilot requests','Allow pilot','Remove pilot','Requests today','Tokens (input / output)','Reserved / estimated cost','Operation failed.'],
} as const;

type Overview = { enabled: boolean; request_cap: number; budget: number; requests: number; input_tokens: number; output_tokens: number; reserved: number; estimated: number };
function isOverview(value:unknown):value is Overview {
  if(typeof value!=='object'||value===null)return false;
  const row=value as Record<string,unknown>;
  return typeof row.enabled==='boolean'&&['request_cap','budget','requests','input_tokens','output_tokens','reserved','estimated'].every(k=>typeof row[k]==='number'&&Number.isSafeInteger(row[k])&&Number(row[k])>=0);
}

export function AIControl({ client,lang }: { client: SupabaseClient; lang: Language }) {
  const t = copy[lang];
  const [data,setData] = useState<Overview>();
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  const [revision,refresh] = useState(0);
  const lock=useRef(false);
  // Read freshness is independent of the plan settings panel's pending write.
  const stale=useRef(true);
  const quotaText={uz:['AI sarfini yangilash','Qolgan so‘rovlar','Limitdan foydalanish','Limit 0 — so‘rov ajratilmagan','Ko‘rsatkichlar noma’lum','Limit ma’lumotlari eskirgan'],ru:['Обновить расход AI','Осталось запросов','Использование лимита','Лимит 0 — запросы не выделены','Показатели недоступны','Данные лимита устарели'],en:['Refresh AI usage','Remaining requests','Limit usage','Limit 0 — no requests allocated','Usage unavailable','Quota data is stale']}[lang];
  const [error,setError] = useState(false);
  useEffect(() => {
    let active = true;stale.current=true;
    void Promise.resolve(client.rpc('control_ai')).then(result => { if(active){const valid=!result.error&&isOverview(result.data);stale.current=!valid;setError(!valid);if(valid)setData(result.data);setLoading(false);} }).catch(()=>{if(active){stale.current=true;setError(true);setLoading(false)}});
    return () => { active=false; };
  },[client,revision]);
  async function apply(action: string, amount?: number, business?: string) {
    if (busy||loading||error||lock.current||stale.current) return;
    lock.current=true;setError(false); setBusy(true);
    try {
      const result = await client.rpc('control_ai',{p_action:action,p_amount:amount,p_business:business});
      if (result.error||!isOverview(result.data)) {stale.current=true;setError(true);}
      else {stale.current=false;setData(result.data);}
    } catch { stale.current=true;setError(true); }
    finally { lock.current=false;setBusy(false); }
  }
  const usage=data?quotaUsage(data.requests,data.request_cap):null;
  const globalBlocked=busy||loading||error;
  return <section className="page-enter" data-update-blocked={busy} aria-busy={busy||loading}>
    <h2>{t[0]}</h2>
    <button className="cp-ops-refresh" type="button" disabled={busy||loading} onClick={()=>{if(!lock.current){stale.current=true;setLoading(true);setError(false);refresh(n=>n+1)}}}>{quotaText[0]}</button>
    {!data&&loading&&<div className="loading-skeleton" aria-busy="true"/>}
    {smartAI&&<AIPlans {...{client,lang}}/>}
    {data&&<>
    {(loading||error)&&<p role="status">{quotaText[5]}</p>}
    <p>{data.enabled?t[1]:t[2]}</p>
    <article className="cp-ops-ai-usage">
      <div><small>{t[13]}</small><strong>{displayInteger(data.requests,lang)} / {displayInteger(data.request_cap,lang)}</strong></div>
      <div><small>{quotaText[1]}</small><strong>{displayInteger(usage?.remaining,lang)}</strong></div>
      <div className="cp-ops-quota"><small>{usage?usage.percent===null?quotaText[3]:quotaText[2]+' · '+usage.percent+'%':quotaText[4]}</small>
      {usage&&data.request_cap>0&&<progress aria-label={t[13]} max={data.request_cap} value={usage.progress}/>}</div>
    </article>
    <p>{t[14]}: {data.input_tokens} / {data.output_tokens}</p>
    <p>{t[15]}: ${(data.reserved/1e6).toFixed(4)} / ${(data.estimated/1e6).toFixed(4)}</p>
    <div className="controls">
      <button disabled={globalBlocked} onClick={async()=>{if(data.enabled||await ask(lang,t[3]+'?'))void apply(data.enabled?'disable':'enable');}}>{data.enabled?t[4]:t[3]}</button>
      <button disabled={globalBlocked} onClick={async()=>{if(await ask(lang,t[5]+'?'))void apply('stop');}}>{t[5]}</button>
    </div>
    <form key={'requests'+data.request_cap} onSubmit={event=>{event.preventDefault();void apply('requests',Number(new FormData(event.currentTarget).get('amount')));}}>
      <label>{t[6]}<input name="amount" disabled={globalBlocked} type="number" min="0" max="1000000" defaultValue={data.request_cap} required/></label>
      <button disabled={globalBlocked}>{t[8]}</button>
    </form>
    <form key={'budget'+data.budget} onSubmit={event=>{event.preventDefault();void apply('budget',Math.round(Number(new FormData(event.currentTarget).get('amount'))*1e6));}}>
      <label>{t[7]}<input name="amount" disabled={globalBlocked} type="number" min="0" max="100" step="0.000001" defaultValue={data.budget/1e6} required/></label>
      <button disabled={globalBlocked}>{t[8]}</button>
    </form>
    <form onSubmit={event=>{
      event.preventDefault();
      const values=new FormData(event.currentTarget);
      const action=(event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? 'pilot';
      void apply(action,Number(values.get('amount')),String(values.get('business')).trim());
    }}>
      <label>{t[9]}<input name="business" disabled={globalBlocked} required pattern="[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"/></label>
      <label>{t[10]}<input name="amount" disabled={globalBlocked} type="number" min="1" max="3" defaultValue="1" required/></label>
      <button disabled={globalBlocked} value="pilot">{t[11]}</button>
      <button disabled={globalBlocked} value="remove-pilot">{t[12]}</button>
    </form>
    </>}
    {error&&<p role="alert">{t[16]}</p>}
  </section>;
}

import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';

const copy = {
  uz: ['Telegram xabarnomalari','Botga yuboriladigan buyruq (10 daqiqa)','Ulash','Uzish','Ulangan','Ulanmagan','Ogohlantirishlar','Hisobotlar','Tinch soatlar: boshlanish','Tinch soatlar: tugash','Saqlash','So‘rov bajarilmadi','Yetkazilishi noma’lum','Yuklanmoqda'],
  ru: ['Уведомления Telegram','Команда для бота (10 минут)','Привязать','Отвязать','Привязан','Не привязан','Уведомления','Сводки','Тихие часы: начало','Тихие часы: конец','Сохранить','Не удалось выполнить запрос','Доставка не подтверждена','Загрузка'],
  en: ['Telegram notifications','Command to send to the bot (10 minutes)','Link','Unlink','Linked','Not linked','Alerts','Summaries','Quiet hours start','Quiet hours end','Save','Request failed','Unconfirmed deliveries','Loading'],
};

const options=['daily','weekly','monthly','low_stock','expiry','events'];
const names={
 uz:['Kunlik','Haftalik','Oylik','Kam qoldiq','Yaroqlilik muddati','Smena, qarz, chegirma va qaytarish','Sinov hisobotini yuborish','Sinov so‘rovi qabul qilindi. 5 daqiqada bitta.','Hisobot vaqti','Saqlandi'],
 ru:['Ежедневно','Еженедельно','Ежемесячно','Мало на складе','Срок годности','Смены, долги, скидки и возвраты','Отправить тестовый отчёт','Запрос принят. Один тест за 5 минут.','Время отчёта','Сохранено'],
 en:['Daily','Weekly','Monthly','Low stock','Expiry dates','Shifts, debt, discounts and refunds','Send test report','Request accepted. One test per 5 minutes.','Report time','Saved']
};
type Settings = {categories?:string[];time?:string; linked: boolean; alerts: boolean; summaries: boolean; quiet_from: number; quiet_until: number; uncertain: number };

export function TelegramSettings({client,business,lang,smart,expiry}: {smart?:boolean;expiry?:boolean;client:SupabaseClient;business:string;lang:Language}) {
  const t=copy[lang],n=names[lang];
  const [status,setStatus]=useState('');


  const [settings,setSettings]=useState<Settings>();
  const [token,setToken]=useState('');
  const [error,setError]=useState(false);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let active=true;
    void (smart?client.rpc('smart_telegram',{p_business:business,p_action:'get',p_data:{}}):client.rpc('telegram_settings',{p_business:business})).then(result=>{
      if (!active) return;
      if (result.error) setError(true);
      else setSettings(result.data);
    });
    return ()=>{active=false;};
  },[business,client,smart]);

  async function change(action: 'pair'|'get'|'save'|'unlink'|'test') {
    if (busy) return;
    setBusy(true); setError(false);setStatus('');
    try {
      const args=action==='save' && settings ? {p_alerts:settings.alerts,p_summaries:settings.summaries,p_from:settings.quiet_from,p_until:settings.quiet_until} : {};
      const result=smart&&action!=='pair'&&action!=='unlink'?await client.rpc('smart_telegram',{p_business:business,p_action:action,p_data:action==='save'?{...settings,locale:lang}:{}}):await client.rpc('telegram_settings',{p_business:business,p_action:action,...args});
      if (result.error) throw result.error;
      if(action==='test'){setStatus(n[7]);return}
      if(action==='save')setStatus(n[9]);
      if (action==='pair') {
        setToken(result.data.token);
        setSettings(old=>old && {...old,linked:false});
      } else {
        setSettings(result.data);
        if (result.data.linked || action==='unlink') setToken('');
      }
    } catch { setError(true); }
    finally {setBusy(false);}
  }

  return <section aria-busy={busy}><h2>{t[0]}</h2>
    {status&&<p role="status">{status}</p>}
    {error && <p role="alert">{t[11]}</p>}
    {!settings&&!error&&<p role="status">{t[13]}</p>}
    <button type="button" disabled={busy} onClick={()=>void change('get')}>{lang==='uz'?'Yangilash':lang==='ru'?'Обновить':'Refresh'}</button>
    {settings&&<>
      <p role="status">{settings.linked?t[4]:t[5]} · {t[12]}: {settings.uncertain}</p>
      <button type="button" disabled={busy} onClick={()=>void change(settings.linked||token?'unlink':'pair')}>{settings.linked||token?t[3]:t[2]}</button>
      {token && <label>{t[1]} <input readOnly value={'/start '+token} onFocus={e=>e.target.select()} /></label>}
      {smart&&settings.linked&&<button disabled={busy} onClick={()=>void change('test')}>{n[6]}</button>}
      {(!smart||settings.linked)&&<form onSubmit={event=>{event.preventDefault(); void change('save');}}>
        <label><input type="checkbox" checked={settings.alerts} onChange={e=>setSettings({...settings,alerts:e.target.checked})}/>{t[6]}</label>
        <label><input type="checkbox" checked={settings.summaries} onChange={e=>setSettings({...settings,summaries:e.target.checked})}/>{t[7]}</label>
        {smart&&<fieldset disabled={busy}>
          <label>{n[8]} · Asia/Tashkent<input type="time" required value={settings.time} onChange={e=>setSettings({...settings,time:e.target.value})}/></label>
          {options.map((key,i)=>key==='expiry'&&!expiry?null:<label key={key}><input type="checkbox" disabled={i<3?!settings.summaries:!settings.alerts}
            checked={settings.categories?.includes(key)??false} onChange={e=>setSettings({...settings,categories:e.target.checked?[...settings.categories??[],key]:settings.categories?.filter(v=>v!==key)})}/>{n[i]}</label>)}
        </fieldset>}
        <label>{t[8]} <input type="number" min="0" max="23" required value={settings.quiet_from} onChange={e=>setSettings({...settings,quiet_from:e.target.valueAsNumber})}/></label>
        <label>{t[9]} <input type="number" min="0" max="23" required value={settings.quiet_until} onChange={e=>setSettings({...settings,quiet_until:e.target.valueAsNumber})}/></label>
        <button disabled={busy}>{t[10]}</button>
      </form>}
    </>}
  </section>;
}

import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';

const copy = {
  uz: ['Telegram xabarnomalari','Botga yuboriladigan buyruq (10 daqiqa)','Ulash','Uzish','Ulangan','Ulanmagan','Ogohlantirishlar','Hisobotlar','Tinch soatlar: boshlanish','Tinch soatlar: tugash','Saqlash','So‘rov bajarilmadi','Yetkazilishi noma’lum','Yuklanmoqda'],
  ru: ['Уведомления Telegram','Команда для бота (10 минут)','Привязать','Отвязать','Привязан','Не привязан','Уведомления','Сводки','Тихие часы: начало','Тихие часы: конец','Сохранить','Не удалось выполнить запрос','Доставка не подтверждена','Загрузка'],
  en: ['Telegram notifications','Command to send to the bot (10 minutes)','Link','Unlink','Linked','Not linked','Alerts','Summaries','Quiet hours start','Quiet hours end','Save','Request failed','Unconfirmed deliveries','Loading'],
};

type Settings = { linked: boolean; alerts: boolean; summaries: boolean; quiet_from: number; quiet_until: number; uncertain: number };

export function TelegramSettings({client,business,lang}: {client:SupabaseClient;business:string;lang:Language}) {
  const t=copy[lang];
  const [settings,setSettings]=useState<Settings>();
  const [token,setToken]=useState('');
  const [error,setError]=useState(false);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let active=true;
    void client.rpc('telegram_settings',{p_business:business}).then(result=>{
      if (!active) return;
      if (result.error) setError(true);
      else setSettings(result.data);
    });
    return ()=>{active=false;};
  },[business,client]);

  async function change(action: 'pair'|'get'|'save'|'unlink') {
    if (busy) return;
    setBusy(true); setError(false);
    try {
      const args=action==='save' && settings ? {p_alerts:settings.alerts,p_summaries:settings.summaries,p_from:settings.quiet_from,p_until:settings.quiet_until} : {};
      const result=await client.rpc('telegram_settings',{p_business:business,p_action:action,...args});
      if (result.error) throw result.error;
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
    {error && <p role="alert">{t[11]}</p>}
    {!settings&&!error&&<p role="status">{t[13]}</p>}
    <button type="button" disabled={busy} onClick={()=>void change('get')}>{lang==='uz'?'Yangilash':lang==='ru'?'Обновить':'Refresh'}</button>
    {settings&&<>
      <p role="status">{settings.linked?t[4]:t[5]} · {t[12]}: {settings.uncertain}</p>
      <button type="button" disabled={busy} onClick={()=>void change(settings.linked||token?'unlink':'pair')}>{settings.linked||token?t[3]:t[2]}</button>
      {token && <label>{t[1]} <input readOnly value={'/start '+token} onFocus={e=>e.target.select()} /></label>}
      <form onSubmit={event=>{event.preventDefault(); void change('save');}}>
        <label><input type="checkbox" checked={settings.alerts} onChange={e=>setSettings({...settings,alerts:e.target.checked})}/>{t[6]}</label>
        <label><input type="checkbox" checked={settings.summaries} onChange={e=>setSettings({...settings,summaries:e.target.checked})}/>{t[7]}</label>
        <label>{t[8]} <input type="number" min="0" max="23" required value={settings.quiet_from} onChange={e=>setSettings({...settings,quiet_from:e.target.valueAsNumber})}/></label>
        <label>{t[9]} <input type="number" min="0" max="23" required value={settings.quiet_until} onChange={e=>setSettings({...settings,quiet_until:e.target.valueAsNumber})}/></label>
        <button disabled={busy}>{t[10]}</button>
      </form>
    </>}
  </section>;
}

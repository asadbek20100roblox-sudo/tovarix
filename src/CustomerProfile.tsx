import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';

const copy = {
  uz: ['Mijoz ma’lumotlari','Qarz qoldig‘i','Qarzga savdolar','Qarz limiti (bo‘sh — limitsiz)','Guruh','Izoh','Saqlash','So‘rov bajarilmadi','Yuklanmoqda'],
  ru: ['Профиль клиента','Остаток долга','Продажи в долг','Кредитный лимит (пусто — без лимита)','Группа','Заметка','Сохранить','Не удалось выполнить запрос','Загрузка'],
  en: ['Customer profile','Debt balance','Credit sales','Credit limit (blank means unlimited)','Group','Note','Save','Request failed','Loading'],
};
type Profile = { balance: string; credit_sales: number; credit_limit: number|null; group: string|null; note: string|null };

export function CustomerProfile({client,business,customer,owner,lang}: {
  client:SupabaseClient;business:string;customer:string;owner:boolean;lang:Language;
}) {
  const t=copy[lang];
  const [profile,setProfile]=useState<Profile>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);

  async function load(data?:FormData) {
    if (busy) return;
    setBusy(true);setError(false);
    try {
      const limit=data?.get('limit');
      const args=data?{p_action:'save',p_limit:limit===''?null:Number(limit),p_group:data.get('group'),p_note:data.get('note')}:{};
      const result=await client.rpc('customer_profile',{p_business:business,p_customer:customer,...args});
      if (result.error) throw result.error;
      setProfile(result.data);
    } catch {setError(true);}
    finally {setBusy(false);}
  }

  return <details className="customer-profile" onToggle={event=>{if(event.currentTarget.open) void load();}}>
    <summary>{t[0]}</summary>
    {error&&<p role="alert">{t[7]} <button type="button" onClick={()=>void load()}>↻</button></p>}
    {busy&&<p role="status">{t[8]}</p>}
    {profile&&<>
      <div className="customer-balance"><span>{t[1]}</span><strong>{new Intl.NumberFormat(lang).format(BigInt(profile.balance))} UZS</strong></div>
      <p>{t[2]} · {profile.credit_sales}</p>
      {owner?<form key={JSON.stringify(profile)} onSubmit={event=>{event.preventDefault();void load(new FormData(event.currentTarget));}}>
        <label>{t[3]} <input name="limit" type="number" step="1" min="0" max="1000000000000" defaultValue={profile.credit_limit??''}/></label>
        <label>{t[4]} <input name="group" maxLength={80} defaultValue={profile.group??''}/></label>
        <label>{t[5]} <textarea name="note" maxLength={500} defaultValue={profile.note??''}/></label>
        <button disabled={busy}>{t[6]}</button>
      </form>:<>
        <p>{t[3]} · {profile.credit_limit??'—'}</p>
        {profile.group&&<p>{t[4]} · {profile.group}</p>}
        {profile.note&&<p>{t[5]} · {profile.note}</p>}
      </>}
    </>}
  </details>;
}

import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';

export type Loyalty = { enabled:boolean; spend:number; value:number; max:number; points:string };
const copy = {
  uz: ['Sodiqlik dasturi','Yoqish','1 ball uchun xarid, UZS','1 ball qiymati, UZS','Chegirmaning maksimal foizi','Saqlash','So‘rov bajarilmadi'],
  ru: ['Лояльность','Включить','Сумма покупки за 1 балл, UZS','Стоимость 1 балла, UZS','Максимальный процент скидки','Сохранить','Не удалось выполнить запрос'],
  en: ['Loyalty','Enable','Purchase amount per point, UZS','Value of 1 point, UZS','Maximum discount percent','Save','Request failed'],
};

export function LoyaltySettings({client,business,lang}: {client:SupabaseClient;business:string;lang:Language}) {
  const t=copy[lang];
  const [settings,setSettings]=useState<Loyalty>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  useEffect(()=>{
    let active=true;
    void client.rpc('loyalty_profile',{p_business:business}).then(result=>{
      if (!active) return;
      if (result.error) setError(true);else setSettings(result.data);
    });
    return ()=>{active=false;};
  },[client,business]);
  return <section><h2>{t[0]}</h2>{error&&<p role="alert">{t[6]}</p>}
    {settings && <form key={JSON.stringify(settings)} onSubmit={event=>{
      event.preventDefault();
      if (busy) return;
      const data=new FormData(event.currentTarget);
      setBusy(true);setError(false);
      void Promise.resolve(client.rpc('loyalty_profile',{p_business:business,p_action:'save',p_enabled:data.get('enabled')==='on',
        p_spend:Number(data.get('spend')),p_value:Number(data.get('value')),p_max:Number(data.get('max'))})).then(result=>{
        if (result.error) throw result.error;
        setSettings(result.data);
      }).catch(()=>setError(true)).finally(()=>setBusy(false));
    }}>
      <label><input type="checkbox" name="enabled" defaultChecked={settings.enabled}/>{t[1]}</label>
      <label>{t[2]} <input type="number" name="spend" min="1" max="1000000000" step="1" required defaultValue={settings.spend}/></label>
      <label>{t[3]} <input type="number" name="value" min="1" max="1000000000" step="1" required defaultValue={settings.value}/></label>
      <label>{t[4]} <input type="number" name="max" min="0" max="50" step="1" required defaultValue={settings.max}/></label>
      <button disabled={busy}>{t[5]}</button>
    </form>}
  </section>;
}

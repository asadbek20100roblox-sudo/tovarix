import {useEffect,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
import {ask} from './ControlUI';

type State={expiry:boolean;reports:boolean;linked:number;sent:number};
export function SmartControl({client,lang}:{client:SupabaseClient;lang:Language}){
 const [data,set]=useState<State>();
 const [busy,lock]=useState(false),[error,fail]=useState(false);
 const t={uz:['Yaroqlilik muddati','Ulangan','Yuborildi','Yoqish','O‘chirish','Barcha bizneslar','Amal bajarilmadi'],
 ru:['Сроки годности','Подключено','Отправлено','Включить','Отключить','Все бизнесы','Не удалось изменить настройку'],
 en:['Expiry dates','Linked','Sent','Enable','Disable','All businesses','Could not change setting']}[lang];
 useEffect(()=>{
  let active=true;
  void client.rpc('smart_control',{p_feature:null,p_enabled:null}).then(r=>{if(active&&!r.error)set(r.data)});
  return ()=>{active=false};
 },[client]);
 if(!data)return null;
 async function toggle(key:'expiry'|'reports',enabled:boolean,title:string){
  if(busy||!await ask(lang,t[5]+' · '+title+' · '+t[enabled?3:4]+'?'))return;
  lock(true);fail(false);
  try{
   const r=await client.rpc('smart_control',{p_feature:key,p_enabled:enabled});
   if(r.error||r.data?.[key]!==enabled)fail(true);else set(r.data);
  }finally{lock(false)}
 }
 return <section><h2>Smart Business</h2>
 {(['expiry','reports'] as const).map((key,i)=>{
  const name=i?'Telegram Smart Reports':t[0];
  return <article key={key}><strong>{name}</strong><button disabled={busy} aria-pressed={data[key]} onClick={()=>void toggle(key,!data[key],name)}>{t[data[key]?4:3]}</button></article>
 })}
 <p>Telegram · {t[1]} {data.linked} · {t[2]} {data.sent}</p>
 {error&&<p role="alert">{t[6]}</p>}</section>;
}

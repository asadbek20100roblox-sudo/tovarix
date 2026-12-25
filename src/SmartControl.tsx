import {useEffect,useRef,useState} from 'react';
import {RefreshCw} from 'lucide-react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
import {ask} from './ControlUI';

type State={expiry:boolean;reports:boolean;linked:number;sent:number};
function validState(value:unknown):value is State{
 if(!value||typeof value!=='object')return false;
 const v=value as Partial<State>;
 return typeof v.expiry==='boolean'&&typeof v.reports==='boolean'&&[v.linked,v.sent].every(n=>Number.isSafeInteger(n)&&Number(n)>=0);
}
export function SmartControl({client,lang}:{client:SupabaseClient;lang:Language}){
 const [data,set]=useState<State>();
 const [busy,lock]=useState(false),[error,fail]=useState(false),[loading,setLoading]=useState(true),[revision,retry]=useState(0);
 const submitting=useRef(false);
 const t={uz:['Yaroqlilik muddati','Ulangan','Yuborildi','Yoqish','O‘chirish','Barcha bizneslar','Amal bajarilmadi','Modulni yuklab bo‘lmadi. Ulanishni tekshiring.','Qayta yuklash','Yuklanmoqda','Yoqilgan','O‘chirilgan'],
 ru:['Сроки годности','Подключено','Отправлено','Включить','Отключить','Все бизнесы','Не удалось изменить настройку','Не удалось загрузить модуль. Проверьте соединение.','Повторить загрузку','Загрузка','Включено','Отключено'],
 en:['Expiry dates','Linked','Sent','Enable','Disable','All businesses','Could not change setting','Could not load module. Check the connection.','Retry loading','Loading','Enabled','Disabled']}[lang];
 useEffect(()=>{
  let active=true;
  void Promise.resolve(client.rpc('smart_control',{p_feature:null,p_enabled:null})).then(r=>{if(active){const valid=!r.error&&validState(r.data);set(valid?r.data:undefined);fail(!valid);setLoading(false)}}).catch(()=>{if(active){set(undefined);fail(true);setLoading(false)}});
  return ()=>{active=false};
 },[client,revision]);
 function refresh(){if(submitting.current)return;set(undefined);fail(false);setLoading(true);retry(n=>n+1)}
 async function toggle(key:'expiry'|'reports',enabled:boolean,title:string){
  if(busy||loading||error||submitting.current)return;
  submitting.current=true;
  try{
   if(!await ask(lang,t[5]+' · '+title+' · '+t[enabled?3:4]+'?'))return;
   lock(true);fail(false);
   const r=await client.rpc('smart_control',{p_feature:key,p_enabled:enabled});
   if(r.error||!validState(r.data)||r.data[key]!==enabled){set(undefined);fail(true)}else set(r.data);
  }catch{set(undefined);fail(true)}finally{submitting.current=false;lock(false)}
 }
 return <section className="control-smart-module" data-update-blocked={busy} aria-busy={loading||busy}><h2>Smart Business</h2>
 {loading&&<p role="status">{t[9]}</p>}
 {error&&<div className="control-read-error" role="alert"><p>{data?t[6]:t[7]}</p><button type="button" disabled={busy} onClick={refresh}><RefreshCw size={16} aria-hidden="true"/>{t[8]}</button></div>}
 {data&&<>
 {(['expiry','reports'] as const).map((key,i)=>{
  const name=i?'Telegram Smart Reports':t[0];
  return <article key={key}><div><strong>{name}</strong><small className={data[key]?'cp-good':'cp-bad'}>{t[data[key]?10:11]}</small></div><button disabled={busy||loading||error} aria-pressed={data[key]} onClick={()=>void toggle(key,!data[key],name)}>{t[data[key]?4:3]}</button></article>
 })}
 <p>Telegram · {t[1]} {data.linked} · {t[2]} {data.sent}</p>
 </>}
 </section>;
}

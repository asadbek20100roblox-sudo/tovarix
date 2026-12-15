import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';

const keys=['email','branch','category','catalog','staff','register','telegram','first_sale'] as const;
type Progress=Record<typeof keys[number],boolean>;
const copy={
  uz:['Ishni boshlash','Email tasdiqlangan','Filial ochilgan','Faoliyat turi','Mahsulotlar','Xodimlar','Kassa nomi','Telegram','Birinchi tasdiqlangan savdo','Demo savdosi','Tayyor','Kutilmoqda','Holatni yuklab bo‘lmadi'],
  ru:['Начало работы','Email подтверждён','Филиал открыт','Категория бизнеса','Товары','Сотрудники','Название кассы','Telegram','Первая подтверждённая продажа','Пробная продажа в демо','Готово','Ожидается','Не удалось загрузить прогресс'],
  en:['Getting started','Verified email','Branch created','Business category','Products','Employees','Register name','Telegram','First confirmed sale','Try a demo sale','Complete','Pending','Unable to load progress'],
};
export function OnboardingProgress({client,business,store,revision,lang,go}:{
  client:SupabaseClient;business:string;store:string;revision:number;lang:Language;go:(page:number)=>void;
}) {
  const t=copy[lang];
  const [data,setData]=useState<Progress>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    void client.rpc('onboarding_progress',{p_business:business,p_store:store}).then(result=>{
      if(!active)return;
      setFailed(Boolean(result.error));
      setData(result.error?undefined:result.data);
    });
    return()=>{active=false;};
  },[client,business,store,revision]);
  const pages:Partial<Record<typeof keys[number],number>>={catalog:2,staff:8,register:5,telegram:5,first_sale:1};
  const done=data?keys.filter(key=>data[key]).length:0;
  return <details>
    <summary>{t[0]}{data?' · '+done+'/'+keys.length:''}</summary>
    <p>UZS · Asia/Tashkent</p>
    {failed&&<p role="status">{t[12]}</p>}
    {data&&<>
      <progress max={keys.length} value={done} aria-label={t[0]}/>
      <ul>{keys.map((key,index)=>{
        const page=pages[key];
        return <li key={key}>{page!==undefined&&!data[key]?<button type="button" onClick={()=>go(page)}>{t[index+1]}</button>:t[index+1]}
          {' · '+t[data[key]?10:11]}</li>;
      })}</ul>
    </>}
    <a href="/?mode=demo" target="_blank" rel="noopener noreferrer">{t[9]}</a>
  </details>;
}

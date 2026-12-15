import {useRef,useState,useEffect} from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { demoProducts } from './demo-products';
import { catalogTools } from './capabilities';
import type { Language } from './labels';

type Batch={id:string;count:number;removed:boolean};
const copy={
  uz:['Demo mahsulotlar','Miqdor','Toifalar (vergul bilan)','Ichimliklar, Mevalar, Non','Yaratishni tasdiqlash','To‘plamni o‘chirish','Faqat shu demo to‘plamini o‘chirasizmi?','So‘rov tasdiqlanmadi. Huquqlar, tarif va mahsulotlarni tekshiring.','Yaratildi','O‘chirildi','Hozircha faqat ko‘rib chiqish. Server yangilanishi kerak.','Qayta tekshirish','Yopish'],
  ru:['Демотовары','Количество','Категории через запятую','Напитки, Фрукты, Хлеб','Подтвердить создание','Удалить набор','Удалить только этот демонстрационный набор?','Операция не подтверждена. Проверьте права, тариф и изменения товаров.','Создано','Удалено','Доступен только предпросмотр. Требуется обновление сервера.','Проверить снова','Закрыть'],
  en:['Demo products','Quantity','Comma-separated categories','Drinks, Fruit, Bread','Confirm creation','Remove set','Remove only this demo set?','Not confirmed. Check permissions, plan and product changes.','Created','Removed','Preview only. Server update required.','Check again','Close'],
};
export function DemoProducts({client,business,shop,lang,initial,close,updated}:{
  client:SupabaseClient;business:string;shop:string;lang:Language;initial:number;close:()=>void;updated:()=>void;
}) {
  const t=copy[lang];
  const [n,setN]=useState(initial);
  const [categories,setCategories]=useState(t[3]);
  const [batch,setBatch]=useState<Batch|null>(null);
  const [error,setError]=useState(false);
  const [busy,setBusy]=useState(catalogTools);
  const [retry,setRetry]=useState(0);
  const [request]=useState(()=>crypto.randomUUID());
  const writing=useRef(false);
  const rows=demoProducts(n,categories);
  useEffect(()=>{
    if(!catalogTools)return;
    let active=true;
    void client.rpc('demo_catalog',{p_business:business,p_action:'current',p_request:null,p_rows:null}).then(result=>{
      if(active){setBatch(result.data);setError(!!result.error);setBusy(false);}
    });
    return ()=>{active=false;};
  },[client,business,retry]);
  async function commit(){
    if(!catalogTools||error||busy||writing.current||batch?.removed||(!batch&&!rows.length))return;
    if(batch&&!window.confirm(shop+' · '+batch.count+'\n'+t[6]))return;
    writing.current=true;setBusy(true);
    try{
      const {data,error}=await client.rpc('demo_catalog',{p_business:business,p_action:batch?'remove':'create',
        p_request:batch?.id??request,p_rows:batch?null:rows});
      if(error||!data)throw error;
      setBatch(data);updated();
    }catch{setError(true);}
    finally{writing.current=false;setBusy(false);}
  }
  return <section className="demo-set">
    <strong>{t[0]} · {shop}</strong>
    {busy?<div className="loading-skeleton"/>:error?<p role="alert">{t[7]}
      <button onClick={()=>{setBusy(true);setRetry(r=>r+1);}}>{t[11]}</button></p>:
    batch?<p role="status">{batch.removed?t[9]:t[8]} · {batch.count}</p>:<>
      <label>{t[1]} · 1–100<input type="number" min="1" max="100" value={n||''} onChange={e=>setN(Number(e.target.value))}/></label>
      <label>{t[2]} · 1–10<input maxLength={410} value={categories} onChange={e=>setCategories(e.target.value)}/></label>
      <ol>{rows.map(row=><li key={row.name}>{row.name} · {row.price.toLocaleString(lang)} UZS</li>)}</ol>
    </>}
    {!catalogTools&&<p role="status">{t[10]}</p>}
    <div className="controls">
      {catalogTools&&!batch?.removed&&!error&&<button disabled={busy||(!batch&&!rows.length)} onClick={()=>void commit()}>{batch?t[5]:t[4]}</button>}
      <button disabled={busy} onClick={close}>{t[12]}</button>
    </div>
  </section>;
}

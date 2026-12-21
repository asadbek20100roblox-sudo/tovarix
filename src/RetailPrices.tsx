import {useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
type Product={id:string;name:string;price:number;cost:number|null};
type Change={id:string;price:number;cost:number;proposed:number};
export function RetailPrices({items,lang,client,business,done}:{items:Product[];lang:Language;client?:SupabaseClient;business?:string;done:(changes:Change[])=>void}){
 const t={uz:['Ommaviy narxlar','Tannarxga ustama %','Yagona narx','Tanlash','Tasdiqlash','Yangilandi','Narxlar o‘zgargan yoki aksiya mavjud. Qayta tekshiring.'],
 ru:['Массовые цены','Наценка на себестоимость, %','Единая цена','Выбрать','Подтвердить','Обновлено','Проверьте актуальность цен и действующие акции.'],
 en:['Bulk pricing','Markup on cost, %','Fixed price','Select','Confirm','Updated','Check current prices and active promotions.']}[lang];
 const [fixed,mode]=useState(false),[raw,set]=useState('20'),[busy,lock]=useState(false),[message,report]=useState('');
 const [ids,pick]=useState<string[]>([]);
 const valid=(fixed?/^\d{1,13}$/:/^\d{1,4}(?:[.,]\d{1,2})?$/).test(raw);
 const rows=items.flatMap(p=>{
  if(!valid||p.cost===null||(!fixed&&!p.cost))return [];
  const [a,b='']=raw.replace(',','.').split('.');
  const proposed=fixed?Number(raw):Number((BigInt(p.cost)*(10000n+BigInt(a+b.padEnd(2,'0')))+5000n)/10000n);
  return proposed>0&&proposed<=1e12?[{...p,cost:p.cost,proposed}]:[];
 });
 const changes=rows.filter(p=>ids.includes(p.id)).map(({id,price,cost,proposed})=>({id,price,cost,proposed}));
 async function save(){
  if(busy||!changes.length||!window.confirm(t[0]+' · '+changes.length+'?'))return;
  lock(true);
  try{
   if(client){
    const r=await client.rpc('retail_prices',{p_business:business,p_request:crypto.randomUUID(),p_rows:changes});
    if(r.error||r.data?.updated!==changes.length)throw Error();
   }
   done(changes);report(t[5]+' · '+changes.length);pick([]);
  }catch{report(t[6])}finally{lock(false)}
 }
 return <details className="catalog-edit"><summary>{t[0]}</summary>
 <select aria-label={t[0]} value={Number(fixed)} onChange={e=>{mode(e.target.value==='1');set('');pick([])}}><option value="0">{t[1]}</option><option value="1">{t[2]} · UZS</option></select>
 <input aria-label={t[fixed?2:1]} value={raw} inputMode="decimal" onChange={e=>{set(e.target.value);pick([]);report('')}}/>
 <button disabled={busy} onClick={()=>pick(ids.length?[]:rows.slice(0,500).map(p=>p.id))}>{t[3]} · {changes.length} / {Math.min(rows.length,500)}</button>
 <div style={{maxHeight:260,overflow:'auto'}}>{rows.map(p=><label key={p.id}><input type="checkbox" checked={ids.includes(p.id)} disabled={busy||(!ids.includes(p.id)&&ids.length>=500)}
 onChange={e=>pick(e.target.checked?[...ids,p.id]:ids.filter(id=>id!==p.id))}/>{p.name} · {p.price} → {p.proposed} UZS {p.proposed<p.cost?'(!)':''}</label>)}</div>
 <button disabled={busy||!changes.length} onClick={()=>void save()}>{t[4]}</button><p role="status">{message}</p></details>
}

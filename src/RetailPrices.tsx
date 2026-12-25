import {useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
import {searchKey} from './units';
import {mergeVisibleSelection} from './retail-workflow';
import './retail-workflow.css';
type Product={id:string;name:string;price:number;cost:number|null};
type Change={id:string;price:number;cost:number;proposed:number};
export function RetailPrices({items,lang,client,business,done}:{items:Product[];lang:Language;client?:SupabaseClient;business?:string;done:(changes:Change[])=>void}){
 const t={uz:['Ommaviy narxlar','Tannarxga ustama %','Yagona narx','Tanlash','Tasdiqlash','Yangilandi','Narxlar o‘zgargan yoki aksiya mavjud. Qayta tekshiring.'],
 ru:['Массовые цены','Наценка на себестоимость, %','Единая цена','Выбрать','Подтвердить','Обновлено','Проверьте актуальность цен и действующие акции.'],
 en:['Bulk pricing','Markup on cost, %','Fixed price','Select','Confirm','Updated','Check current prices and active promotions.']}[lang];
 const words={
  uz:{search:'Mahsulot qidirish',select:'Ko‘rinadiganlarini tanlash',clear:'Tanlovni tozalash',selected:'Tanlangan',hidden:'Yashirin',up:'Oshadi',down:'Tushadi',unchanged:'O‘zgarmaydi',below:'Tannarxdan past',empty:'Mos mahsulot yo‘q',invalid:'Narx yoki foizni to‘g‘ri kiriting.'},
  ru:{search:'Поиск товаров',select:'Выбрать видимые',clear:'Снять весь выбор',selected:'Выбрано',hidden:'Скрыто фильтром',up:'Повышение',down:'Снижение',unchanged:'Без изменения',below:'Ниже себестоимости',empty:'Нет подходящих товаров',invalid:'Введите допустимую цену или процент.'},
  en:{search:'Search products',select:'Select visible',clear:'Clear selection',selected:'Selected',hidden:'Hidden',up:'Increase',down:'Decrease',unchanged:'Unchanged',below:'Below cost',empty:'No matching products',invalid:'Enter a valid price or percentage.'}
 }[lang];
 const [fixed,mode]=useState(false),[raw,set]=useState('20'),[busy,lock]=useState(false),[message,report]=useState('');
 const [ids,pick]=useState<string[]>([]),[query,search]=useState('');
 const submitting=useRef(false);
 const valid=(fixed?/^\d{1,13}$/:/^\d{1,4}(?:[.,]\d{1,2})?$/).test(raw);
 const rows=items.flatMap(p=>{
  if(!valid||p.cost===null||!Number.isSafeInteger(p.cost)||p.cost<0||(!fixed&&!p.cost))return [];
  const [a,b='']=raw.replace(',','.').split('.');
  const proposed=fixed?Number(raw):Number((BigInt(p.cost)*(10000n+BigInt(a+b.padEnd(2,'0')))+5000n)/10000n);
  return proposed>0&&proposed<=1e12?[{...p,cost:p.cost,proposed}]:[];
 });
 const selected=new Set(ids);
 const changes=rows.filter(p=>selected.has(p.id)).map(({id,price,cost,proposed})=>({id,price,cost,proposed}));
 const visible=rows.filter(p=>searchKey(p.name).includes(searchKey(query.trim())));
 const visibleIds=new Set(visible.map(p=>p.id));
 const hidden=changes.filter(p=>!visibleIds.has(p.id)).length;
 const up=changes.filter(p=>p.proposed>p.price).length,down=changes.filter(p=>p.proposed<p.price).length;
 const below=changes.filter(p=>p.proposed<p.cost).length;
 const selection=words.selected+' '+changes.length+' · '+words.hidden+' '+hidden;
 async function save(){
  if(submitting.current||!changes.length||!window.confirm(t[0]+' · '+selection+(below?' · '+words.below+': '+below:'')+'?'))return;
  submitting.current=true;lock(true);
  try{
   if(client){
    const r=await client.rpc('retail_prices',{p_business:business,p_request:crypto.randomUUID(),p_rows:changes});
    if(r.error||r.data?.updated!==changes.length)throw Error();
   }
   done(changes);report(t[5]+' · '+changes.length);pick([]);
  }catch{report(t[6])}finally{submitting.current=false;lock(false)}
 }
 return <details className="catalog-edit rw-pricing"><summary>{t[0]}</summary>
 <div className="rw-pricing-fields">
  <select aria-label={t[0]} disabled={busy} value={Number(fixed)} onChange={e=>{mode(e.target.value==='1');set('');pick([]);report('')}}><option value="0">{t[1]}</option><option value="1">{t[2]} · UZS</option></select>
  <label>{t[fixed?2:1]}<input aria-label={t[fixed?2:1]} disabled={busy} value={raw} inputMode="decimal" onChange={e=>{set(e.target.value);pick([]);report('')}}/></label>
  <label>{words.search}<input aria-label={words.search} type="search" disabled={busy} value={query} maxLength={160} onChange={e=>search(e.target.value)}/></label>
 </div>
 <div className="rw-select-actions">
  <button type="button" disabled={busy||ids.length>=500||!visible.some(p=>!selected.has(p.id))} onClick={()=>pick(old=>mergeVisibleSelection(old,visible.map(p=>p.id)))}>{words.select}</button>
  <button type="button" disabled={busy||!ids.length} onClick={()=>pick([])}>{words.clear}</button>
 </div>
 <div className="rw-price-status" role="status">
  <strong>{selection} / 500</strong>
  <span>{words.up}: {up} · {words.down}: {down} · {words.unchanged}: {changes.length-up-down}</span>
  {!!below&&<span className="rw-alert">{words.below}: {below}</span>}
 </div>
 <div className="rw-price-list">{visible.map(p=><label key={p.id}>
   <input type="checkbox" checked={selected.has(p.id)} disabled={busy||(!selected.has(p.id)&&ids.length>=500)}
      onChange={e=>{const checked=e.target.checked;pick(old=>checked?mergeVisibleSelection(old,[p.id]):old.filter(id=>id!==p.id))}}/>
   <span><strong>{p.name}</strong><span>{p.price.toLocaleString(lang)} → {p.proposed.toLocaleString(lang)} UZS</span>
   {p.proposed<p.cost&&<small className="rw-alert">{words.below}</small>}</span>
 </label>)}</div>
 {!visible.length&&<p>{valid?words.empty:words.invalid}</p>}
 <button className="primary-button" type="button" disabled={busy||!changes.length} onClick={()=>void save()}>{t[4]}</button><p role="status">{message}</p></details>
}

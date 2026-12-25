import {useEffect,useRef,useState} from 'react';
import {X} from 'lucide-react';
import {margin,milli,quote,unitName,unitLabel} from './units';
import {addCashNotes,remainingInput} from './retail-workflow';
import './retail-workflow.css';
import type {Language} from './labels';

const copy={
 uz:['Miqdor bo‘yicha','Summa bo‘yicha','Umumiy vazn','Tara','Sof vazn','Jami','Farq','Savatga qo‘shish','Yopish','Qoldiq','Saqlash','Qabul qilindi','Qaytim','Yetishmaydi','Aniq summa','To‘lov','Ustama','Marja','Yalpi foyda','Narxni hisoblash','Miqdor'],
 ru:['Количество','По сумме','Общий вес','Тара','Чистый вес','Итого','Разница','В корзину','Закрыть','Остаток','Сохранить','Получено','Сдача','Не хватает','Точная сумма','К оплате','Наценка','Маржа','Валовая прибыль','Рассчитать цену','Количество'],
 en:['By quantity','By amount','Gross weight','Tare','Net weight','Total','Difference','Add to cart','Close','Stock','Save preset','Received','Change','Shortfall','Exact amount','Due','Markup','Margin','Gross profit','Calculate price','Quantity']
};
const workflows={
 uz:{remaining:'Qolganini olish',net:'Sof vazn kiritiladi, tara tozalanadi.',stock:'Qoldiq yetarli emas.',quantity:'Miqdor yoki summani tekshiring.',replace:'Summani almashtirish',add:'Kupura qo‘shish',clear:'Tozalash',limit:'Faqat 15 tagacha raqam kiriting.'},
 ru:{remaining:'Весь остаток',net:'Будет указан чистый вес, тара сбросится.',stock:'Недостаточно товара в наличии.',quantity:'Проверьте количество или сумму.',replace:'Заменить сумму',add:'Добавить купюры',clear:'Очистить',limit:'Введите только цифры, до 15 знаков.'},
 en:{remaining:'Use remaining stock',net:'Uses net stock and clears tare.',stock:'Not enough stock.',quantity:'Check the quantity or amount.',replace:'Replace amount',add:'Add notes',clear:'Clear',limit:'Enter up to 15 digits only.'}
} as const;
export function QuantityDialog({item,available,scope,close,save,lang,initial='',byAmount=false,existing=0}:{
 item:{name:string;price:number;attributes?:Record<string,string>};available:number;scope:string;close:()=>void;save:(q:number)=>void;lang:Language;initial?:string;byAmount?:boolean;existing?:number
}){
 const unit=unitName(item.attributes?.unit),weight=unit==='kg',displayUnit=unitLabel(unit,lang),t=copy[lang],w=workflows[lang];
 const ref=useRef<HTMLDialogElement>(null),sent=useRef(false);
 const [money,mode]=useState(byAmount),[raw,input]=useState(initial),[tare,box]=useState('');
 const key='tovarix.tare.'+scope;
 const [presets,set]=useState<string[]>(()=>{try{const a=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(a)?a.filter(v=>typeof v==='string'&&milli(v)).slice(0,6):[]}catch{return []}});
 useEffect(()=>{ref.current?.showModal()},[]);
 const result=quote(item.price,raw,money?'':tare,money,true,existing);
 const ok=result&&result.quantity<=available;
 const remaining=remainingInput(available);
 const options=weight?['0.1','0.25','0.5','1','2','5']:['0.25','0.5','1','1.5','2','3','5'];
 return <dialog ref={ref} className="retail-dialog rw-quantity" onClose={close} aria-label={item.name}>
 <header><strong>{item.name}</strong><button aria-label={t[8]} onClick={close}><X size={18}/></button></header>
 <p className="rw-stock">{item.price.toLocaleString(lang)} UZS / {displayUnit} · {t[9]} <strong>{Number.isFinite(available)?available.toLocaleString(lang):'—'}</strong></p>
 <div className="controls">{[false,true].map((v,i)=><button key={i} aria-pressed={money===v} onClick={()=>{if(money!==v){mode(v);input('');box('')}}}>{t[i]}</button>)}</div>
 <label>{money?'UZS':t[weight?2:20]+' · '+displayUnit}<input autoFocus inputMode={money?'numeric':'decimal'} maxLength={16} value={raw} onChange={e=>input(e.target.value)}/></label>
 {!money&&<div className="controls">{options.map(v=><button key={v} onClick={()=>input(v)}>{+v<1&&['kg','litr'].includes(unit)?String(+v*1000)+' '+unitLabel(weight?'g':'ml',lang):v+' '+displayUnit}</button>)}</div>}
 {weight&&!money&&<><label>{t[3]} · {unitLabel('kg',lang)}<input inputMode="decimal" value={tare} placeholder="0.000" onChange={e=>box(e.target.value)}/></label>
 <div className="controls">{presets.map(v=><button key={v} onClick={()=>box(v)}>{v} {unitLabel('kg',lang)}</button>)}<button disabled={!milli(tare)} onClick={()=>{const a=[...new Set([tare,...presets])].slice(0,6);set(a);try{localStorage.setItem(key,JSON.stringify(a))}catch{/* memory only */}}}>{t[10]}</button></div></>}
 <p aria-live="polite">{t[weight?4:20]} · {result?.quantity.toFixed(3)??'—'} {displayUnit} · {t[5]} {result?.total.toLocaleString(lang)??'—'} UZS</p>
 {!!result?.difference&&<p>{t[6]} {result.difference} UZS</p>}
 {raw.trim()&&!ok&&<p role="alert" className="rw-alert">{result?w.stock:w.quantity}</p>}
 <button type="button" className="rw-fill" disabled={!remaining} onClick={()=>{if(remaining){mode(false);input(remaining);box('')}}}>{w.remaining}</button>
 {weight&&<small className="rw-net-hint">{w.net}</small>}
 <button className="block primary-button" disabled={!ok} onClick={()=>{if(ok&&!sent.current){sent.current=true;save(result.quantity);close()}}}>{t[7]}</button>
 </dialog>
}

export function Tender({due,value,set,lang}:{due:number;value:string;set:(v:string)=>void;lang:Language}){
 const t=copy[lang],w=workflows[lang],delta=Number(value)-due;
 const [add,setAdd]=useState(false),[limit,setLimit]=useState(false);
 function put(note:number){
   const next=add?addCashNotes(value,note):String(note);
   if(next===null){setLimit(true);return;}
   setLimit(false);set(next);
 }
 return <div className="tender rw-tender"><label>{t[11]}<input inputMode="numeric" placeholder="UZS" value={value} onChange={e=>{
   if(/^\d{0,15}$/.test(e.target.value)){setLimit(false);set(e.target.value)}else setLimit(true);
 }}/></label>
 <div role="group" aria-label={t[11]} className="rw-note-mode">
  <button type="button" aria-pressed={!add} onClick={()=>{setAdd(false);setLimit(false)}}>{w.replace}</button>
  <button type="button" aria-pressed={add} onClick={()=>{setAdd(true);setLimit(false)}}>{w.add}</button>
 </div>
 <div className="controls rw-notes">{[1,2,5,10,20,50,100,200].map(n=><button type="button" key={n} onClick={()=>put(n*1000)}>{add?'+':''}{(n*1000).toLocaleString(lang)}</button>)}</div>
 <div className="rw-tender-actions">
  <button type="button" onClick={()=>{setLimit(false);set(String(due))}}>{t[14]}</button>
  <button type="button" disabled={!value} onClick={()=>{setLimit(false);set('')}}>{w.clear}</button>
 </div>
 <p role="status" className="rw-tender-result">{t[15]} {due.toLocaleString(lang)} · {t[delta<0?13:12]} {value?Math.abs(delta).toLocaleString(lang):'—'} UZS</p>
 {limit&&<p role="alert" className="rw-alert">{w.limit}</p>}</div>
}

export function Markup({price,cost,lang,apply,unit='dona'}:{unit?:string;price:number;cost:number;lang:Language;apply:(n:number)=>void}){
 const t=copy[lang],[raw,set]=useState('20');
 const words={uz:['Tannarx','Tavsiya etilgan narx'],ru:['Закупочная цена','Рекомендуемая цена'],en:['Unit cost','Suggested price']}[lang];
 const data=margin(price,cost),rate=milli(raw);
 const next=rate===null||!data?null:Number((BigInt(cost)*(100000n+rate)+50000n)/100000n);
 return <details className="smart-price"><summary>{t[16]} · {data?.markup??'—'}%</summary>
 <p>{words[0]} · {cost.toLocaleString(lang)} UZS / {unitLabel(unit,lang)}</p>
 <p>{t[17]} {data?.margin??'—'}% · {t[18]} {data?.gain??'—'} UZS</p>
 <label>{t[16]} %<input value={raw} inputMode="decimal" onChange={e=>set(e.target.value)}/></label>
 <output>{words[1]} · {cost&&next!==null&&next<=1e12?next.toLocaleString(lang):"—"} UZS / {unitLabel(unit,lang)}</output>
 <button type="button" disabled={!cost||next===null||next>1e12} onClick={()=>{if(next!==null)apply(next)}}>{t[19]} · {next??'—'}</button>
 </details>
}

export function EditPrice({label,price,cost,unit,lang}:{label:string;price:number;cost:number|null;unit?:string;lang:Language}){
 const [value,set]=useState(String(price));
 return <><label>{label}<input name="price" type="number" value={value} onChange={e=>set(e.target.value)} min="0" max="1000000000000" step="1" required /></label>
 {cost!=null&&<Markup price={Number(value)} {...{cost,lang,unit}} apply={n=>set(String(n))}/>}</>;
}

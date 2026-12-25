import {useState} from 'react';
import {Banknote, Calculator, Check, RotateCcw} from 'lucide-react';
import type {Language} from './labels';
import {cashDenominations,countCash} from './cash-count';
const copy={
 uz:{heading:'Naqd pulni sanash',intro:'Har nominaldan nechta borligini kiriting. Bu faqat hisob-kitob; smena avtomatik ochilmaydi yoki yopilmaydi.',notes:'Nominal',count:'Soni',subtotal:'Summa',total:'Hisoblangan naqd',apply:'Summani kiritish',clear:'Tozalash',applied:'Summa smena maydoniga kiritildi. Tasdiqlash alohida.',invalid:'Soni 0 dan 1 000 000 gacha butun son bo‘lishi kerak.',zero:'Bo‘sh kassani sanash uchun 0 kiriting.'},
 ru:{heading:'Пересчитать наличные по номиналам',intro:'Укажите количество денег каждого номинала. Это только расчёт: смена не откроется и не закроется автоматически.',notes:'Номинал',count:'Количество',subtotal:'Сумма',total:'Пересчитано наличных',apply:'Подставить сумму',clear:'Очистить',applied:'Сумма внесена в поле смены. Подтверждение отдельно.',invalid:'Количество должно быть целым числом от 0 до 1 000 000.',zero:'Если касса пустая, введите 0.'},
 en:{heading:'Count cash by denomination',intro:'Enter the number of notes and coins. This is a calculator only; it does not open or close a shift.',notes:'Denomination',count:'Count',subtotal:'Amount',total:'Counted cash',apply:'Use counted amount',clear:'Clear',applied:'Amount entered in the shift field. Confirm the shift separately.',invalid:'Enter a whole count from 0 to 1,000,000.',zero:'If the drawer is empty, enter 0.'}
} as const;
export function ShiftCashCount({lang,disabled,onApply}:{lang:Language;disabled?:boolean;onApply:(amount:number)=>void}){
 const [counts,setCounts]=useState<Record<string,string>>({});
 const [applied,setApplied]=useState(false);
 const t=copy[lang],fmt=new Intl.NumberFormat(lang),result=countCash(counts);
 return <details className="shift-cash-count"><summary><Calculator size={18} aria-hidden="true"/>{t.heading}</summary>
  <p>{t.intro}</p>
  <div className="cash-count-rows">
   <div className="cash-count-head"><span>{t.notes}</span><span>{t.count}</span><span>{t.subtotal}</span></div>
   {cashDenominations.map(n=>{
    const value=counts[n]??'',item=countCash({[n]:value});
    return <div className="cash-count-row" key={n}>
     <label htmlFor={'shift-cash-count-'+n}>{fmt.format(n)} UZS</label>
     <input id={'shift-cash-count-'+n} aria-label={t.count+' · '+fmt.format(n)+' UZS'} type="text" inputMode="numeric" autoComplete="off" maxLength={7} value={value} placeholder="0" disabled={disabled} aria-invalid={!!value&&!item.valid||undefined}
      onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}} onChange={e=>{const value=e.currentTarget.value;setCounts(old=>({...old,[n]:value}));setApplied(false)}}/>
     <span>{item.valid?fmt.format(item.amount):'—'}</span>
    </div>;
   })}
  </div>
  {!result.valid?<p role="alert">{t.invalid}</p>:!result.entered?<small>{t.zero}</small>:null}
  <div className="cash-count-total"><Banknote size={21} aria-hidden="true"/><div><small>{t.total}</small><strong>{result.valid?fmt.format(result.amount)+' UZS':'—'}</strong></div></div>
  <div className="controls cash-count-actions">
   <button className="primary-button" type="button" disabled={disabled||!result.valid||!result.entered} onClick={()=>{if(result.valid&&result.entered&&!disabled){onApply(result.amount);setApplied(true)}}}><Check size={18} aria-hidden="true"/>{t.apply}</button>
   <button type="button" disabled={disabled||!Object.values(counts).some(v=>v!=='')} onClick={()=>{setCounts({});setApplied(false)}}><RotateCcw size={16} aria-hidden="true"/>{t.clear}</button>
  </div>
  {applied&&<p role="status">{t.applied}</p>}
 </details>;
}

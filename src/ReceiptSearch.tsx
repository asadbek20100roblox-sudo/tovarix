import {useState} from 'react';
import {Copy,Search} from 'lucide-react';
import type {Language} from './labels';
import {normalizeReceiptId} from './receipt-search';
import './receipt-search.css';

export const receiptSearchCopy={
 uz:{heading:'Chekni ID orqali topish',label:'Chekning to‘liq ID raqami',find:'Chekni topish',clear:'ID ni tozalash',help:'Chekdagi 36 belgili ID ni kiriting. Qidiruv faqat shu filial va tanlangan filtrlarda amalga oshiriladi.',invalid:'Chekning to‘liq ID raqamini kiriting. Oldingi natijalar o‘zgarmadi.',active:'Faol ID filtri',empty:'Bu filialda tanlangan filtrlarga mos chek topilmadi.',failed:'Chekni qidirib bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.',id:'Chek ID',copy:'Chek ID sini nusxalash',copied:'ID nusxalandi.',copyFailed:'Nusxalash imkoni bo‘lmadi. ID ni qo‘lda belgilang.'},
 ru:{heading:'Поиск чека по ID',label:'Полный ID чека',find:'Найти чек',clear:'Очистить ID',help:'Введите ID из 36 символов, напечатанный на чеке. Поиск действует только в текущем филиале с выбранными фильтрами.',invalid:'Введите полный ID чека. Предыдущий список не изменён.',active:'Активный фильтр по ID',empty:'Чек в этом филиале с выбранными фильтрами не найден.',failed:'Не удалось найти чек. Проверьте интернет и повторите попытку.',id:'ID чека',copy:'Копировать ID чека',copied:'ID скопирован.',copyFailed:'Не удалось скопировать. Выделите ID вручную.'},
 en:{heading:'Find a receipt by ID',label:'Full receipt ID',find:'Find receipt',clear:'Clear ID',help:'Enter the 36-character ID printed on the receipt. Search applies only to the current branch and selected filters.',invalid:'Enter the complete receipt ID. The previous list is unchanged.',active:'Active ID filter',empty:'No receipt found in this branch with the selected filters.',failed:'Could not look up the receipt. Check the connection and try again.',id:'Receipt ID',copy:'Copy receipt ID',copied:'ID copied.',copyFailed:'Could not copy. Select the ID manually.'}
} as const;
export function ReceiptSearch({active,lang,apply}:{active?:string;lang:Language;apply:(receiptId?:string)=>void}){
 const t=receiptSearchCopy[lang];
 const [draft,input]=useState(active??''),[invalid,flag]=useState(false);
 return <section className="receipt-search">
   <h2>{t.heading}</h2><p>{t.help}</p>
   <form noValidate onSubmit={e=>{
     e.preventDefault();
     const id=normalizeReceiptId(draft);
     if(!id){flag(true);return}
     input(id);flag(false);apply(id);
   }}>
     <label>{t.label}<input type="text" value={draft} maxLength={128} spellCheck={false} autoCapitalize="none" autoComplete="off"
       aria-invalid={invalid||undefined} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" onChange={e=>{input(e.target.value);flag(false)}}/></label>
     <div className="receipt-search-actions">
       <button className="primary-button" type="submit"><Search size={17} aria-hidden="true"/>{t.find}</button>
       <button type="button" disabled={!draft&&!active} onClick={()=>{input('');flag(false);apply(undefined)}}>{t.clear}</button>
     </div>
   </form>
   {invalid&&<p role="alert" className="receipt-search-error">{t.invalid}</p>}
   {active&&<p role="status" className="receipt-search-active">{t.active}: <code>{active}</code></p>}
 </section>
}
export function ReceiptIdCopy({value,lang}:{value:string;lang:Language}){
 const t=receiptSearchCopy[lang], [status,setStatus]=useState<'copied'|'copyFailed'>();
 return <div className="receipt-id-copy no-print">
   <small>{t.id}</small><code>{value}</code>
   <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(value);setStatus('copied')}catch{setStatus('copyFailed')}}}>
     <Copy size={16} aria-hidden="true"/>{t.copy}
   </button>
   {status&&<small role="status">{t[status]}</small>}
 </div>;
}

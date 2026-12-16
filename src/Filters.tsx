import { useRef } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import type { Criteria } from './filtering';
import type { Language } from './labels';

const copy={
  uz:['Filtrlar','Tozalash','Qo‘llash','Nomi','Shtrix-kod','Toifa','Narx','Qoldiq','Mavjud','Ha','Yo‘q','Qarz','Summa','Sana','Holat','Sotilgan','Qisman qaytarilgan','Qaytarilgan','To‘lov','Naqd','Karta','Aralash','Qarzga','Hammasi','Yopish','Ism'],
  ru:['Фильтры','Сбросить','Применить','Название','Штрихкод','Категория','Цена','Остаток','В наличии','Да','Нет','Долг','Сумма','Дата','Статус','Продано','Частичный возврат','Возвращено','Оплата','Наличные','Карта','Смешанная','В долг','Все','Закрыть','Имя'],
  en:['Filters','Reset','Apply','Name','Barcode','Category','Price','Stock','Available','Yes','No','Debt','Amount','Date','Status','Sold','Partial return','Returned','Payment','Cash','Card','Mixed','Credit','All','Close','Customer name'],
};
export function Filters({kind,value,apply,lang,categories=[],balances=false}:{
  kind:'products'|'customers'|'sales';value:Criteria;apply:(v:Criteria)=>void;lang:Language;categories?:string[];balances?:boolean;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const t=copy[lang];
  const sortLabels={
    uz:['Saralash','Standart','Nomi A–Z','Nomi Z–A','Narx ↑','Narx ↓','Qoldiq ↑','Qoldiq ↓','Avval eskilari','Summa ↑','Summa ↓'],
    ru:['Сортировка','По умолчанию','Название А–Я','Название Я–А','Цена ↑','Цена ↓','Остаток ↑','Остаток ↓','Сначала старые','Сумма ↑','Сумма ↓'],
    en:['Sort','Default','Name A–Z','Name Z–A','Price ↑','Price ↓','Stock ↑','Stock ↓','Oldest first','Amount ↑','Amount ↓'],
  }[lang];
  const sorts=kind==='sales'?[8,9,10]:kind==='products'?[2,3,4,5,6,7]:[2,3];
  const count=Object.keys(value).length;
  const options=(name:keyof Criteria,title:string,list:string[],first?:number)=><label>{title}
    <select name={name} defaultValue={value[name]??''}><option value="">{t[23]}</option>
      {list.map((item,i)=><option value={item} key={item}>{first?t[first+i]:item}</option>)}</select></label>;
  function pair(label:string,low:keyof Criteria,high:keyof Criteria,type='number'){
    return <fieldset><legend>{label}</legend>{[low,high].map((key,i)=>
      <input key={key} type={kind==='customers'?'text':type} aria-label={label+(i?' max':' min')} name={key} placeholder={i?'Max':'Min'}
        min={type==='number'?0:undefined} pattern={kind==='customers'?'[0-9]+':undefined} inputMode={kind==='customers'?'numeric':undefined} step={low==='stockMin'?'0.001':1} defaultValue={value[key]??''}/>)}</fieldset>;
  }
  return <>
    <button type="button" aria-haspopup="dialog" onClick={()=>{dialog.current?.querySelector('form')?.reset();dialog.current?.showModal();}}>
      <SlidersHorizontal size={16}/>{t[0]}{count>0?' · '+count:''}
    </button>
    <dialog ref={dialog} className="notice-dialog retail-filters" aria-label={t[0]}>
      <form key={JSON.stringify(value)} onSubmit={e=>{
        e.preventDefault();
        const fields=Object.fromEntries([...new FormData(e.currentTarget)].map(([k,v])=>[k,String(v).trim()]).filter(([,v])=>v));
        apply(fields);dialog.current?.close();
      }}>
        <header className="notice-title"><h2>{t[0]}</h2><button type="button" aria-label={t[24]} onClick={()=>dialog.current?.close()}><X size={18}/></button></header>
        {kind!=='sales'&&<label>{kind==='products'?t[3]:t[25]}<input name="name" defaultValue={value.name}/></label>}
        {kind==='products'&&<>
          <label>{t[4]}<input name="code" defaultValue={value.code}/></label>
          {options('category',t[5],categories)}
          {pair(t[6]+' · UZS','min','max')}
          {pair(t[7],'stockMin','stockMax')}
          {options('availability',t[8],['yes','no'],9)}
        </>}
        {kind==='customers'&&balances&&<>
          {options('debt',t[11],['yes','no'],9)}
          {pair(t[11]+' · UZS','min','max')}
        </>}
        {kind==='sales'&&<>
          {pair(t[13]+' · Asia/Tashkent','from','to','date')}
          {pair(t[12]+' · UZS','min','max')}
          {options('status',t[14],['sold','partial','returned'],15)}
          {options('method',t[18],['cash','card','mixed','credit'],19)}
        </>}
        <label>{sortLabels[0]}<select name="sort" defaultValue={value.sort??''}>
          <option value="">{sortLabels[1]}</option>
          {sorts.map(i=><option key={i} value={['','','az','za','priceUp','priceDown','stockUp','stockDown','old','amountUp','amountDown'][i]}>{sortLabels[i]}</option>)}
        </select></label>
        <div className="controls"><button type="button" onClick={()=>{apply({});dialog.current?.close();}}>{t[1]}</button>
          <button className="primary-button">{t[2]}</button></div>
      </form>
    </dialog>
  </>;
}

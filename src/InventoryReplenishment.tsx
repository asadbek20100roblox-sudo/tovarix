import {useEffect,useMemo,useRef,useState} from 'react';
import {ClipboardList,Copy,PackageSearch} from 'lucide-react';
import type {Language} from './labels';
import {stockFloor} from './retail';
import {searchKey,unitLabel} from './units';
import {filterReplenishment,reorderText,replenishmentRows,selectedReorderLines,type ReplenishmentFilter,type ReplenishmentProduct,type ReplenishmentStock} from './replenishment';
import './replenishment.css';

const copy={
 uz:{
  title:'Zaxirani to‘ldirish',flagged:'Minimal yoki kam qoldiq',unknown:'Qoldiq noma’lum',notLoaded:'Qoldiqlar hali yuklanmagan.',
  snapshot:'Hozir yuklangan ma’lumotlar asosida. Buyurtma oldidan haqiqiy qoldiqni tekshiring.',offline:'Oflayn: oxirgi yuklangan ma’lumotlar eskirgan bo‘lishi mumkin. Buyurtma oldidan tekshiring.',
  defaultMinimum:'Minimal qoldiq belgilanmagan yoki noto‘g‘ri bo‘lsa, standart 5 olinadi.',purpose:'Bu faqat mahalliy xarid ro‘yxati: xarid yoki qoldiq o‘zgarmaydi.',
  search:'Nomi yoki shtrix-kod',filter:'Qoldiq holati',all:'Barcha ogohlantirishlar',out:'Omborda yo‘q',low:'Minimaldan kam',at:'Minimalga teng',
  current:'Qoldiq',minimum:'Minimal qoldiq',gap:'Yetishmaydi',select:'Tanlash',showStock:'Ombordagi tovarni ochish',noGap:'Musbat yetishmovchilik yo‘q.',checkUnknown:'Qoldiqlarni yangilang yoki haqiqiy miqdorni tekshiring.',
  selected:'Tanlangan mahsulotlar',selectShown:'Ko‘rsatilgan yetishmovchiliklarni tanlash',clear:'Tanlovni tozalash',copy:'Ro‘yxatni nusxalash',copied:'Ro‘yxat nusxalandi.',
  manual:'Avtomatik nusxalash imkoni yo‘q. Matnni belgilab nusxalang.',copyTitle:'Zaxirani to‘ldirish ro‘yxati',more:'Yana ko‘rsatish',none:'Mos mahsulotlar yo‘q.',
 },
 ru:{
  title:'Пополнение запасов',flagged:'На минимуме или ниже',unknown:'Остаток неизвестен',notLoaded:'Остатки ещё не загружены.',
  snapshot:'По текущему загруженному снимку. Проверьте фактический остаток перед заказом.',offline:'Офлайн: последний загруженный снимок может устареть. Проверьте остатки перед заказом.',
  defaultMinimum:'Если минимум не задан или некорректен, используется стандартное значение 5.',purpose:'Это локальный список для закупки: закупки не создаются, остатки не меняются.',
  search:'Название или штрихкод',filter:'Состояние остатка',all:'Все предупреждения',out:'Нет в наличии',low:'Ниже минимума',at:'На минимуме',
  current:'Остаток',minimum:'Минимум',gap:'Не хватает',select:'Выбрать',showStock:'Открыть товар на складе',noGap:'Положительного дефицита нет.',checkUnknown:'Обновите остатки или проверьте фактическое количество.',
  selected:'Выбрано товаров',selectShown:'Выбрать показанные дефициты',clear:'Очистить выбор',copy:'Копировать список',copied:'Список скопирован.',
  manual:'Автокопирование недоступно. Выделите и скопируйте текст.',copyTitle:'Список пополнения запасов',more:'Показать ещё',none:'Подходящих товаров нет.',
 },
 en:{
  title:'Stock replenishment',flagged:'At or below minimum',unknown:'Stock unknown',notLoaded:'Stock has not loaded yet.',
  snapshot:'Based on the currently loaded snapshot. Check actual stock before ordering.',offline:'Offline: the last loaded snapshot may be outdated. Check stock before ordering.',
  defaultMinimum:'If no valid minimum is set, the standard value of 5 is used.',purpose:'This is a local shopping checklist only: no purchase or stock change is made.',
  search:'Name or barcode',filter:'Stock status',all:'All alerts',out:'Out of stock',low:'Below minimum',at:'At minimum',
  current:'Stock',minimum:'Minimum',gap:'Gap to minimum',select:'Select',showStock:'Open item in stock',noGap:'No positive gap.',checkUnknown:'Refresh stock or verify the actual quantity.',
  selected:'Selected products',selectShown:'Select shown gaps',clear:'Clear selection',copy:'Copy list',copied:'List copied.',
  manual:'Automatic copying is unavailable. Select and copy the text.',copyTitle:'Stock replenishment list',more:'Show more',none:'No matching products.',
 },
} as const;
const filters=['all','out','low','at','unknown'] as const;

export function InventoryReplenishment({products,stock,loaded,online,lang,onOpen}:{
 products:readonly ReplenishmentProduct[];stock:readonly ReplenishmentStock[];loaded:boolean;online:boolean;lang:Language;onOpen:(id:string)=>void;
}){
 const t=copy[lang];
 const rows=useMemo(()=>loaded?replenishmentRows(products,stock,stockFloor):[],[loaded,products,stock]);
 const [query,setQuery]=useState('');
 const [filter,setFilter]=useState<ReplenishmentFilter>('all');
 const [limit,setLimit]=useState(20);
 const [selected,setSelected]=useState<string[]>([]);
 const [feedback,setFeedback]=useState<'idle'|'copied'|'manual'>('idle');
 const manual=useRef<HTMLTextAreaElement>(null);
 const filtered=filterReplenishment(rows,query,filter,searchKey);
 const shown=filtered.slice(0,limit);
 const positive=new Set(rows.filter(row=>row.gap!==null&&row.gap>0).map(row=>row.id));
 const selectedLines=selectedReorderLines(rows,selected);
 const shownPositive=shown.filter(row=>positive.has(row.id)).map(row=>row.id);
 const count=rows.filter(row=>row.status!=='unknown').length;
 const unknown=rows.length-count;
 const fmt=(n:number)=>new Intl.NumberFormat(lang,{maximumFractionDigits:3}).format(n);
 const context=online?t.snapshot:t.offline;
 const text=reorderText(selectedLines,t.copyTitle,context,fmt,u=>unitLabel(u,lang));
 useEffect(()=>{
   const valid=new Set(rows.filter(row=>row.gap!==null&&row.gap>0).map(row=>row.id));
   setSelected(previous=>previous.every(id=>valid.has(id))?previous:previous.filter(id=>valid.has(id)));
 },[rows]);
 useEffect(()=>{setFeedback('idle')},[text]);
 useEffect(()=>{if(feedback==='manual'){manual.current?.focus();manual.current?.select()}},[feedback]);
 async function copySelected(){
   if(!selectedLines.length)return;
   try{await navigator.clipboard.writeText(text);setFeedback('copied')}
   catch{setFeedback('manual')}
 }
 return <details className="replenishment-workbench">
  <summary className="replenishment-heading">
   <ClipboardList size={19} aria-hidden="true"/><strong>{t.title}</strong>
   {loaded?<span className="replenishment-counts"><span>{t.flagged}: {fmt(count)}</span>{unknown>0&&<span>{t.unknown}: {fmt(unknown)}</span>}</span>:<small>{t.notLoaded}</small>}
  </summary>
  {!loaded?<p role="status">{t.notLoaded}</p>:<>
   <p className="replenishment-source" role="status">{context}</p>
   <small>{t.defaultMinimum} {t.purpose}</small>
   <div className="replenishment-filters">
    <label>{t.search}<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(20)}}/></label>
    <label>{t.filter}<select value={filter} onChange={e=>{setFilter(e.target.value as ReplenishmentFilter);setLimit(20)}}>
      {filters.map(key=><option key={key} value={key}>{t[key]}</option>)}
    </select></label>
   </div>
   <div className="replenishment-selection">
    <strong>{t.selected}: {fmt(selectedLines.length)}</strong>
    <button type="button" disabled={!shownPositive.some(id=>!selected.includes(id))}
      onClick={()=>setSelected(previous=>[...new Set([...previous,...shownPositive])])}>{t.selectShown}</button>
    <button type="button" disabled={!selectedLines.length} onClick={()=>setSelected([])}>{t.clear}</button>
    <button type="button" className="primary-button" disabled={!selectedLines.length} onClick={()=>void copySelected()}><Copy size={16} aria-hidden="true"/>{t.copy}</button>
   </div>
   {feedback==='copied'&&<p role="status">{t.copied}</p>}
   {feedback==='manual'&&selectedLines.length>0&&<label className="replenishment-copy">{t.manual}<textarea ref={manual} readOnly value={text}/></label>}
   {!shown.length&&<p role="status">{t.none}</p>}
   <ul className="replenishment-list">
    {shown.map(row=>{
      const unit=unitLabel(row.unit,lang);
      const quantity=(value:number|null)=>value===null?'—':fmt(value)+' '+unit;
      return <li key={row.id} className="replenishment-row">
       <div className="replenishment-identity"><strong>{row.name}</strong>{row.barcode&&<small>{row.barcode}</small>}
        <span className={'replenishment-status '+(row.status==='unknown'?'neutral':row.status==='out'?'replenishment-out':'warning')}>{t[row.status]}</span>
       </div>
       <dl>
        <div><dt>{t.current}</dt><dd>{quantity(row.quantity)}</dd></div>
        <div><dt>{t.minimum}</dt><dd>{quantity(row.minimum)}</dd></div>
        <div><dt>{t.gap}</dt><dd>{quantity(row.gap)}</dd></div>
       </dl>
       <div className="replenishment-actions">
        {positive.has(row.id)?<label><input type="checkbox" checked={selected.includes(row.id)} aria-label={t.select+' · '+row.name}
          onChange={e=>{const checked=e.currentTarget.checked;setSelected(old=>checked?[...new Set([...old,row.id])]:old.filter(id=>id!==row.id))}}/>{t.select}</label>:row.status!=='unknown'&&<small>{t.noGap}</small>}
        {row.status==='unknown'?<small>{t.checkUnknown}</small>:<button type="button" aria-label={t.showStock+' · '+row.name} onClick={()=>onOpen(row.id)}><PackageSearch size={17} aria-hidden="true"/>{t.showStock}</button>}
       </div>
      </li>;
    })}
   </ul>
   {shown.length<filtered.length&&<button type="button" className="block" onClick={()=>setLimit(n=>n+20)}>{t.more} · {fmt(shown.length)}/{fmt(filtered.length)}</button>}
  </>}
 </details>;
}

import { useRef, useState } from 'react';
import { ArrowDown,ArrowUp,Barcode,ClipboardCheck,Plus,ScanBarcode,Star,X,SlidersHorizontal } from 'lucide-react';
import {icons,type Access} from './navigation';
import type {Language} from './labels';

const copy={
 uz:['Yangi savdo','Mahsulot qo‘shish','Shtrix-kod skanerlash','Tovar qabul qilish','Xarajat qo‘shish','Qarzni to‘lash','Inventarizatsiya','Narxnoma yaratish','Mijoz qo‘shish','Qarz yozish','Sozlash','Sevimli','Yuqoriga','Pastga','Tayyor'],
 ru:['Новая продажа','Добавить товар','Сканировать код','Приёмка','Добавить расход','Погашение долга','Инвентаризация','Создать ценник','Добавить клиента','Записать долг','Настроить','Избранное','Выше','Ниже','Готово'],
 en:['New sale','Add product','Scan barcode','Receive goods','Add expense','Repay debt','Stocktake','Create label','Add customer','New debt','Customize','Favorite','Move up','Move down','Done']
};
const tabs=[1,2,1,10,12,15,3,2,6,15];
const ids=tabs.map((_,i)=>i);
type Pref={order:number[];stars:number[]};
function load(key:string):Pref{
 try{
  const saved=JSON.parse(localStorage.getItem(key)??'null');
  if(Array.isArray(saved?.order)&&Array.isArray(saved.stars))
   return {order:[...new Set<number>([...saved.order,...ids].filter(i=>ids.includes(i)))],stars:ids.filter(i=>saved.stars.includes(i))};
 }catch{/* storage disabled */}
 return {order:ids,stars:[]};
}
export function QuickActions({scope,lang,title,close,quick,scan,access,go,demo,labels}:{
 scope:string;lang:Language;title:string;close:string;quick:number[];scan?:()=>void;access:(id:number)=>Access;go:(tab:number)=>void;demo:boolean;labels:boolean;
}){
 const key='tovarix.quick.v1.'+scope;
 const [pref,set]=useState(()=>load(key));
 const [edit,toggle]=useState(false);
 const panel=useRef<HTMLDialogElement>(null);
 const t=copy[lang];
 const available=pref.order.filter(i=>access(tabs[i])==='open'&&(i===2?!!scan:i===7?labels:quick.includes(tabs[i]))&&!(demo&&i===9));
 const shown=edit?available:available.slice().sort((a,b)=>Number(pref.stars.includes(b))-Number(pref.stars.includes(a)));
 function save(next:Pref){set(next);try{localStorage.setItem(key,JSON.stringify(next))}catch{/* session only */}}
 function move(i:number,other:number){
  save({...pref,order:pref.order.map(n=>n===i?other:n===other?i:n)});
 }
 function run(i:number){
  panel.current?.close();
  if(i===2&&scan){scan();return}
  go(demo&&i===5?4:tabs[i]);
  const selector=['','.create-product input,details.demo-add summary','','.purchase-entry select','.expense-entry input','.debt-filter,.demo-ledger','.count-stock summary','.label-action','form.contact-entry input','[data-new-debt]'][i];
  if(selector)requestAnimationFrame(()=>{
   const el=Array.from(document.querySelectorAll<HTMLElement>(selector)).find(node=>node.getClientRects().length);
   if(!el)return;
   if(i===9){el.click();return}
   if(el.matches('summary')&&el.parentElement instanceof HTMLDetailsElement)el.parentElement.open=true;
   el.scrollIntoView({block:'center'});el.focus({preventScroll:true});
  });
 }
 if(!available.length)return null;
 return <>
  <button type="button" className="icon-button quick-add" aria-label={title} onClick={()=>panel.current?.showModal()}><Plus size={20}/></button>
  <dialog ref={panel} className="retail-dialog shortcuts" aria-label={title} onClose={()=>toggle(false)} onClick={e=>{if(e.target===e.currentTarget){
     const box=e.currentTarget.getBoundingClientRect();
     if(e.clientY<box.top||e.clientY>box.bottom||e.clientX<box.left||e.clientX>box.right)panel.current?.close();
    }}}>
   <header><strong>{title}</strong><button onClick={()=>toggle(!edit)} aria-pressed={edit}><SlidersHorizontal size={16}/>{t[edit?14:10]}</button><button className="icon-button" aria-label={close} onClick={()=>panel.current?.close()}><X size={19}/></button></header>
   <div className={'quick-grid'+(edit?' editing':'')}>{shown.map((i,j)=>{
    const Icon=i===2?ScanBarcode:i===6?ClipboardCheck:i===7?Barcode:icons[tabs[i]];
    const star=pref.stars.includes(i);
    return edit?<div key={i}><span>{t[i]}</span>
      <button aria-label={t[11]+' · '+t[i]} aria-pressed={star} onClick={()=>save({...pref,stars:star?pref.stars.filter(n=>n!==i):[...pref.stars,i]})}><Star size={16} fill={star?'currentColor':'none'}/></button>
      <button disabled={!j} aria-label={t[12]+' · '+t[i]} onClick={()=>move(i,shown[j-1])}><ArrowUp size={16}/></button>
      <button disabled={j===shown.length-1} aria-label={t[13]+' · '+t[i]} onClick={()=>move(i,shown[j+1])}><ArrowDown size={16}/></button></div>
     :<button key={i} onClick={()=>run(i)}><Icon size={19}/>{t[i]}{star&&<Star size={13} fill="currentColor"/>}</button>;
   })}</div>
  </dialog>
 </>;
}

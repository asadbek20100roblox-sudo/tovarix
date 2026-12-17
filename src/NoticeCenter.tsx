import {useEffect,useRef,useState} from 'react';
import {Bell,CheckCheck,EyeOff,Package,Settings2,X,Undo2,Radio,CalendarDays,Target,Sparkles,CreditCard} from 'lucide-react';
import type {Language} from './labels';
import './smart.css';

const words={
 uz:['Bildirishnomalar','Barchasi','O‘qilmagan','Muhim','Tizim','Bugun','Kecha','Avvalgi','Hammasini o‘qilgan deb belgilash','Yashirish','Qaytarish','Tarix','Sozlamalar','Hozircha xabar yo‘q','Yopish','Mahsulot kamaymoqda','Mahsulot tugadi','Mahsulotni ko‘rish','Ombor','Moliya','Savdo','AI','Obuna','O‘qildi','Qoldiq','O‘qish','Ulanish tiklandi','Onlayn','Oddiy'],
 ru:['Уведомления','Все','Новые','Важные','Система','Сегодня','Вчера','Ранее','Прочитать все','Скрыть','Отменить','История','Настройки','Здесь пока нет уведомлений','Закрыть','Товар заканчивается','Товар закончился','К товару','Склад','Финансы','Продажи','AI','Подписка','Прочитано','Остаток','Прочитать','Связь восстановлена','В сети','Обычный'],
 en:['Notifications','All','Unread','Important','System','Today','Yesterday','Earlier','Mark all as read','Hide','Undo','History','Settings','No notifications here yet','Close','Running low','Out of stock','View product','Inventory','Finance','Sales','AI','Subscription','Read','Stock','Read more','Connection restored','Online','Normal']
};
export type Notice={id:string;kind:0|1|2|3|4|5;title:string;body:string;created?:number;important?:boolean;action?:()=>void;label?:string};
export function stockNotice(lang:Language,p:{id:string;name:string;quantity:number;unit?:string},action:()=>void):Notice{
 const w=words[lang];
 const unit=!p.unit||p.unit==='piece'?{uz:'dona',ru:'шт.',en:'pcs'}[lang]:p.unit;
 return {id:'p:'+p.id+':'+p.quantity,kind:0,title:w[p.quantity<=0?16:15],body:p.name+' · '+w[24]+': '+p.quantity.toLocaleString(lang)+' '+unit,important:p.quantity<=0,label:w[17],action};
}
type RecordState={time:number;read?:boolean;hidden?:boolean};
type Prefs={events:Record<string,RecordState>;muted:number[]};
const day=(time:number)=>Math.floor((time+18000000)/86400000);
export function NoticeCenter({lang,scope,items,online}:{lang:Language;scope:string;items:Notice[];online:boolean}){
 const w=words[lang], key='tovarix.notices.'+scope;
 const [prefs,set]=useState<Prefs>(()=>{try{const p=JSON.parse(localStorage.getItem(key)||'null');if(p?.events&&Array.isArray(p.muted))return p;}catch{/* storage disabled */}return {events:{},muted:[]}});
 const dialog=useRef<HTMLDialogElement>(null), start=useRef(0),previous=useRef(online);
 const [open,setOpen]=useState(false);
 const [back,setBack]=useState(0);
 const [view,select]=useState(1),[undo,setUndo]=useState('');
 useEffect(()=>{if(online&&!previous.current)setBack(Date.now());previous.current=online},[online]);
 useEffect(()=>{
   function settings(){select(12);setOpen(true);dialog.current?.showModal()}
   window.addEventListener('tv-notice-settings',settings);
   return ()=>window.removeEventListener('tv-notice-settings',settings);
 },[]);
 const all=back?[{id:'net:'+back,kind:3 as const,title:w[26],body:w[27]},...items]:items;
 const ids=JSON.stringify(all.map(i=>i.id));
 useEffect(()=>{
   const keys:string[]=JSON.parse(ids);
   set(old=>{
     const events={...old.events};
     for(const id of keys)events[id]??={time:Date.now()};
     const current=new Set(keys);
     for(const id of Object.keys(events))if(!current.has(id)&&Date.now()-events[id].time>30*86400000)delete events[id];
     return {...old,events};
   });
 },[ids]);
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(prefs))}catch{/* session only */}},[prefs,key]);
 const rows=all.map(n=>({...n,...prefs.events[n.id],time:n.created||prefs.events[n.id]?.time})).filter(n=>!prefs.muted.includes(n.kind)&&n.time).sort((a,b)=>b.time-a.time);
 const unread=rows.filter(n=>!n.hidden&&!n.read);
 const visible=rows.filter(n=>view===11?n.hidden:!n.hidden&&(view===1||view===2&&!n.read||view===3&&n.important||view===4&&n.kind===3));
 function mark(keys:string[],patch:Partial<RecordState>){
   set(old=>{const events={...old.events};for(const id of keys)events[id]={...events[id],...patch};return {...old,events}});
 }
 const cats=[w[18],w[19],w[20],w[4],w[21],w[22]];
 const close=()=>dialog.current?.close();
 return <><button type="button" className="icon-button bell-button" aria-label={w[0]} onClick={()=>{select(1);setOpen(true);dialog.current?.showModal()}}><Bell size={19}/>{!!unread.length&&<b>{unread.length>99?'99+':unread.length}</b>}</button>
 <dialog className="smart-sheet" onClose={()=>setOpen(false)} ref={dialog} aria-label={w[0]} onClick={e=>{if(e.target===e.currentTarget)close()}}>
 {open&&<div className="smart-panel">
 <header onPointerDown={e=>{start.current=e.clientY;if(!(e.target as Element).closest("button"))e.currentTarget.setPointerCapture(e.pointerId)}} onPointerUp={e=>{if(e.clientY-start.current>66)close()}}>
 <h2>{w[0]}</h2><button aria-label={w[12]} onClick={()=>select(view===12?1:12)}><Settings2/></button><button aria-label={w[14]} onClick={close}><X/></button></header>
 <div className="smart-tabs">{[1,2,3,4].map(i=><button key={i} aria-pressed={view===i} onClick={()=>select(i)}>{w[i]}</button>)}</div>
 <div className="smart-tools"><button disabled={!unread.length} onClick={()=>mark(unread.map(n=>n.id),{read:true})}><CheckCheck size={17}/>{w[8]}</button><button aria-pressed={view===11} onClick={()=>select(11)}>{w[11]}</button></div>
 <section className="smart-list">
 {view===12?cats.map((cat,i)=><label key={cat}><input type="checkbox" checked={!prefs.muted.includes(i)} onChange={()=>set({...prefs,muted:prefs.muted.includes(i)?prefs.muted.filter(k=>k!==i):[...prefs.muted,i]})}/>{cat}</label>):!visible.length?<p>{w[13]}</p>:[0,1,2].map(group=>{
 const subset=visible.filter(n=>Math.min(2,Math.max(0,day(Date.now())-day(n.time)))===group);
 return subset.length>0&&<div key={group}><h3>{w[5+group]}</h3>{subset.map(n=>{
 const Icon=[Package,CalendarDays,Target,Radio,Sparkles,CreditCard][n.kind];
 return <div className="smart-event" key={n.id} data-new={!n.read}>
 <Icon size={20}/><div><small>{cats[n.kind]} · {w[n.important?3:28]} · {new Date(n.time).toLocaleString(lang,{timeZone:'Asia/Tashkent',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})}</small>
 <strong>{n.title}</strong><span>{n.body}</span>
 <button onClick={()=>{mark([n.id],{read:true});if(n.action){close();n.action()}}}>{n.label??w[n.read?23:25]}</button></div>
 <button aria-label={w[n.hidden?10:9]} onClick={()=>{mark([n.id],{hidden:!n.hidden});setUndo(n.hidden?'':n.id)}}>{n.hidden?<Undo2 size={17}/>:<EyeOff size={17}/>}</button></div>
 })}</div>})}</section>
 {undo&&<button className="smart-undo" onClick={()=>{mark([undo],{hidden:false});setUndo('')}}><Undo2 size={18}/>{w[10]}</button>}
 </div>}</dialog></>
}

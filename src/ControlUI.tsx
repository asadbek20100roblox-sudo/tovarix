import {useState} from 'react';
import {Activity,ArrowLeftRight,Bell,Bot,Building2,ChevronDown,CreditCard,Headphones,House,Languages,LayoutGrid,Lock,LogOut,MessagesSquare,Palette,Receipt,Settings,ShieldCheck,SlidersHorizontal,Store,Ticket,Users,Wallet} from 'lucide-react';
import type {Language} from './labels';

export function ask(lang:Language,message:string,action?:string,confirmLabel?:string){
 const [yes,no]={uz:['Tasdiqlash','Bekor qilish'],ru:['Подтвердить','Назад'],en:['Confirm','Cancel']}[lang];
 const host=document.querySelector('main.control-workspace');
 if(!host)return Promise.resolve(false);
 return new Promise<boolean>(resolve=>{
  const box=document.createElement('dialog');
  box.className='cp-sheet';box.setAttribute('aria-labelledby','cp-confirm');
  const title=document.createElement('h3');title.id='cp-confirm';title.textContent=action||yes;
  const body=document.createElement('p');body.textContent=message;
  const cancel=document.createElement('button');cancel.textContent=no;cancel.onclick=()=>box.close();
  const submit=document.createElement('button');submit.textContent=confirmLabel??yes;submit.onclick=()=>box.close('ok');
  box.append(title,body,cancel,submit);host.append(box);
  box.onclose=()=>{box.remove();resolve(box.returnValue==='ok')};
  box.showModal();
 });
}

const groups=[[0],[1,2,3],[4,5,6,7],[8,11],[9,10],[14,12,13]];
const icons=[House,Users,Building2,Store,CreditCard,Receipt,ArrowLeftRight,Ticket,Bot,Headphones,Bell,SlidersHorizontal,Activity,Lock,Settings];
const categories=[LayoutGrid,Users,Wallet,Bot,MessagesSquare,Settings];
export function Navigation({lang,labels,selected,choose,busy,logout,preferences,admin}:{lang:Language;labels:readonly string[];selected:number;choose:(index:number)=>void;busy:boolean;logout:()=>void;preferences:React.ReactNode;admin:string}){
 const names={uz:['Bosh sahifa','Mijozlar','Moliya','AI va funksiyalar','Aloqa','Sozlamalar','Hisobdan chiqish','Faoliyat tarixi','Til','Tashqi ko‘rinish','Profil va xavfsizlik'],ru:['Обзор','Клиенты','Финансы','AI и функции','Связь','Настройки','Выйти','История действий','Язык','Оформление','Профиль и защита'],en:['Home','Customers','Finance','AI and features','Communication','Settings','Sign out','Activity log','Language','Appearance','Profile and security']}[lang];
 const [open,expand]=useState(()=>groups.findIndex(g=>g.includes(selected)));
 return <>
 <div className="cp-brand"><img src="/app-192.png" alt=""/><div>TOVARIX<small>CONTROL</small></div></div>
 {groups.map((group,i)=>{
  const Icon=categories[i];
  return <div className="cp-group" key={i}>
  {i!==0&&<button type="button" aria-expanded={open===i} onClick={()=>expand(open===i?-1:i)}><Icon size={18}/>{names[i]}<ChevronDown size={16}/></button>}
  <div className="cp-links" data-open={i===0||open===i}><div inert={i!==0&&open!==i}>
  {group.map(n=>{const Item=icons[n];return <button type="button" key={n} disabled={busy} data-index={n} aria-current={selected===n?'page':undefined} onClick={()=>choose(n)}><Item size={17}/>{n===12?names[7]:n===14?names[10]:labels[n]}</button>})}
  {i===5&&<div className="cp-pref"><Languages size={16}/>{names[8]}<Palette size={16}/>{names[9]}{preferences}</div>}
  </div></div></div>
 })}
 <div className="cp-foot"><ShieldCheck size={18}/><span>{admin}<small>CONTROL · 1.0.4</small></span><button type="button" aria-label={names[6]} title={names[6]} onClick={()=>void ask(lang,names[6]+'?').then(ok=>{if(ok)logout()})}><LogOut size={18}/></button></div>
 </>
}

export function Distribution({lang,values}:{lang:Language;values:Record<string,number>}){
 const total=Object.values(values).reduce((n,v)=>n+v,0);
 const colors=['#326cf4','#16b7a3','#9363ef','#f5a741','#e65f95','#6098c8'];
 let start=0;
 const stops=Object.values(values).map((v,i)=>{const prev=start;start+=v*100/(total||1);return colors[i%6]+' '+prev+'% '+start+'%'});
 return <article className="cp-chart"><b>{{uz:'Tariflar bo‘yicha',ru:'Распределение тарифов',en:'Plan distribution'}[lang]}</b>
 <div className="cp-ring" style={{background:total?'conic-gradient('+stops.join(',')+')':'var(--border)'}}><strong>{total.toLocaleString(lang)}</strong></div>
 <div>{Object.entries(values).map(([name,value],i)=><p key={name}><i style={{background:colors[i%6]}}/>{name}<b>{value}</b></p>)}</div></article>
}

import {useEffect,useId,useState,type ReactNode} from 'react';
import {ArrowLeft,Bell,Building2,ChevronRight,Cloud,Languages,LogOut,Palette,Printer,Ruler,ShieldCheck,Sparkles,Tag,UserRound,Wallet,Send,Info} from 'lucide-react';
import {languageNames,type Language} from './labels';
import {units} from './units';
import {PalettePicker,type PaletteControls} from './ClientPalette';
import './retail.css';

export type Preferences={dark:boolean;theme:(v:boolean)=>void;language:(v:Language)=>void;logout?:()=>void;email?:string;phone?:string}&Partial<PaletteControls>;
const text={
 uz:['Mening profilim','Mening biznesim','Tashqi ko‘rinish','Til','Bildirishnomalar','Balans va obuna','Xavfsizlik','Sinxronlash','TOVARIX AI','O‘lchov birliklari','Kassa va uskunalar','Telegram hisobotlari','Shtrix-kod va narxnomalar','Ilova haqida','Hisobdan chiqish','Orqaga','Yorug‘','Qorong‘i','Tizim','Animatsiyani kamaytirish','Yuborilmagan operatsiyalar bor. Chiqasizmi?','Navbat','Do‘kon turi'],
 ru:['Мой профиль','Мой бизнес','Оформление','Язык','Уведомления','Баланс и подписка','Безопасность','Синхронизация','TOVARIX AI','Единицы измерения','Касса и оборудование','Отчёты Telegram','Штрихкоды и ценники','О приложении','Выйти','Назад','Светлая','Тёмная','Системная','Меньше анимации','Есть неотправленные операции. Выйти?','Очередь','Тип магазина'],
 en:['My profile','My business','Appearance','Language','Notifications','Balance and subscription','Security','Sync','TOVARIX AI','Units','Checkout and hardware','Telegram reports','Barcodes and labels','About','Sign out','Back','Light theme','Dark theme','System','Reduce motion','Unsynced operations remain. Sign out?','Queue','Shop type']
};
const appearanceMode={uz:'Ekran rejimi',ru:'Режим экрана',en:'Screen mode'};
const icons=[UserRound,Building2,Palette,Languages,Bell,Wallet,ShieldCheck,Cloud,Sparkles,Ruler,Printer,Send,Tag,Info];

export function useAppearance(setDark:(v:boolean)=>void){
 useEffect(()=>{
   const media=matchMedia('(prefers-color-scheme: dark)');
   function sync(){try{if(localStorage.getItem('tovarix.system')==='1')setDark(media.matches);document.documentElement.classList.toggle('tv-reduce',localStorage.getItem('tovarix.reduce')==='1')}catch{/* optional */}}
   sync();media.addEventListener('change',sync);
   return ()=>media.removeEventListener('change',sync);
 },[setDark]);
}

export function SettingsHub({lang,prefs,profile,shop,role,plan,children,unsynced=false,sections={},actions={},initialSection=-1}:{
 lang:Language;prefs:Preferences;profile:string;shop:string;role?:string;plan?:string;children?:ReactNode;unsynced?:boolean;
 sections?:Record<number,ReactNode>;actions?:Partial<Record<number,()=>void>>;initialSection?:number
}){
 const t=text[lang], [page,select]=useState(initialSection);
 const historyId=useId();
 const [reduce,motion]=useState(()=>document.documentElement.classList.contains('tv-reduce'));
 const [system,follow]=useState(()=>{try{return localStorage.getItem('tovarix.system')==='1'}catch{return false}});
 useEffect(()=>{
  const back=()=>{const entry=history.state?.tvSetting;select(entry?.id===historyId&&Number.isInteger(entry.page)?entry.page:-1)};
  window.addEventListener('popstate',back);
  return ()=>window.removeEventListener('popstate',back);
 },[historyId]);
 function open(i:number){
  if(actions[i])return actions[i]();
  if(location.protocol!=='file:')try{
   const entry=history.state?.tvSetting;
   const state={...history.state,tvSetting:{id:historyId,page:i}};
   // Reuse a list entry left by the explicit in-app Back button instead of
   // adding a new duplicate browser-history entry on every visit.
   if(entry?.id===historyId&&entry.page===-1)history.replaceState(state,'');
   else history.pushState(state,'');
  }catch{/* History may be restricted in an installed WebView. */}
  select(i);window.scrollTo(0,0);
 }
 function backToMenu(){
  // The application's visible Back button must work immediately, even if
  // the browser suppresses or delays popstate (mobile/PWA/history changes).
  select(-1);window.scrollTo(0,0);
  if(location.protocol!=='file:')try{
   const entry=history.state?.tvSetting;
   if(entry?.id===historyId&&entry.page===page)history.replaceState({...history.state,tvSetting:{id:historyId,page:-1}},'');
  }catch{/* Local navigation is already complete. */}
 }
 function theme(i:number){
  follow(i===18);
  try{localStorage.setItem('tovarix.system',i===18?'1':'0')}catch{/* optional */}
  prefs.theme(i===18?matchMedia('(prefers-color-scheme: dark)').matches:i===17);
 }
 const cards:Record<number,ReactNode>={
  0:<p>{[profile,prefs.email,prefs.phone].filter((v,i,a)=>v&&a.indexOf(v)===i).join(' · ')}</p>,
  2:<>{prefs.palette&&prefs.choosePalette&&<PalettePicker lang={lang} palette={prefs.palette} choosePalette={v=>{follow(false);prefs.choosePalette?.(v)}}/>}<h3>{appearanceMode[lang]}</h3><div className="controls appearance-mode-controls" role="group" aria-label={appearanceMode[lang]}>{[16,17,18].map(i=><button key={i} aria-pressed={system?i===18:i===(prefs.dark?17:16)} onClick={()=>theme(i)}>{t[i]}</button>)}</div>
  <label className="appearance-motion-control"><input type="checkbox" checked={reduce} onChange={e=>{const v=e.target.checked;motion(v);document.documentElement.classList.toggle('tv-reduce',v);try{localStorage.setItem('tovarix.reduce',v?'1':'0')}catch{/* optional */}}}/>{t[19]}</label></>,
  3:<select aria-label="Language" value={lang} onChange={e=>prefs.language(e.target.value as Language)}>{Object.entries(languageNames).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>,
  5:children,
  9:<div className="unit-list">{units.map(u=><span key={u.id}>{u.id} · {u.digits?'0.001':'1'}</span>)}</div>,...sections
 };
 const hints:Record<number,string|undefined>={0:role,1:shop,2:t[system?18:prefs.dark?17:16],3:languageNames[lang],5:plan,7:unsynced?t[21]:undefined,9:'kg · litr · m · dona',10:'UZS · 58 / 80 mm',12:'EAN · UPC · Code 128',13:'TOVARIX 1.0.5'};
 return <div className="settings-hub">
 {page<0?<><div className="retail-profile"><span>{profile.slice(0,1).toUpperCase()}</span><div><strong>{profile}</strong><small>{shop} · {role} {plan}</small></div></div>
 <div className="retail-links">{icons.map((Icon,i)=>cards[i]||actions[i]?<button key={i} data-setting={i} onClick={()=>open(i)}><Icon size={20}/><span>{t[i]}{hints[i]&&<small>{hints[i]}</small>}</span><ChevronRight size={17}/></button>:null)}</div>
 </>:<div key={page} className="retail-page"><button className="settings-back" onClick={backToMenu}><ArrowLeft size={18}/>{t[15]}</button><h2>{t[page]}</h2>{cards[page]}</div>}
 {prefs.logout&&<button className="retail-logout" onClick={()=>{if(!unsynced||window.confirm(t[20]))prefs.logout?.()}}><LogOut size={17}/>{t[14]}</button>}</div>
}

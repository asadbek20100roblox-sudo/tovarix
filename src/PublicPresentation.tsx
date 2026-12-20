import {useEffect,useRef,useState} from 'react';
import {ArrowRight,Play,X} from 'lucide-react';
import {Capacitor} from '@capacitor/core';


export const demoUrl='https://tovarix-retail-demo.vercel.app/';
export const signupUrl='https://tovarix-cloud.vercel.app/?signup=1';
const seenKey='tovarix.presentation.2026-12';
const scenes=[
 ['Do‘koningiz bir joyda','Savdo, ombor va hisobotlarni TOVARIX’da boshqaring.','overview'],
 ['Tezkor kassa','Shtrix-kod bilan toping, tortma mahsulot miqdorini kiriting va chekni saqlang.','checkout'],
 ['Ombor nazoratda','Qoldiqlarni kuzating, kamaygan mahsulotlarni biling va narxnoma tayyorlang.','stock'],
 ['Savdo natijalari','Tushum va yalpi foydani davr bo‘yicha ko‘ring.','finance'],
 ['Nasiya hisobi','Qarzlarni mijozlar bo‘yicha ko‘ring va to‘lovlarni qayd eting.','debt'],
 ['Do‘koningiz uchun AI','Ulangan do‘konlarda AI savdo va qoldiqlar haqidagi savollarga javob beradi.','ai'],
];
export const publicEntry=!location.hash&&[...new URLSearchParams(location.search).keys()].every(key=>key==='mode');
function autoPlay(){
 if(Capacitor.isNativePlatform()||matchMedia('(display-mode: standalone)').matches||
   (navigator as Navigator & {standalone?:boolean}).standalone||!publicEntry)return false;
 try{return !localStorage.getItem(seenKey)}catch{return false}
}

export function PublicPresentation({signup,demo}:{signup?:()=>void;demo?:()=>void}){
 const [open,setOpen]=useState(autoPlay);
 const [elapsed,setElapsed]=useState(0);
 const panel=useRef<HTMLElement>(null);
 function markSeen(){try{localStorage.setItem(seenKey,'1')}catch{/* Storage is optional. */}}
 useEffect(()=>{
   if(!open)return;
   markSeen();
   let time=0,last=performance.now();
   const timer=window.setInterval(()=>{
     const now=performance.now();
     if(!document.hidden)time+=now-last;
     last=now;
     setElapsed(Math.min(30,time/1000));
     if(time>=30000)window.clearInterval(timer);
   },125);
   function outside(event:Event){
     if(event.target instanceof Node&&!panel.current?.contains(event.target)&&
       (event.target instanceof Element && (event.type==='focusin' ? event.target.matches('input,textarea') : event.target.closest('button,a,input,select,summary'))))setOpen(false);
   }
   function escape(event:KeyboardEvent){if(event.key==='Escape')setOpen(false)}
   document.addEventListener('focusin',outside);
   document.addEventListener('click',outside);
   document.addEventListener('keydown',escape);
   return ()=>{clearInterval(timer);document.removeEventListener('focusin',outside);document.removeEventListener('click',outside);document.removeEventListener('keydown',escape)};
 },[open]);
 const completed=elapsed>=30;
 const [title,description,shot]=scenes[Math.min(5,Math.floor(elapsed/5))];
 const close=()=>setOpen(false);
 if(!open)return <button className="presentation-replay" type="button" onClick={event=>{event.stopPropagation();setElapsed(0);setOpen(true)}}><Play size={16}/> TOVARIX · 30 soniya</button>;
 return <section className="presentation" aria-label="TOVARIX taqdimoti" ref={panel} lang="uz">
   <div className="presentation-top"><span className="presentation-brand"><img src="/app-192.png" alt="" width={36} height={36}/>TOVARIX</span><button type="button" onClick={close}>O‘tkazib yuborish <X size={16}/></button></div>
   <progress max={30} value={elapsed} aria-label="Taqdimot jarayoni"/>
   <div className="presentation-scene" key={completed?'end':shot}>
     <div><h2>{completed?'TOVARIX’ni sinab ko‘ring':title}</h2>
       {!completed&&<p>{description}</p>}
       {completed&&<div className="presentation-actions">
         {demo?<button className="primary-button" onClick={()=>{close();demo()}}>Demo sinab ko‘rish</button>:<a className="primary-button" href={demoUrl}>Demo sinab ko‘rish</a>}
         {signup?<button onClick={()=>{close();signup()}}>Bepul ro‘yxatdan o‘tish <ArrowRight size={16}/></button>:<a href={signupUrl}>Bepul ro‘yxatdan o‘tish <ArrowRight size={16}/></a>}
       </div>}
     </div>
     <img src={'/presentation/'+(completed?'overview':shot)+'.webp'} width={570} height={300} alt="" decoding="async"/>
   </div>
 </section>;
}

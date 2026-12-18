import {useEffect,useRef} from 'react';
import {Crown,X,ArrowRight} from 'lucide-react';
import type {Language} from './labels';

const copy={
 uz:['30 kun bepul','PREMIUM imkoniyatlarini sinab ko‘ring','Savdo, ombor va tahlillarni bir joyda boshqaring.','Bepul sinab ko‘rish','FREE bilan davom etish','Sinov muddati tugagach, FREE tarifiga qaytasiz. Avtomatik to‘lov yo‘q.'],
 ru:['30 дней бесплатно','Попробуйте PREMIUM','Управляйте продажами, складом и аналитикой в одном месте.','Попробовать бесплатно','Продолжить с FREE','Через 30 дней вернётся тариф FREE. Автоматических списаний нет.'],
 en:['30 days free','Try PREMIUM','Manage sales, stock and analytics in one place.','Try for free','Continue with FREE','After 30 days you return to FREE. No automatic charges.']
};
export function PremiumWelcome({lang,choose}:{lang:Language;choose:(premium:boolean)=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const t=copy[lang];
 useEffect(()=>{const el=dialog.current!;el.showModal();return()=>el.close()},[]);
 return <dialog ref={dialog} className="trial-welcome" aria-labelledby="trial-title" onCancel={e=>{e.preventDefault();choose(false)}}>
  <button className="trial-x" type="button" aria-label={t[4]} onClick={()=>choose(false)}><X size={22}/></button>
  <div className="trial-crown"><Crown size={54} strokeWidth={1.6} fill="#ffbf32"/></div>
  <strong>{t[0]}</strong><h2 id="trial-title">{t[1]}</h2><p>{t[2]}</p>
  <button className="trial-start" onClick={()=>choose(true)}>{t[3]}<ArrowRight size={19}/></button>
  <button className="trial-skip" onClick={()=>choose(false)}>{t[4]}</button>
  <small>{t[5]}</small>
 </dialog>
}

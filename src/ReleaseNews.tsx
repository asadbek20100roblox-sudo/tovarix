import {useEffect,useState} from 'react';
import type {Language} from './labels';
const copy={
 uz:['Yangilanishlar','Yangiliklarni ko‘rish','Boshlash','Keyinroq','Yangilanishlar tarixi','Bildirishnomalar · filtrlar, tarix va mahsulotga o‘tish','Tariflarni solishtirish va AI savollari','Savdo vaqtida yangilashdan himoya','Ikki alohida PWA va yangi ikonalar','Ixcham mobil menyu'],
 ru:['Новые возможности!','Что изменилось','Начать','Позже','История обновлений','Уведомления · фильтры, история и переход к товару','Сравнение тарифов и вопросы AI','Защита от обновления во время продажи','Два приложения со своими иконками','Компактное мобильное меню'],
 en:['New features!','See changes','Start','Later','Release history','Notifications · filters, history and product links','Plan comparison and AI prompts','Update protection during checkout','Separate PWA icons','Compact mobile menu']
};
export function ReleaseNews({lang,user,history=false}:{lang:Language;user:string;history?:boolean}){
 const t=copy[lang],key='tovarix.news.smart-retail-105-26.'+user;
 const [visible,show]=useState(false);
 useEffect(()=>{try{if(!history&&!localStorage.getItem(key)&&!sessionStorage.getItem(key)&&!document.querySelector('dialog[open]')){show(true);sessionStorage.setItem(key,'1')}}catch{/* optional */}},[history,key]);
 function dismiss(later:boolean){try{(later?sessionStorage:localStorage).setItem(key,'1')}catch{/* optional */}show(false)}
 if(!history&&!visible)return null;
 return <aside className="smart-news">
 <small>TOVARIX 1.0.5 · Smart Retail</small>
 {!history&&<h2>{t[0]}</h2>}
 <details><summary>{t[history?4:1]}</summary><p>{{uz:'Excel eksporti va chek sozlamalari',ru:'Экспорт Excel и настройки чеков',en:'Excel export and receipt settings'}[lang]}</p><b>1.0.4</b><p>{{uz:'Narx tavsiyasi va ustama',ru:'Рекомендуемая цена и наценка',en:'Price suggestions and markup'}[lang]}</p><b>1.0.3</b><p>{{uz:'Tezkor amallar · sevimlilar va tartib',ru:'Быстрые действия · избранное и порядок',en:'Quick actions · favorites and ordering'}[lang]}</p><b>1.0.2 · 17.12.2026</b><p>{{uz:'Qo‘shimcha birliklar, ko‘p sotilgan mahsulotlar va narxnomalar',ru:'Дополнительные единицы, частые продажи и ценники',en:'Additional units, frequently sold items and price labels'}[lang]}</p><p>{{uz:'Obuna muddati, to‘lovlar tarixi va arizalarni tasdiqlash',ru:'Срок подписки, история платежей и подтверждение заявок',en:'Subscription dates, payment history and request confirmation'}[lang]}</p><b>1.0.1</b><p>{{uz:'Ixcham menyu, sozlamalar, vazn va qaytim hisoblagichi',ru:'Компактное меню, настройки, расчёт веса и сдачи',en:'Compact navigation, settings, weight and change calculators'}[lang]}</p><b>1.3.0</b><ul>{t.slice(5,8).map(item=><li key={item}>{item}</li>)}</ul>
 <p>1.2.2 · {t[8]}</p><p>1.2.1 · {t[9]}</p></details>
 {!history&&<div className="controls"><button className="primary-button" onClick={()=>dismiss(false)}>{t[2]}</button><button onClick={()=>dismiss(true)}>{t[3]}</button></div>}</aside>
}

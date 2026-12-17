import {useState} from 'react';
import {validScale,type ScaleProfile} from './barcode-lookup';
import type {Language} from './labels';

export function scaleProfile(scope:string){
 try{
  const p=JSON.parse(localStorage.getItem('tv.scale.'+scope)||'null');
  if(validScale(p))return p as ScaleProfile;
 }catch{/* unavailable */}
}
export function ScaleSettings({scope,lang}:{scope:string;lang:Language}){
 const [p,set]=useState<ScaleProfile>(()=>scaleProfile(scope)??{mask:'20PPPPPVVVVV',digits:3,unit:'kg'});
 const [status,report]=useState(()=>scaleProfile(scope)?4:5);
 const t={
  uz:['Tarozi · bu qurilma','P — artikul, V — vazn yoki summa. Oxirgi raqam avtomatik tekshiriladi.','Kasr xonalari','Saqlash','Faol','O‘chiq','O‘chirish','Saqlanmadi'],
  ru:['Весы на этом устройстве','P — артикул, V — вес или сумма. Последняя цифра проверяется автоматически.','Десятичные знаки','Сохранить','Активно','Отключено','Отключить','Не сохранено'],
  en:['Scale on this device','P is SKU, V is weight or amount. The last digit is checked automatically.','Decimals','Save','Active','Disabled','Disable','Not saved']
 }[lang];
 function save(enabled:boolean){
  const key='tv.scale.'+scope;
  try{if(enabled)localStorage.setItem(key,JSON.stringify(p));else localStorage.removeItem(key);report(enabled?4:5)}catch{report(7)}
 }
 return <section><h3>{t[0]}</h3><small>{t[1]}</small>
 <label>EAN-13 · 20PPPPPVVVVV<input maxLength={12} value={p.mask} onChange={e=>{set({...p,mask:e.target.value.toUpperCase()});report(7)}}/></label>
 <select aria-label="kg / UZS" value={p.unit} onChange={e=>{set({...p,unit:e.target.value as ScaleProfile['unit'],digits:e.target.value==='kg'?3:0});report(7)}}><option>kg</option><option>UZS</option></select>
 <label>{t[2]}<select disabled={p.unit==='UZS'} value={p.digits} onChange={e=>{set({...p,digits:Number(e.target.value)});report(7)}}>{[0,1,2,3].map(d=><option key={d}>{d}</option>)}</select></label>
 <div className="controls"><button disabled={!validScale(p)} onClick={()=>save(true)}>{t[3]}</button><button onClick={()=>save(false)}>{t[6]}</button></div><p role="status">{t[status]}</p></section>
}

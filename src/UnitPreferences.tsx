import {useState} from 'react';
import type {Language} from './labels';
import {customUnit,unitLabel,units} from './units';

export function readUnits(key:string):string[]{
 try{
  const data:unknown=JSON.parse(localStorage.getItem(key)??'[]');
  if(Array.isArray(data))return data.filter(v=>typeof v==='string'&&customUnit(v)===v).slice(0,50);
 }catch{/* optional device storage */}
 return [];
}
export function UnitPreferences({lang,custom,save}:{lang:Language;custom:string[];save:(v:string[])=>void}){
 const [raw,input]=useState('');
 const id=customUnit(raw);
 const t={
  uz:['Shu qurilmadagi qo‘shimcha birliklar','Qisqa nom','Qo‘shish','Faqat butun miqdor. O‘chirish eski mahsulot va cheklarga ta’sir qilmaydi.','O‘chirish'],
  ru:['Дополнительные единицы на устройстве','Обозначение','Добавить','Только целые количества. Удаление не изменит товары и старые чеки.','Удалить'],
  en:['Extra units on this device','Short name','Add','Whole quantities only. Removing a shortcut preserves existing products and receipts.','Remove']
 }[lang];
 return <><div className="unit-list">{units.map(u=><span key={u.id}>{unitLabel(u.id,lang)} · {u.digits?'0.001':'1'}</span>)}</div>
 <h3>{t[0]}</h3><small>{t[3]}</small>
 <form onSubmit={e=>{e.preventDefault();if(id&&!custom.includes(id)&&custom.length<50){save([...custom,id]);input('')}}}>
 <label>{t[1]}<input value={raw} maxLength={16} onChange={e=>input(e.target.value)}/></label>
 <button disabled={!id||custom.includes(id)||custom.length>=50}>{t[2]}</button></form>
 {custom.map(v=><button key={v} onClick={()=>save(custom.filter(u=>v!==u))}>{v} · {t[4]}</button>)}</>;
}

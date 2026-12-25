import {useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {ask} from './ControlUI';
import type {Language} from './labels';
import {plans} from './plans';
import {businessId,findTerm} from './subscription-guard';
import {tashkentDatePreset,validPaidDay} from './control-directory-view';
import './control-directory.css';

type Row=Record<string,unknown>;
const labels={
 uz:['Tarif','Tanlang','Sabab (kamida 4 belgi)','Amal qilish sanasi','Tasdiqlash','Sinov muddatini hozir tugatish','To‘langan muddat hozir tugaydi. Pul avtomatik qaytarilmaydi.','Avval sinov muddatini tugating.','To‘langan muddat qisqaradi. Foydalanilmagan vaqt uchun pul qaytarilmaydi.','Tarif o‘zgardi. Qayta tekshiring.','Natija tasdiqlanmadi. Holatni tekshiring.','Amaldagi tarif','Kelajakdagi sanani tanlang (5 yilgacha).','Amalga oshirildi','Sinov','Tarifni tekshirish'],
 ru:['Тариф','Выберите','Причина (от 4 символов)','Действует до','Подтвердить','Завершить пробный период сейчас','Оплаченный срок закончится сейчас. Автоматического возврата денег нет.','Сначала завершите пробный период.','Оплаченный срок сократится. Возврата за оставшееся время не будет.','Условия изменились. Проверьте тариф ещё раз.','Результат не подтверждён. Проверьте статус.','Текущий тариф','Выберите будущую дату в пределах пяти лет.','Выполнено','Пробный период','Проверить тариф'],
 en:['Plan','Select','Reason (at least 4 characters)','Valid until','Confirm','End trial now','Paid access will end immediately. No automatic refund.','End the trial first.','Paid access will end earlier. Unused time will not be refunded.','Terms changed. Review the plan again.','Unconfirmed. Check the current status.','Current plan','Choose a future date within five years.','Done','Trial','Check plan']
};
export function ControlTerm({client,row,lang,search,offset,busy,setBusy,update,notify}:{
 client:SupabaseClient;row:Row;lang:Language;search:string;offset:number;busy:boolean;setBusy:(b:boolean)=>void;update:(rows:Row[])=>void;notify:(s:string)=>void
}){
 const t=labels[lang], id=String(row.id);
 const [plan,select]=useState(''),[error,fail]=useState('');
 const lock=useRef(false);
 const [expiry,setExpiry]=useState('');
 const paid=Date.parse(String(row.paid_until))>Date.now();
 const trial=Date.parse(String(row.trial_until))>Date.now();
 const free=plan==='FREE';
 const switching=paid&&!!plan&&!free&&plan!==row.plan;
 const note={
   uz:['Tarif darhol o‘zgaradi. Pul yechilmaydi va qaytarilmaydi.','Amaldagi tugash vaqti saqlanadi','Yangi tugash sanasi (ixtiyoriy)'],
   ru:['Тариф изменится сразу. Списаний и возвратов не будет.','Сохраняется текущий срок до','Новая дата окончания (необязательно)'],
   en:['The plan changes immediately. No charge or refund.','Keep current expiry','New end date (optional)']
 }[lang];
 const preset={uz:{days:(n:number)=>'Bugundan '+n+' kun',clear:'Joriy muddatni saqlash',preview:'Yangi tugash vaqti',old:'Joriy muddat',scope:'Toshkent vaqti · faqat ko‘rib chiqish'},ru:{days:(n:number)=>n+' дней от сегодня',clear:'Оставить текущий срок',preview:'Предварительный новый срок',old:'Текущий срок',scope:'Время Ташкента · только предварительный расчёт'},en:{days:(n:number)=>n+' days from today',clear:'Keep existing expiry',preview:'New expiry preview',old:'Current expiry',scope:'Tashkent time · preview only'}}[lang];
 const date=(value:unknown)=>new Date(String(value)).toLocaleString(lang,{timeZone:'Asia/Tashkent',dateStyle:'medium',timeStyle:'short'});
 const shorten={uz:'Muddatni qisqartirish',ru:'Сократить срок',en:'Shorten paid term'}[lang];
 const earlier=(value:string)=>paid&&Date.parse(value)<Date.parse(String(row.paid_until));
 const previewUntil=expiry?validPaidDay(expiry):switching?String(row.paid_until):null;
 async function read(){
   const page=async(n:number,q='')=>{
     const r=await client.rpc('control_platform',{p_area:'subscriptions',p_search:q,p_offset:n});
     if(r.error||!Array.isArray(r.data))throw Error();
     return r.data;
   };
   const rows:Row[]=businessId(search)?[await findTerm(id,page)]:await page(offset,search);
   const current=rows.find(r=>r?.id===id);
   if(!current)throw Error();
   return {rows,current};
 }
 async function submit(form:HTMLFormElement,end=false,refresh=false){
   if(lock.current||busy)return;
   fail('');
   const values=new FormData(form),reason=String(values.get('reason')??'').trim();
   const chosen=values.get('until');
   const preserve=switching&&!chosen;
   // Pass the original timestamp through, including its fractional seconds and offset.
   const until=preserve?String(row.paid_until):(validPaidDay(String(chosen??''))??'');
   const action=end||free&&trial?'end-trial':free?'cancel-plan':'grant-plan';
   const target=end?(paid?String(row.plan):'FREE'):plan;
   if(!refresh){
     if(reason.length<4||reason.length>300)return fail(t[2]);
     if(!end&&trial&&(!free||paid))return fail(t[7]);
     if(action==='grant-plan'){
       const max=new Date();max.setUTCFullYear(max.getUTCFullYear()+5);
       if(!plans.some(p=>p.id===plan)||!(Date.parse(until)>Date.now()&&Date.parse(until)<=max.getTime()))return fail(t[12]);

     }
   }
   lock.current=true;
   try{
     if(!refresh){
       const reducing=action==='grant-plan'&&earlier(until);
       const dates=paid&&!preserve?date(row.paid_until)+' → ':'';
       const warning=action==='end-trial'?t[5]:action==='cancel-plan'?t[6]:dates+date(until)+' (Tashkent)';
       const message=[row.name,row.effective_plan+' → '+target,preserve?note[1]:'',warning,
         reducing?t[8]:switching?note[0]:'',reason].filter(Boolean).join(' · ');
       if(!await ask(lang,message,reducing?shorten:t[0],reducing?shorten:undefined))return;
     }
     setBusy(true);
     const before=await read();
     if(refresh){update(before.rows);return}
     if(['name','paid_until','plan','trial_until','effective_plan'].some(k=>before.current[k]!==row[k])||
        paid!==(Date.parse(String(row.paid_until))>Date.now())||trial!==(Date.parse(String(row.trial_until))>Date.now())){
       update(before.rows);notify(t[9]);return;
     }
     const result=await client.rpc('control_platform',{p_area:'subscriptions',p_search:'',p_offset:0,p_command:action,
       p_payload:action==='grant-plan'?{id,reason,plan,until}:{id,reason}});
     if(result.error)throw Error();
     const {rows,current}=await read();
     update(rows);
     if(current.effective_plan!==target||
        (action==='grant-plan'&&(current.plan!==plan||Date.parse(String(current.paid_until))!==Date.parse(until)))||
        (action==='cancel-plan'&&(current.paid_until!==null||current.plan!=='FREE'))||
        (action==='end-trial'&&!(Date.parse(String(current.trial_until))<=Date.now()+5000))){
       notify(t[10]);return;
     }
     form.reset();setExpiry('');select('');notify(t[13]+' · '+target);
   }catch{fail(t[10])}finally{lock.current=false;setBusy(false)}
 }
 return <details className="term-editor"><summary>{t[0]}{trial?' · '+t[14]+' · '+date(row.trial_until):paid?' · '+date(row.paid_until):''}</summary>
   <form onSubmit={e=>{e.preventDefault();void submit(e.currentTarget)}}>
     <strong>{t[11]} · {String(row.effective_plan)}</strong>
     {trial&&<span>{t[14]} · {date(row.trial_until)}</span>}
     {paid&&<span>{String(row.plan)} · {date(row.paid_until)}</span>}
     <label>{t[0]}<select name="plan" required disabled={busy} value={plan} onChange={e=>{select(e.target.value);setExpiry('');fail('')}}>
       <option value="" disabled>{t[1]}</option>{plans.map(p=><option key={p.id}>{p.id}</option>)}
     </select></label>
     {switching&&!trial&&!expiry&&<small>{note[0]} {note[1]} · {date(row.paid_until)} (Tashkent)</small>}
     {plan&&!free&&<label key={plan}>{switching?note[2]:t[3]} · Tashkent<input name="until" type="date" value={expiry} onChange={e=>{setExpiry(e.target.value);fail('')}} required={!switching} disabled={busy}/></label>}
     {plan&&!free&&!trial&&<div className="term-presets" aria-label={t[3]}>
       {[7,30,90].map(days=><button key={days} type="button" disabled={busy} onClick={()=>{setExpiry(tashkentDatePreset(days));fail('')}}>{preset.days(days)}</button>)}
       {switching&&<button type="button" disabled={busy||!expiry} onClick={()=>{setExpiry('');fail('')}}>{preset.clear}</button>}
     </div>}
     {plan&&!free&&!trial&&previewUntil&&<div className="term-preview" role="status"><strong>{preset.preview} · {date(previewUntil)}</strong>{paid&&<small>{preset.old} · {date(row.paid_until)}</small>}<small>{preset.scope}</small></div>}
     {plan&&!free&&!trial&&expiry&&previewUntil&&earlier(previewUntil)&&<small role="status">{t[8]}</small>}
     {free&&!trial&&!paid&&<small>FREE · {t[11]}</small>}
     {free&&paid&&!trial&&<p>{t[6]}</p>}
     {trial&&plan&&(!free||paid)&&<p>{t[7]}</p>}
     <label>{t[2]}<input name="reason" minLength={4} maxLength={300} required disabled={busy}/></label>
     <button type="submit" disabled={busy||!plan||(free&&!trial&&!paid)||(trial&&(!free||paid))}>{t[4]} {plan}</button>
     {trial&&(!free||paid)&&<button type="button" disabled={busy} onClick={e=>void submit(e.currentTarget.form!,true)}>{t[5]} → {paid?String(row.plan):'FREE'}</button>}
     {error&&<span role="alert">{error}</span>}
     <button type="button" disabled={busy} onClick={e=>void submit(e.currentTarget.form!,false,true)}>{t[15]}</button>
   </form>
 </details>
}

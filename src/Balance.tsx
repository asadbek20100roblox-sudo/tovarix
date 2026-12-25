import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
import {plans} from './plans';
import './balance.css';

export const walletEnabled=import.meta.env.VITE_BALANCE_74==='1';
const titles={
 uz:['Balans va obuna','To‘langan','Bonus','Tarix','Amal','Tarif','Oy','Kun','Sabab','O‘tkazma raqami','Tekshirish','Tasdiqlash','Orqaga','Mablag‘ yetarli emas','Obuna muddati tugamoqda','Yangilash','Amal bajarilmadi. Tarixni tekshiring.','Keyingi balans','Qolgan muddat uchun qaytariladi','Avtomatik uzaytirish','Faol','O‘chiq','Amal bajarildi','Avvalgi','Xarid sinov muddatini tugatadi va avtomatik uzaytirishni o‘chiradi. Avval bonus sarflanadi.','Ushbu tarif va muddat uchun balansdan avtomatik yechishga roziman.','Muzlatilgan','Muddat','Keyingi yechim','Joriy tarif'],
 ru:['Баланс и подписка','Оплачено','Бонусы','История','Действие','Тариф','Месяцы','Дни','Основание','Номер перевода','Проверить','Подтвердить','Назад','Недостаточно средств','Срок подписки истекает','Обновить','Операция не подтверждена. Проверьте историю.','Баланс после операции','Зачёт остатка срока','Автопродление','Включено','Выключено','Операция выполнена','Ранее','Покупка завершит Trial и отключит автопродление. Сначала расходуются бонусы.','Согласен на автоматическое списание с баланса за этот тариф и срок.','Заморожено','До','Следующее списание','Текущий тариф'],
 en:['Balance and subscription','Paid','Bonus','History','Action','Plan','Months','Days','Reason','Transfer reference','Review','Confirm','Back','Insufficient balance','Subscription ending','Refresh','Unconfirmed. Check history before retrying.','Balance after action','Unused time credit','Auto-renewal','On','Off','Completed','Earlier','Purchase ends trial and turns off renewal. Bonuses are spent first.','I agree to automatic debits from this balance for this plan and cycle.','Frozen','Until','Next debit','Current plan']
};
const actions={
 credit:['Pul kiritish','Зачислить','Credit'],bonus:['Bonus berish','Начислить бонус','Add bonus'],reverse:['Yozuvni bekor qilish','Сторнировать','Reverse credit'],
 grant:['Obuna berish','Выдать подписку','Grant'],gift:['Sovg‘a','Подарить','Gift'],extend:['Uzaytirish','Продлить','Extend'],change:['Tarifni o‘zgartirish','Сменить тариф','Change plan'],
 freeze:['Muzlatish','Заморозить','Freeze'],resume:['Tiklash','Разморозить','Resume'],cancel:['Bekor qilish va qaytarish','Отменить и вернуть остаток','Cancel and refund'],
 trial:['Sinov muddatini belgilash','Назначить Trial','Set trial'],end_trial:['Sinovni tugatish','Завершить Trial','End trial'],
 buy:['Balansdan sotib olish','Купить с баланса','Buy with balance'],request:['To‘ldirish uchun ariza','Заявка на пополнение','Request top-up'],
 auto_on:['Avtomatik uzaytirishni yoqish','Включить автопродление','Enable renewal'],auto_off:['Avtomatik uzaytirishni o‘chirish','Отключить автопродление','Disable renewal'],renew:['Avtomatik uzaytirish','Автопродление','Renewal']
};
type Action=keyof typeof actions;
type Entry={operator_id?:string;reason?:string;reversed?:boolean;kind:Action;revision:number;request:string;posted:string;amount?:string;reference?:string;cash_delta:number;bonus_delta:number;plan:string};
type Wallet={authorized?:number;version:number;cash:number;bonus:number;contract:string;plan:string;until?:string;trial?:string;renew:boolean;eligible:boolean;frozen?:string;price:number;months:number;ending:boolean;low:boolean;history:Entry[]};
type Offer={at:string;cashAfter:number;bonusAfter:number;cashCredit?:number;bonusCredit?:number;cost?:number;until?:string;trial?:string;plan:string};
type Data=Record<string,unknown>;
const date=(value:string,lang:Language)=>new Date(value).toLocaleString(lang==='uz'?'uz-UZ':lang,{timeZone:'Asia/Tashkent',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
type BalanceProps={shopName?:string;client:SupabaseClient;business:string;lang:Language;admin?:boolean;refresh?:()=>void;topup?:Topup};
// Reset all wallet, quote and confirmation state synchronously across shop or request changes.
export function Balance(props:BalanceProps){
 return <ScopedBalance key={JSON.stringify([props.business,!!props.admin,props.topup?.request??null])} {...props}/>;
}
function ScopedBalance({client,business,lang,admin=false,refresh,topup,shopName}:BalanceProps){
 const extra={uz:['Balans yuklanmoqda…','Balans tarixida yozuv yo‘q.'],ru:['Загрузка баланса…','История баланса пока пуста.'],en:['Loading balance…','No balance entries yet.']}[lang];
 const t=titles[lang],name=(id:Action)=>actions[id][['uz','ru','en'].indexOf(lang)];
 const fmt=(n:number)=>n.toLocaleString(lang==='uz'?'uz-UZ':lang)+' UZS';
 const [wallet,set]=useState<Wallet>(),[op,select]=useState<Action>(admin?'credit':'buy');
 const [pending,review]=useState<{data:Data;offer:Offer}>(),[notice,say]=useState(''),[busy,wait]=useState(false);
 const lock=useRef(false),mounted=useRef(false);
 const [loading,setLoading]=useState(true);
 useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[]);
 async function rpc(data:Data){
  const r=await client.rpc('shop_balance',{p_business:business,p_data:data});
  if(r.error||!r.data)throw new Error(r.error?.message);
  return r.data;
 }
 useEffect(()=>{
  let active=true;
  setLoading(true);say('');
  void Promise.resolve(client.rpc('shop_balance',{p_business:business,p_data:{}})).then(({data,error})=>{
   if(active){if(error||!data)say(t[16]);else {set(data);select(admin?'credit':data.frozen?'request':'buy')}}
  }).catch(()=>{if(active)say(t[16])}).finally(()=>{if(active)setLoading(false)});
  return ()=>{active=false};
 },[business,client,t,admin]);
 async function guarded(fn:()=>Promise<void>){
  if(lock.current||loading||!mounted.current)return;
  lock.current=true;wait(true);say('');
  try{await fn()}catch(e){say(e instanceof Error&&e.message.includes('insufficient')?t[13]:t[16])}
  finally{lock.current=false;wait(false)}
 }
 async function load(before?:number){
  const v:Wallet=await rpc({before});
  if(before&&wallet&&v.version===wallet.version)v.history=[...wallet.history,...v.history];
  set(v);review(undefined);select(admin?'credit':v.frozen?'request':'buy');
 }
 async function prepare(action:Action,fields:Data){
  if(!wallet)return;
  await guarded(async()=>{
   const data:Data={...fields,action,request:crypto.randomUUID(),version:wallet.version,confirmed:true};
   if(action==='auto_on')data.amount=wallet.price;
   const offer:Offer=await rpc(action==='buy'?{...fields,action:'quote'}:{...data,preview:true,confirmed:false});
   if(action==='buy')data.offer=offer;else if(admin)data.asOf=offer.at;
   review({data,offer});
  });
 }
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  void prepare(op,{...Object.fromEntries(new FormData(e.currentTarget)),...(topup?{topup:topup.request}:{})});
 }
 const choices:Action[]=admin
  ?wallet?.frozen?['credit','bonus','resume','cancel']
  :['credit','bonus','grant','gift','extend','change','freeze','cancel','trial','end_trial']
  :wallet?.frozen?['request']:['buy','request'];

 if(topup)choices.splice(1);
 if(!admin&&wallet?.renew)choices.push('auto_off');
 else if(!admin&&wallet?.eligible)choices.push('auto_on');
 const offer=pending?.offer;
 return <section className="balance-panel" data-update-blocked={busy||!!pending} aria-busy={busy||loading}>
 <h2>{t[0]}</h2>
 {notice&&<p role={wallet?'status':'alert'}>{notice}</p>}
 {loading&&<p role="status">{extra[0]}</p>}
 <button type="button" disabled={busy||loading} onClick={()=>void guarded(()=>load())}>{t[15]}</button>
 {wallet&&<>
 <div className="balance-grid"><div>{t[1]}<strong>{fmt(wallet.cash)}</strong></div><div>{t[2]}<strong>{fmt(wallet.bonus)}</strong></div></div>
 <p>{wallet.frozen?t[26]:t[29]} · {wallet.frozen?wallet.contract:wallet.plan} {wallet.until&&date(wallet.until,lang)}</p>
 {wallet.trial&&<p>Trial · {date(wallet.trial,lang)}</p>}
 <p>{t[19]} · {wallet.renew?t[20]:t[21]}  {wallet.renew&&fmt(wallet.authorized??wallet.price)}</p>
 {wallet.renew&&wallet.authorized!==wallet.price&&<p role="alert">{{uz:'Narx o‘zgardi. Avtomatik uzaytirish uchun qayta rozilik bering.',ru:'Цена изменилась. Для продления отключите автопродление и подтвердите новую цену.',en:'Price changed. Turn auto-renewal off and confirm the new price to resume.'}[lang]}</p>}
 {wallet.low&&<p role="alert">{t[13]}</p>}{wallet.ending&&<p role="status">{t[14]}</p>}
 {!pending&&<form onSubmit={submit} key={wallet.version}>
 <fieldset disabled={busy}>
 <label>{t[4]}<select value={op} onChange={e=>{select(e.target.value as Action);say('')}}>{choices.map(a=><option key={a} value={a}>{name(a)}</option>)}</select></label>
 {['grant','gift','change','buy'].includes(op)&&<label>{t[5]}<select name="plan">{plans.filter(p=>p.id!=='FREE').map(p=><option key={p.id}>{p.id}</option>)}</select></label>}
 {op==='buy'&&<label>{t[6]}<select name="months"><option>1</option><option>12</option></select></label>}
 {['credit','bonus','request'].includes(op)&&<label>UZS<input required inputMode="numeric" name="amount" readOnly={!!topup} defaultValue={topup?.amount} pattern="[1-9][0-9]{0,12}"/></label>}
 {op==='credit'&&<label>{t[9]}<input required name="reference" minLength={4} maxLength={80}/></label>}
 {['grant','gift','extend','trial'].includes(op)&&<label>{t[7]}<input name="days" type="number" min={1} max={op==='trial'?30:3660} required/></label>}
 {admin&&<label>{t[8]}<input name="reason" minLength={4} maxLength={120} required/></label>}
 {op==='auto_on'&&<label><input type="checkbox" required/> {t[25]} {wallet.plan} · {fmt(wallet.price)} / {wallet.months} {t[6]}</label>}
 <button>{t[10]}</button>
 </fieldset></form>}
 {pending&&offer&&<div className="balance-review" aria-live="polite">
 <strong>{name(pending.data.action as Action)} · {offer.plan}</strong>
 <small>{shopName??topup?.name??business}</small>
 {admin&&<p>{wallet.contract} · {t[1]} {fmt(wallet.cash)} · {t[2]} {fmt(wallet.bonus)}</p>}
 <p>{['amount','reference','reason','original'].map(k=>String(pending.data[k]??'')).filter(Boolean).join(' · ')}</p>
 {pending.data.action==='auto_on'&&<p>{t[25]} {wallet.plan} · {fmt(wallet.price)} / {wallet.months} {t[6]}</p>}
 {pending.data.action==='reverse'&&<p>{name('reverse')} · {t[17]}</p>}
 {offer.cost!==undefined&&<><p>{fmt(offer.cost)} · {String(pending.data.months)} {t[6]}</p>
 <p>{t[18]} · {fmt(offer.cashCredit??0)} + {fmt(offer.bonusCredit??0)}</p><small>{t[24]}</small></>}
 {offer.until&&<p>{t[27]} {date(offer.until,lang)}</p>}
 {offer.trial&&<p>Trial · {date(offer.trial,lang)}</p>}
 <p>{t[17]} · {t[1]} {fmt(offer.cashAfter)} · {t[2]} {fmt(offer.bonusAfter)}</p>
 {offer.cashAfter<0||offer.bonusAfter<0?<p role="alert">{t[13]}</p>:
 <button className="primary-button" disabled={busy} onClick={()=>void guarded(async()=>{
   await rpc(pending.data);if(!mounted.current)return;review(undefined);await load();if(!mounted.current)return;say(t[22]);refresh?.();
 })}>{t[11]}</button>}
 <button disabled={busy} onClick={()=>review(undefined)}>{t[12]}</button></div>}
 <h3>{t[3]}</h3>
 {!wallet.history.length&&<p className="empty-state">{extra[1]}</p>}
 {wallet.history.map(row=><div key={row.revision} className="balance-entry">
 <strong>{name(row.kind)} · {row.plan}</strong><small>{date(row.posted,lang)} · #{row.revision} {row.reference}</small>
 {row.kind==='request'?fmt(Number(row.amount)):<span>{t[1]} {fmt(row.cash_delta)} · {t[2]} {fmt(row.bonus_delta)}</span>}
 {admin&&<small>{row.reason} · {row.operator_id}</small>}
 {row.reversed&&<small>{{uz:'Bekor qilingan',ru:'Зачисление отменено',en:'Reversed'}[lang]}</small>}
 {admin&&!row.reversed&&!topup&&!pending&&['credit','bonus'].includes(row.kind)&&<form onSubmit={e=>{e.preventDefault();void prepare('reverse',{original:row.request,reason:new FormData(e.currentTarget).get('reason')})}}>
 <input aria-label={t[8]} name="reason" required minLength={4} maxLength={120} placeholder={t[8]}/><button disabled={busy}>{name('reverse')}</button></form>}
 </div>)}
 {wallet.history.length>=30&&wallet.history.at(-1)?.revision!==1&&<button disabled={busy||!!pending} onClick={()=>void guarded(()=>load(wallet.history.at(-1)?.revision))}>{t[23]}</button>}
 </>}
 </section>
}

type Topup={business_id:string;id:number;name:string;amount:string;posted:string;request:string};
export function TopupInbox({client,lang}:{client:SupabaseClient;lang:Language}){
 const [rows,setRows]=useState<Topup[]>([]),[selected,select]=useState<Topup>(),[before,page]=useState<number>();
 const [revision,reload]=useState(0),[error,fail]=useState(false);
 const t=titles[lang];
 useEffect(()=>{
  let active=true;
  void client.rpc('balance_requests',{p_before:before??null}).then(({data,error})=>{
   if(active){fail(!!error);setRows(error?[]:data)}
  });
  return ()=>{active=false};
 },[client,before,revision]);
 function refresh(){select(undefined);page(undefined);reload(n=>n+1)}
 return <section className="balance-panel">
 <h2>{actions.request[['uz','ru','en'].indexOf(lang)]}</h2>
 <button onClick={refresh}>{t[15]}</button>
 {error&&<p role="alert">{t[16]}</p>}
 {rows.map(row=><div key={row.request} className="balance-entry">
 <button onClick={()=>select(row)}>{row.name} · {Number(row.amount).toLocaleString(lang)} UZS</button>
 <small>{row.business_id} · {date(row.posted,lang)}</small>
 {selected?.request===row.request&&<Balance admin business={row.business_id} topup={row} {...{client,lang,refresh}}/>}
 </div>)}
 {rows.length===25&&<button onClick={()=>{select(undefined);page(rows.at(-1)?.id)}}>{t[23]}</button>}
 </section>
}

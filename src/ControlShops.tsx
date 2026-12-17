import {Balance,walletEnabled} from './Balance';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';

const messages = {
  uz: { add: '+ Yangi magazin', close: 'Yopish', name: 'Magazin nomi', owner: 'Egasi', phone: 'Telefon', email: 'Email', address: 'Manzil (ixtiyoriy)', plan: 'Tarif', trial: '30 kunlik Trial', create: 'Saqlash va taklif yuborish', search: 'Magazin, ism, telefon yoki email', all: 'Barcha holatlar', pending: 'Taklif kutilmoqda', expired: 'Taklif muddati tugagan', setup: 'Parol o‘rnatilmoqda', active: 'Faol', sent: 'Taklif yuborildi', existing: 'Avvaldan ulangan', failed: 'Xat yuborilmadi', sending: 'Yuborilmoqda', details: 'Magazin kartasi', resend: 'Taklifni qayta yuborish', date: 'Ulangan sana', ends: 'Trial tugashi', prev: 'Oldingi', next: 'Keyingi', empty: 'Magazin topilmadi', phoneHelp: 'Taklif email orqali yuboriladi. Telefon aloqa uchun.', unavailable: 'Amalni bajarib bo‘lmadi. Holatni tekshirib, qayta urinib ko‘ring.', duplicate: 'Bu telefon yoki email allaqachon mavjud.', retry: 'Qayta yuborish cheklangan. Kamida bir daqiqa kuting.', fields: 'Ma’lumotlarni, jumladan +998 raqamini tekshiring.', access: 'Administrator seansi talab qilinadi.', delivery: 'Xat yuborilmadi. Magazin arizasi saqlandi.' },
  ru: { add: '+ Новый магазин', close: 'Закрыть', name: 'Название магазина', owner: 'Владелец', phone: 'Телефон', email: 'Email', address: 'Адрес (необязательно)', plan: 'Тариф', trial: 'Пробный период на 30 дней', create: 'Сохранить и пригласить', search: 'Магазин, имя, телефон или email', all: 'Все статусы', pending: 'Ожидает приглашения', expired: 'Срок приглашения истёк', setup: 'Ожидает настройки пароля', active: 'Активен', sent: 'Приглашение отправлено', existing: 'Подключён ранее', failed: 'Письмо не отправлено', sending: 'Отправка', details: 'Карточка магазина', resend: 'Повторить приглашение', date: 'Дата подключения', ends: 'Окончание Trial', prev: 'Назад', next: 'Далее', empty: 'Магазины не найдены', phoneHelp: 'Приглашение приходит по email. Телефон нужен для связи.', unavailable: 'Операция не выполнена. Проверьте статус и повторите попытку.', duplicate: 'Этот телефон или email уже используется.', retry: 'Повторная отправка ограничена. Подождите минимум минуту.', fields: 'Проверьте поля, включая номер +998.', access: 'Требуется сеанс администратора.', delivery: 'Письмо не отправлено. Заявка магазина сохранена.' },
  en: { add: '+ New shop', close: 'Close', name: 'Shop name', owner: 'Owner name', phone: 'Phone', email: 'Email', address: 'Address (optional)', plan: 'Plan', trial: '30-day trial', create: 'Save and invite', search: 'Shop, owner, phone or email', all: 'All statuses', pending: 'Invitation pending', expired: 'Invitation expired', setup: 'Password setup pending', active: 'Active', sent: 'Invitation sent', existing: 'Previously connected', failed: 'Email not sent', sending: 'Sending', details: 'Shop details', resend: 'Resend invitation', date: 'Connection date', ends: 'Trial ends', prev: 'Previous', next: 'Next', empty: 'No shops found', phoneHelp: 'Invitations go by email. The phone is for contact.', unavailable: 'The operation did not complete. Check the status and retry.', duplicate: 'That phone number or email is already in use.', retry: 'Resend is limited. Wait at least one minute.', fields: 'Check the fields, including the +998 phone number.', access: 'An administrator session is required.', delivery: 'Email was not sent. The shop request was saved.' },
} as const;
type Shop = {
  business_id?:string; id: string; name: string; owner_name: string | null; phone: string | null; email: string; address: string | null;
  status: 'pending' | 'expired' | 'setup' | 'active'; delivery: 'sending' | 'sent' | 'failed' | 'existing'; trial: boolean;
  plan: string; created_at: string | null; activated_at: string | null; trial_until: string | null; expires_at: string | null;
};
const filters = ['all','pending','setup','expired','active'] as const;
const errors = ['fields','duplicate','retry','access','delivery','unavailable'] as const;
type ShopError = typeof errors[number];

export function ControlShops({client,lang}:{client:SupabaseClient;lang:Language}) {
  const t=messages[lang];
  const [rows,setRows]=useState<Shop[]>();
  const [search,setSearch]=useState('');
  const [status,setStatus]=useState<typeof filters[number]>('all');
  const [offset,setOffset]=useState(0);
  const [revision,setRevision]=useState(0);
  const [form,setForm]=useState(false);
  const [details,setDetails]=useState<string>();
  const [notice,setNotice]=useState<'sent' | 'pending'>();
  const [error,setError]=useState<ShopError>();
  const [loadFailed,setLoadFailed]=useState(false);
  const [busy,setBusy]=useState(false);
  const inFlight=useRef(false);
  const draft=useRef<{ id:string; payload:string }>(null);
  useEffect(()=>{
    let active=true;
    const timer=setTimeout(()=>{
      void client.rpc('control_shop_list',{p_search:search,p_status:status,p_offset:offset}).then(result=>{
        if(!active) return;
        setLoadFailed(Boolean(result.error));
        setRows(result.error?[]:result.data);
      });
    },search?180:0);
    return ()=>{active=false;clearTimeout(timer);};
  },[client,search,status,offset,revision]);
  function refresh(){setRows(undefined);setRevision(value=>value+1);}
  async function send(id:string,shop?:Record<string,string>) {
    if(inFlight.current) return;
    inFlight.current=true;setBusy(true);setError(undefined);setNotice(undefined);
    try {
      const result=await client.functions.invoke('control-shop-invite',{body:{id,action:shop?'create':'resend',shop}});
      if(result.error) {
        const response=result.error.context;
        const body=response instanceof Response ? await response.json().catch(()=>null) : null;
        const code=body?.code;
        setError(errors.includes(code)?code:'unavailable');
        if(code==='delivery'&&shop) {setForm(false);draft.current=null;}
      } else {
        setNotice(result.data?.code==='sent'?'sent':'pending');
        if(shop){setForm(false);draft.current=null;}
      }
    } catch {setError('unavailable');}
    finally {inFlight.current=false;setBusy(false);refresh();}
  }
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const shop=Object.fromEntries([...new FormData(event.currentTarget)].map(([key,value])=>[key,String(value).trim()]));
    const payload=JSON.stringify(shop);
    if(draft.current?.payload!==payload) draft.current={id:crypto.randomUUID(),payload};
    void send(draft.current.id,shop);
  }
  const date=(value:string|null)=>value?new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeZone:'Asia/Tashkent'}).format(new Date(value)):'—';
  return <div className="control-shops">
    <button type="button" className="primary-button" disabled={busy} onClick={()=>setForm(value=>!value)}>{form?t.close:t.add}</button>
    {form&&<form className="shop-fields" onSubmit={submit} aria-busy={busy}>
      <label>{t.name}<input name="name" autoComplete="organization" minLength={2} maxLength={100} required/></label>
      <label>{t.owner}<input name="owner" autoComplete="name" minLength={2} maxLength={100} required/></label>
      <label>{t.phone}<input name="phone" type="tel" inputMode="tel" defaultValue="+998" pattern="\+998[1-9][0-9]{8}" autoComplete="tel" required/></label>
      <label>{t.email}<input name="email" type="email" autoComplete="email" maxLength={254} required/></label>
      <label>{t.address}<input name="address" autoComplete="street-address" maxLength={250}/></label>
      <label>{t.plan}<select name="plan"><option value="free">FREE</option><option value="trial">{t.trial}</option></select></label>
      <small>{t.phoneHelp}</small>
      <button disabled={busy} className="primary-button">{busy?t.sending:t.create}</button>
    </form>}
    {error&&<p role="alert">{t[error]}</p>}
    {notice&&<p role="status">{t[notice]}</p>}
    <div className="shop-fields">
      <input type="search" aria-label={t.search} placeholder={walletEnabled?'ID · '+t.search:t.search} maxLength={100} value={search}
        onChange={event=>{setSearch(event.target.value);setOffset(0);}}/>
      <select aria-label={t.all} value={status} onChange={event=>{setStatus(event.target.value as typeof status);setOffset(0);}}>
        {filters.map(value=><option value={value} key={value}>{t[value]}</option>)}
      </select>
    </div>
    {loadFailed?<button onClick={refresh}>{t.unavailable}</button>:rows===undefined?<div className="loading-skeleton" role="status"/>:
      rows.length===0?<p>{t.empty}</p>:rows.slice(0,25).map(shop=><article className="control-record" key={shop.id}>
        <strong>{shop.name} · {shop.status==='active'?shop.plan:shop.trial?t.trial:'FREE'}</strong>
        <small>{t[shop.status]} · {t[shop.delivery]}</small>
        <small>{shop.owner_name} · {shop.phone??'—'}</small>
        <button aria-expanded={details===shop.id} onClick={()=>setDetails(value=>value===shop.id?undefined:shop.id)}>{t.details}</button>
        {details===shop.id&&shop.business_id&&<><small>ID · {shop.business_id}</small>
          {walletEnabled&&<Balance shopName={shop.name} key={shop.business_id} business={shop.business_id} admin client={client} lang={lang} refresh={refresh}/>}</>}
        {details===shop.id&&<dl><dt>{t.email}</dt><dd>{shop.email}</dd><dt>{t.address}</dt><dd>{shop.address??'—'}</dd>
          <dt>{t.date}</dt><dd>{date(shop.activated_at ?? (shop.status==='active'?shop.created_at:null))}</dd>
          {shop.trial_until&&<><dt>{t.ends}</dt><dd>{date(shop.trial_until)}</dd></>}
        </dl>}
        {shop.status!=='active'&&<button disabled={busy} onClick={()=>void send(shop.id)}>{t.resend}</button>}
      </article>)}
    <div className="controls">
      <button disabled={!offset||busy} onClick={()=>setOffset(value=>Math.max(0,value-25))}>{t.prev}</button>
      <button disabled={(rows?.length??0)<26||busy} onClick={()=>setOffset(value=>value+25)}>{t.next}</button>
    </div>
  </div>;
}

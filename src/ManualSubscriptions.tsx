import {activationRisk,findTerm} from './subscription-guard';
import {walletEnabled} from './Balance';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';
import { PlanCarousel } from './PlanCarousel';
import { plans } from './plans';
import { filterRequests } from './control-operations';

const states = ['PENDING','CONTACTED','AWAITING_PAYMENT','PAYMENT_VERIFIED','ACTIVATED','REJECTED','CANCELLED'] as const;
type Status = typeof states[number];
type RequestRow = { id: string; business_id: string; plan: string; months: number; amount_uzs: number; status: Status };
type Response = { handle: string; created: string | null; rows: RequestRow[] };
type Operation = { p_action: string; p_id?: string; p_plan?: string; p_months?: number; p_detail?: string };
const wording = {
  uz: {
    title: 'Obuna arizalari', create: 'Ariza yuborish', plan: 'Tarif', cycle: 'Muddat', month: 'Oy', year: 'Yil',
    intro: 'Obunani faollashtirish uchun Telegram orqali biz bilan bog‘laning. Murojaatingizga 3 soat ichida javob berishga harakat qilamiz.',
    telegram: 'Telegram orqali bog‘lanish', handle: 'Telegram foydalanuvchi nomi', save: 'Saqlash', ref: 'To‘lov hujjati raqami',
    empty: 'Arizalar yo‘q', error: 'Amal bajarilmadi. Ruxsatlaringizni tekshiring yoki qayta urinib ko‘ring.', loading: 'Yuklanmoqda…',
    labels: ['Kutilmoqda','Bog‘lanildi','To‘lov kutilmoqda','To‘lov tekshirildi','Faollashtirildi','Rad etildi','Bekor qilindi'],
    actions: ['','Bog‘lanishni qayd etish','To‘lovni kutish','To‘lovni tasdiqlash','Obunani faollashtirish','Rad etish','Bekor qilish'],
  },
  ru: {
    title: 'Заявки на подписку', create: 'Создать заявку', plan: 'Тариф', cycle: 'Период', month: 'Месяц', year: 'Год',
    intro: 'Для активации подписки свяжитесь с нами в Telegram. Постараемся ответить в течение трёх часов.',
    telegram: 'Связаться в Telegram', handle: 'Имя пользователя Telegram', save: 'Сохранить', ref: 'Номер платёжного документа',
    empty: 'Заявок пока нет', error: 'Операция не выполнена. Проверьте права доступа или повторите попытку.', loading: 'Загрузка…',
    labels: ['Новая','Связались','Ожидает оплаты','Оплата проверена','Активирована','Отклонена','Отменена'],
    actions: ['','Отметить контакт','Ожидать оплату','Подтвердить оплату','Активировать подписку','Отклонить','Отменить'],
  },
  en: {
    title: 'Subscription requests', create: 'Submit request', plan: 'Plan', cycle: 'Billing period', month: 'Month', year: 'Year',
    intro: 'Contact us on Telegram to activate your subscription. We aim to reply within three hours.',
    telegram: 'Contact us on Telegram', handle: 'Telegram username', save: 'Save', ref: 'Payment document reference',
    empty: 'No requests yet', error: 'The operation failed. Check your permissions or try again.', loading: 'Loading…',
    labels: ['Pending','Contacted','Awaiting payment','Payment verified','Activated','Rejected','Cancelled'],
    actions: ['','Record contact','Await payment','Verify payment','Activate subscription','Reject','Cancel'],
  },
};

export function ManualSubscriptions({ editTerm, confirmAction, client, lang, business, activePlan, trial, showPlans = true }: { editTerm?:(business:string)=>void; confirmAction?:(text:string)=>Promise<boolean>; client: SupabaseClient; lang: Language; business?: string; activePlan?: string; trial?: boolean; showPlans?: boolean }) {
  const t = wording[lang];
  const [review,setReview]=useState<string>();
  const [warning,warn]=useState('');
  const checking=useRef(false);
  const [view, setView] = useState<Response>();
  const [revision,refresh] = useState(0);
  const [requestStatus,setRequestStatus] = useState<Status|'all'|'open'>('all');
  const queueCopy={
    uz:['Ariza holati','Barchasi','Ochiq arizalar','Arizalarni yangilash','Ko‘rsatilgan','Eng yangi 50 ta ariza doirasida','Tanlangan holatda ariza yo‘q'],
    ru:['Статус заявки','Все','Открытые заявки','Обновить заявки','Показано','В пределах последних 50 заявок','Нет заявок с выбранным статусом'],
    en:['Request status','All','Open requests','Refresh requests','Showing','Within the newest 50 requests','No requests match the selected status'],
  }[lang];
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const cycle = useRef<HTMLSelectElement>(null);
  const [selected, selectPlan] = useState<string>(plans.find(p => p.id !== 'FREE')!.id);
  const pending = useRef<{ plan: string; months: number; code: string; key: string }>(null);
  useEffect(() => {
    let active = true;
    void Promise.resolve(client.rpc('manage_manual_subscription', { p_business: business ?? null })).then(result => {
      if (!active) return;
      if (result.error||!result.data||!Array.isArray(result.data.rows)) setError(true);
      else setView(result.data as Response);
    }).catch(()=>{if(active)setError(true)});
    return () => { active = false; };
  }, [business, client,revision]);

  async function call(operation: Operation) {
    setBusy(true);
    setError(false);
    try {
      const result = await client.rpc('manage_manual_subscription', { p_business: business ?? null, ...operation });
      if (result.error) throw result.error;
      setView(result.data as Response);
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function transition(row:RequestRow,next:Status,detail:string){
    if(busy||checking.current)return;
    checking.current=true;setBusy(true);warn('');setReview(undefined);
    try{
      let shop=row.business_id;
      if(!business){

        const term=await findTerm(row.business_id,async offset=>{
          const r=await client.rpc('control_platform',{p_area:'subscriptions',p_offset:offset,p_search:''});
          return r.error?null:r.data;
        });
        shop=term?.name||row.business_id;
        const risk=!walletEnabled&&(next==='PAYMENT_VERIFIED'||next==='ACTIVATED')?activationRisk(term,row.plan):null;
        if(risk){
          const msg={
           uz:{paid:'Avval obunalarda tarifni muddatni saqlagan holda o‘zgartiring. Keyin arizaga qayting.',trial:'Avval faol Trial muddatini tekshiring.',unknown:'Obuna holatini tekshirib bo‘lmadi.'},
           ru:{paid:'Сначала смените тариф в подписках с сохранением срока. Затем вернитесь к заявке.',trial:'Сначала проверьте активный Trial.',unknown:'Не удалось проверить подписку.'},
           en:{paid:'Change the plan in Subscriptions first to keep paid time. Then return to the request.',trial:'Check the active trial first.',unknown:'Could not check the subscription.'}
          };
          if(risk==='paid')setReview(row.id);
          warn(msg[lang][risk]+' '+shop+' · '+row.plan);return;
        }
      }
      if(await (confirmAction??window.confirm)([t.actions[states.indexOf(next)],shop,row.plan,row.months+' '+t.month,row.amount_uzs+' UZS'].join(' · ')))
        await call({p_action:next,p_id:row.id,...(detail?{p_detail:detail}:{})});
    }catch{setError(true)}finally{checking.current=false;setBusy(false)}
  }
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const plan = String(fields.get('plan'));
    const months = Number(fields.get('months'));
    const code = String(fields.get('promo') ?? '').trim().toUpperCase();
    if(!window.confirm([t.create,plan,months+' '+t.month].join(' · ')))return;
    if (pending.current?.plan !== plan || pending.current.months !== months || pending.current.code !== code) {
      pending.current = { plan, months, code, key: crypto.randomUUID() };
    }
    void call({ p_action: 'create', p_plan: plan, p_months: months, p_id: pending.current.key, p_detail: code || undefined }).then(ok => {
      if (ok) pending.current = null;
    });
  }

  const visibleRows=view?(business?view.rows:filterRequests(view.rows,requestStatus)):[];
  return <section data-update-blocked={busy} aria-busy={busy} className="page-enter">
    {business && showPlans && <PlanCarousel lang={lang} activePlan={activePlan} trial={trial} onChoose={view && !busy ? id => {
      selectPlan(id);
      cycle.current?.focus();
    } : undefined}/>}
    <h2>{t.title}</h2>
    {!business&&<div className="cp-ops-queue">
      <label>{queueCopy[0]}<select aria-label={queueCopy[0]} disabled={busy||!view} value={requestStatus} onChange={e=>setRequestStatus(e.target.value as Status|'all'|'open')}>
        <option value="all">{queueCopy[1]}</option><option value="open">{queueCopy[2]}</option>{states.map((status,i)=><option value={status} key={status}>{t.labels[i]}</option>)}
      </select></label>
      <button type="button" disabled={busy||!view&&!error} onClick={()=>{setError(false);setView(undefined);refresh(n=>n+1)}}>{queueCopy[3]}</button>
      {view&&<small role="status">{queueCopy[4]}: {visibleRows.length} / {view.rows.length} · {queueCopy[5]}</small>}
    </div>}
    {warning&&<p role="alert">{warning}</p>}
    {error && <p role="alert">{t.error}</p>}
    {!view && !error && <p role="status">{t.loading}</p>}
    {view && business && <>
      <form onSubmit={create}>
        <label>{t.plan}<select name="plan" value={selected} onChange={event => selectPlan(event.target.value)}>{plans.filter(plan => plan.id !== 'FREE').map(plan => <option key={plan.id}>{plan.id}</option>)}</select></label>
        <label>{t.cycle}<select name="months" ref={cycle}><option value={1}>{t.month}</option><option value={12}>{t.year}</option></select></label>
        <label>{({uz:'Promokod (ixtiyoriy)',ru:'Промокод (необязательно)',en:'Promo code (optional)'})[lang]}
          <input name="promo" maxLength={40} autoComplete="off"/>
        </label>
        <button disabled={busy}>{t.create}</button>
      </form>
      <p>{t.intro}</p>
      {view.rows.length > 0 && <a href={`https://t.me/${view.handle}`} target="_blank" rel="noopener noreferrer">{t.telegram}</a>}
    </>}
    {view && !business && <form key={view.handle} onSubmit={event => {
      event.preventDefault();
      void call({ p_action: 'telegram', p_detail: String(new FormData(event.currentTarget).get('handle')).trim() });
    }}>
      <label>{t.handle}<input name="handle" defaultValue={view.handle} pattern="[A-Za-z0-9_]{5,32}" required /></label>
      <button disabled={busy}>{t.save}</button>
    </form>}
    {view?.rows.length === 0 && <p>{t.empty}</p>}
    {!business&&view&&view.rows.length>0&&visibleRows.length===0&&<p role="status">{queueCopy[6]}</p>}
    {visibleRows.map(row => {
      const index = states.indexOf(row.status);
      const next = states[index + 1];
      return <article key={row.id}><strong>{row.plan} · {row.months === 1 ? t.month : t.year}</strong>
        <p>{row.amount_uzs.toLocaleString(lang === 'uz' ? 'uz-UZ' : lang)} UZS · {t.labels[index]}</p>
        {!business && <details><summary>ID</summary><small>{row.business_id} / {row.id}</small></details>}
        {!business&&editTerm&&(index===4||review===row.id)&&<button type="button" disabled={busy} onClick={()=>editTerm(row.business_id)}>
          {{uz:'Obunani o‘zgartirish',ru:'Изменить подписку',en:'Edit subscription'}[lang]}
        </button>}
        {!business && index < 4 && <form onSubmit={event => {
          event.preventDefault();
          const detail = new FormData(event.currentTarget).get('reference');
          void transition(row,next,String(detail??''));
        }}>
          {next === 'PAYMENT_VERIFIED' && <label>{t.ref}<input name="reference" required minLength={4} maxLength={120} /></label>}
          <button disabled={busy}>{t.actions[index + 1]}</button>
        </form>}
        {index < 3 && <button disabled={busy} onClick={async () => {
          if(!business&&confirmAction&&!await confirmAction([t.actions[5],row.business_id,row.plan,row.amount_uzs+' UZS'].join(' · ')))return;
          void call({p_action:business?'CANCELLED':'REJECTED',p_id:row.id})
        }}>
          {t.actions[business ? 6 : 5]}
        </button>}
      </article>;
    })}
  </section>;
}

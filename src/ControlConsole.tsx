import {ask,Navigation,Distribution} from './ControlUI';
import {ControlPeople} from './ControlPeople';
import {businessId,findTerm} from './subscription-guard';
import {Balance,TopupInbox,walletEnabled} from './Balance';
import { useEffect, useRef, useState } from 'react';
import { Menu, X, RefreshCw, ChevronRight, Users, Building2, Clock, UserPlus, Calendar, Timer, BadgeCheck, Layers, Wallet, Bot, Headphones, ShieldCheck } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ControlShops } from './ControlShops';
import { ControlPrivacy } from './ControlPrivacy';
import { ControlPassword } from './ControlPassword';
import { AIControl } from './AIControl';
import { ManualSubscriptions } from './ManualSubscriptions';
import { SupportDesk } from './SupportDesk';
import type { Language } from './labels';
import { plans } from './plans';

const sections=['dashboard','users','businesses','shops','subscriptions','payments','finance','promos','ai','support','notifications','flags','security','privacy','settings'] as const;
type Section=typeof sections[number];
type RecordRow=Record<string,string|number|boolean|null> & {uses?: {business:string;request:string|null}[]};
const copy={
  uz: [['Bosh sahifa','Foydalanuvchilar','Korxonalar','Magazinlar','Obunalar','To‘lov arizalari','Moliya','Promokodlar','AI boshqaruvi','Yordam','Bildirishnomalar','Funksiya holati','Xavfsizlik','Maxfiylik','Sozlamalar'],
    ['Qidirish','Oldingi','Keyingi','Ma’lumot yo‘q','Yuklanmoqda','Amal bajarilmadi','Sabab','Bloklash','Blokdan chiqarish','Seanslarni bekor qilish','Tarifni berish / tugash sanasi','Obunani bekor qilish','Sinovni yakunlash','Sarlavha','Matn','E’lon qilish','Arxivlash','Yangilanish','Texnik xizmat','Obuna','Filiallar','Xodimlar','Mahsulotlar','E’lon arxivlangan','Ro‘yxatdan o‘tish','AI'],
    ['Foydalanuvchilar','Korxonalar','7 kunda kirganlar','7 kunda ro‘yxatdan o‘tganlar','Oldingi 7 kun','Sinovdagi obunalar','Faol pullik obunalar','FREE','Tasdiqlangan tushum (UZS)','Bugungi AI so‘rovlari','Ochiq murojaatlar']],
  ru: [['Обзор','Пользователи','Предприятия','Магазины','Подписки','Заявки на оплату','Финансы','Промокоды','Управление AI','Поддержка','Уведомления','Функции','Безопасность','Конфиденциальность','Настройки'],
    ['Поиск','Назад','Далее','Нет данных','Загрузка','Операция не выполнена','Причина','Заблокировать','Разблокировать','Отозвать сессии','Назначить тариф и дату окончания','Отменить подписку','Завершить пробный период','Заголовок','Текст','Опубликовать','Архивировать','Обновление','Обслуживание','Подписка','Филиалы','Сотрудники','Товары','Объявление в архиве','Регистрация','AI'],
    ['Пользователи','Предприятия','Вошли за 7 дней','Регистрации за 7 дней','Предыдущие 7 дней','Пробные подписки','Активные платные подписки','FREE','Подтверждённые поступления (UZS)','Запросы AI сегодня','Открытые обращения']],
  en: [['Dashboard','Users','Businesses','Shops','Subscriptions','Payment Requests','Finance','Promo Codes','AI Control','Support','Notifications','Feature Flags','Security','Privacy','Settings'],
    ['Search','Previous','Next','No records','Loading','Operation failed','Reason','Suspend','Restore','Revoke sessions','Grant plan and end date','Cancel subscription','End trial','Title','Message','Publish','Archive','Update','Maintenance','Subscription','Branches','Employees','Products','Announcement archived','Registration','AI'],
    ['Users','Businesses','Signed in within 7 days','Registrations in 7 days','Previous 7 days','In trial','Active paid subscriptions','FREE','Confirmed receipts (UZS)','AI requests today','Open tickets']],
} as const;
const promoCopy={
  uz:['Kod','Tarif','Chegirma (%)','Tugash sanasi','Yaratish','Faollashtirish','O‘chirish','Foydalanish tarixi'],
  ru:['Код','Тариф','Скидка (%)','Срок действия','Создать','Активировать','Деактивировать','История использования'],
  en:['Code','Plan','Discount (%)','Expiration date','Issue','Enable','Disable','Redemption history'],
} as const;
const metricKeys=['users','businesses','signed_in_7d','new_7d','previous_new_7d','trial','paid','free','confirmed_revenue','ai_requests','open_tickets'];

export function ControlConsole({client,lang,passwordChanged,preferences,admin,logout,device}:{preferences:React.ReactNode;device:React.ReactNode;admin:string;logout:()=>void;client:SupabaseClient;lang:Language;passwordChanged:()=>Promise<void>}) {
  const [nav,t,metrics]=copy[lang];
  const promo=promoCopy[lang];
  const menuCopy = {
    uz:['Bo‘limlar menyusi','Menyuni yopish'],
    ru:['Меню разделов','Закрыть меню'],
    en:['Sections menu','Close menu'],
  }[lang];
  const drawer=useRef<HTMLDialogElement>(null);
  const [menuOpen,setMenuOpen]=useState(false);
  useEffect(()=>{
    const desktop=window.matchMedia('(min-width: 768px)');
    const closeAtDesktop=()=>{if(desktop.matches)drawer.current?.close();};
    desktop.addEventListener('change',closeAtDesktop);
    return ()=>desktop.removeEventListener('change',closeAtDesktop);
  },[]);
  const [section,setSection]=useState<Section>('dashboard');
  const [offset,setOffset]=useState(0);
  const [walletShop,openWallet]=useState<string>();
  const [search,setSearch]=useState('');
  const [flagsRevision,reloadFlags]=useState(0);
  const flagText={
    uz:['Hamma uchun ochiq','Faqat taklif bilan','Yangi mijozlar mustaqil ro‘yxatdan o‘tishi mumkin.','Kirish uchun taklif xatidagi havola kerak.','Yoqilgan','O‘chirilgan','Holat noma’lum','Yangilash','AI boshqaruvi'],
    ru:['Открыта','По приглашению','Новые клиенты могут зарегистрироваться самостоятельно.','Для регистрации нужна ссылка из письма с приглашением.','Включён','Выключен','Нет данных','Обновить','Управление AI'],
    en:['Open','Invite only','New customers can sign up independently.','Customers need the link from their invitation email.','Enabled','Disabled','Unavailable','Refresh','Manage AI']
  }[lang];
  const [result,setResult]=useState<unknown>();
  const [busy,setBusy]=useState(false);
  const [summary,setSummary]=useState<Record<string,string>>();
  const extra={uz:['Magazinlar','To‘lov arizalari','7 kunda tugaydi','Balans · UZS','Bonus · UZS'],ru:['Магазины','Открытые заявки','Истекают за 7 дней','Баланс · UZS','Бонусы · UZS'],en:['Shops','Open requests','Expiring within 7 days','Paid balance · UZS','Bonus · UZS']}[lang];
  const [health,setHealth]=useState<{
    telegram_pending:number; telegram_uncertain:number; observed_at:string;
    sales_from?:string; sales_count?:number; gross_sales_uzs?:string;
  }>();
  const commerceText = {
    uz: ['7 kunlik cheklar', '7 kunlik savdo, qaytarishlardan oldin (UZS)', 'Supabase javob berdi', 'Hisob boshlangan sana'],
    ru: ['Чеки за 7 дней', 'Продажи за 7 дней до вычета возвратов (UZS)', 'Supabase ответил', 'Период с'],
    en: ['Receipts in 7 days', 'Sales before returns in 7 days (UZS)', 'Supabase responded', 'Period starts'],
  }[lang];
  const date = new Intl.DateTimeFormat(lang,{timeZone:'Asia/Tashkent',dateStyle:'medium'});
  const dateTime = new Intl.DateTimeFormat(lang,{timeZone:'Asia/Tashkent',dateStyle:'medium',timeStyle:'short'});
  const healthText={
    uz:['Telegram navbati','Yetkazilishi noma’lum','Zaxira nusxasi: ma’lumot yo‘q','Xizmat holatini olishda xato'],
    ru:['Очередь Telegram','Доставка не подтверждена','Резервная копия: статус неизвестен','Статус сервиса недоступен'],
    en:['Telegram queue','Unconfirmed deliveries','Backup status unavailable','Service health unavailable'],
  }[lang];
  useEffect(()=>{
    if(section!=='dashboard') return;
    let active=true;
    if(import.meta.env.VITE_CONTROL_DIRECTORY_76==='1')void client.rpc('control_summary').then(r=>{if(active)setSummary(r.error?undefined:r.data)});
    void client.rpc('control_integration_health').then(response=>{
      if(active)setHealth(response.error?undefined:response.data);
    });
    return ()=>{active=false;};
  },[client,section]);
  const [draft,setDraft]=useState({title:'',message:'',kind:'update'});
  const [audience,count]=useState<number>();
  const [preview,review]=useState(false);
  const noticeText={
    uz:['Ko‘rib chiqish','Barcha akkauntlar','Tasdiqlash','Tahrirlash','Qoralamani tozalash','Tizim holati','Auditoriya aniqlanmadi'],
    ru:['Предпросмотр','Все аккаунты','Подтвердить','Изменить','Очистить черновик','Состояние системы','Аудитория неизвестна'],
    en:['Preview','All accounts','Confirm','Edit','Clear draft','System health','Audience unavailable']
  }[lang];
  const [error,setError]=useState(false);
  const [toast,notify]=useState('');
  const [period,range]=useState(0);
  useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>notify(''),3500);return()=>clearTimeout(timer)},[toast]);
  const hasRpc=section!=='users'&&section!=='payments'&&section!=='settings'&&section!=='support'&&section!=='ai'&&section!=='shops'&&section!=='privacy';

  useEffect(()=>{
    if(!hasRpc) return;
    let active=true;
    const timeout=window.setTimeout(()=>{
      if((section==='subscriptions'||section==='businesses')&&businessId(search)){
        void findTerm(search,async n=>{
          if(!active)return null;
          const r=await client.rpc('control_platform',{p_area:section,p_search:'',p_offset:n});
          return r.error?null:r.data;
        }).then(row=>{if(active){setError(!row);setResult(row?[row]:[])}}).catch(()=>{if(active){setResult([]);setError(true)}});
        return;
      }
      const request=section==='promos'?client.rpc('control_promos',{p_offset:offset}):client.rpc('control_platform',{p_area:section,p_search:search,p_offset:offset});
      void request.then(response=>{
        if(!active) return;
        setError(Boolean(response.error));
        setResult(response.data);
      });
    },search?150:0);
    return ()=>{active=false;window.clearTimeout(timeout);};
  },[client,hasRpc,offset,search,section,flagsRevision]);
  const modeLock=useRef(false);
  const modeCopy={
    uz:['Hamma uchun ochish','Faqat taklif bilan','Har kim taklifsiz hisob ochishi mumkin.','Yangi hisob ochish uchun taklif kerak bo‘ladi. Mavjud hisoblar saqlanadi.'],
    ru:['Открыть для всех','Только по приглашению','Любой посетитель сможет создать аккаунт без приглашения.','Для новых регистраций потребуется приглашение. Существующие аккаунты сохранятся.'],
    en:['Open to everyone','Require invitations','Anyone can create an account without an invitation.','New accounts will require an invitation. Existing accounts remain available.']
  }[lang];
  async function setRegistration(enabled:boolean){
    if(modeLock.current||busy)return;
    modeLock.current=true;
    try{
      if(!await ask(lang,modeCopy[enabled?2:3],modeCopy[enabled?0:1]))return;
      setBusy(true);
      const response=await client.rpc('control_registration',{p_enabled:enabled});
      if(response.error||response.data!==enabled)throw new Error('Unconfirmed');
      notify(flagText[enabled?0:1]);
    }catch{notify(t[5])}
    finally{
      modeLock.current=false;
      setBusy(false);
      reloadFlags(n=>n+1);
    }
  }
  async function change(command:string,payload:Record<string,unknown>) {
    if(busy) return;
    setBusy(true);setError(false);
    try {
      const response=await client.rpc('control_platform',{p_area:section,p_search:search,p_offset:offset,p_command:command,p_payload:payload});
      if(response.error) setError(true);else {notify({uz:'Bajarildi',ru:'Готово',en:'Done'}[lang]);if(businessId(search)){setResult(null);setSearch('');setOffset(0)}else setResult(response.data);if(command==='publish')setDraft({title:'',message:'',kind:'update'});}
    } catch {setError(true);}
    finally{setBusy(false);}
  }
  async function changePromo(action:string,code:string,plan?:string,discount?:number,expires?:string) {
    if(busy||!await ask(lang,[promo[action==='issue'?4:action==='enable'?5:6],code,plan,discount,expires].filter(Boolean).join(' · '))) return;
    setBusy(true);setError(false);
    try {
      const response=await client.rpc('control_promos',{p_action:action,p_code:code,p_plan:plan,
        p_discount:discount,p_expires:expires,p_offset:offset});
      if(response.error) setError(true);else setResult(response.data);
    } catch {setError(true);}
    finally{setBusy(false);}
  }
  function go(next:Section) {review(false);setSection(next);setOffset(0);setSearch('');setResult(undefined);setError(false);}
  const records=Array.isArray(result)?result as RecordRow[]:[];
  const object=(result??{}) as Record<string,number|string|Record<string,number>>;
  const flags=(result??{}) as Record<string,unknown>;
  const amounts=object.plan_distribution as Record<string,number>|undefined;
  const selected=sections.indexOf(section);
  const links=(mobile:boolean)=><Navigation key={section} {...{busy,selected,preferences,lang,admin,logout}} labels={nav} choose={i=>{
    if(mobile)drawer.current?.close();
    if(sections[i]!==section)go(sections[i]);
  }}/>;
  const icons=[Users,Building2,Clock,UserPlus,Calendar,Timer,BadgeCheck,Layers,Wallet,Bot,Headphones];
  return <div className="control-console">
    <nav className="control-sections control-sections-desktop" aria-label={menuCopy[0]}>{links(false)}</nav>
    <dialog ref={drawer} id="control-section-drawer" className="menu-drawer control-drawer" aria-label={menuCopy[0]}
      onClose={()=>setMenuOpen(false)} onClick={event=>{if(event.target===event.currentTarget)drawer.current?.close();}}>
      <div className="drawer-content">
        <div className="drawer-brand">
          <button className="icon-button" type="button" autoFocus aria-label={menuCopy[1]} onClick={()=>drawer.current?.close()}><X size={20}/></button>
        </div>
        <nav className="drawer-links" aria-label={menuCopy[0]}>{links(true)}</nav>
      </div>
    </dialog>
    <section className="control-content" aria-busy={busy}>
      <header className="cp-bar">    <button className="control-menu-toggle" type="button" aria-label={menuCopy[0]} aria-controls="control-section-drawer"
      aria-haspopup="dialog" aria-expanded={menuOpen} onClick={()=>{
        drawer.current?.showModal();
        setMenuOpen(true);
      }}><Menu size={20} aria-hidden="true"/></button>
<h2>{section==='security'?{uz:'Faoliyat tarixi',ru:'История действий',en:'Activity log'}[lang]:nav[selected]}</h2><ShieldCheck size={20}/></header>
      {toast&&<div className="cp-toast" role="status">{toast}</div>}
      {section==='users'&&<ControlPeople {...{client,lang,t}} manage={id=>{go('subscriptions');setSearch(id);openWallet(id)}}/>}
      {section==='settings'&&<article><h3>{admin}</h3><div className="controls">{preferences}</div>{device}</article>}
      {error&&<p role="alert">{t[5]}</p>}
      {hasRpc&&result===undefined&&!error&&<div className="loading-skeleton" role="status" aria-label={t[4]}/>}
      {section==='payments'&&walletEnabled&&<TopupInbox client={client} lang={lang}/>}
      {section==='payments'&&<ManualSubscriptions client={client} lang={lang} confirmAction={message=>ask(lang,message)}/>}
      {section==='settings'&&<ControlPassword client={client} lang={lang} changed={passwordChanged}/>}
      {section==='support'&&<SupportDesk client={client} lang={lang}/>}
      {section==='ai'&&<AIControl client={client} lang={lang}/>}
      {section==='shops'&&<ControlShops client={client} lang={lang}/>}
      {section==='privacy'&&<ControlPrivacy client={client} lang={lang}/>}
      {section==='dashboard'&&result!=null&&<>
        <div className="grid control-metrics">{[0,1,6,5,7,2,8,3,4,9,10].map(i=>{
          const key=metricKeys[i],Icon=icons[i],v=String(object[key]??'—');
          return <article key={key}><span><Icon size={17}/>{metrics[i]}</span><strong>{/^\d+$/.test(v)?BigInt(v).toLocaleString(lang):v}</strong></article>
        })}</div>
         {summary&&<div className="grid control-metrics">{['stores','pending','ending','cash','bonus'].map((k,i)=><article key={k}><span>{extra[i]}</span><strong>{BigInt(summary[k]).toLocaleString(lang)}</strong></article>)}</div>}
        <div className="cp-graphs">{amounts&&<Distribution values={amounts} lang={lang}/>}
        {object.new_7d!=null&&object.previous_new_7d!=null&&<article className="cp-trend">
        <select aria-label={metrics[3]} value={period} onChange={e=>range(+e.target.value)}><option value={0}>{metrics[3]}</option><option value={1}>{metrics[4]}</option></select>
        <strong>{String(object[period?'previous_new_7d':'new_7d'])}</strong>
        {[3,4].map((i,n)=><label key={i}>{metrics[i]} · {String(object[metricKeys[i]])}<span><i style={{width:Number(object[metricKeys[i]])*100/Math.max(1,Number(object.new_7d),Number(object.previous_new_7d))+'%',opacity:period===n?1:.38}}/></span></label>)}</article>}</div>
        <details><summary>{noticeText[5]} · CONTROL 1.0.2.1 · #21</summary>
          <p>Supabase RPC · {health?dateTime.format(new Date(health.observed_at)):healthText[3]}</p>
          <p>Service Worker · {navigator.serviceWorker?.controller?'✓':'—'}</p>
        {health?<div className="grid control-metrics">
          {health.sales_from && health.sales_count !== undefined && health.gross_sales_uzs !== undefined && <>
            <article><span>{commerceText[0]}</span><strong>{health.sales_count.toLocaleString(lang)}</strong>
              <small>{commerceText[3]} {date.format(new Date(health.sales_from))}</small></article>
            <article><span>{commerceText[1]}</span><strong>{BigInt(health.gross_sales_uzs).toLocaleString(lang)}</strong></article>
          </>}
          <article><span>{commerceText[2]}</span><time dateTime={health.observed_at}>{dateTime.format(new Date(health.observed_at))}</time></article>
          <article>{healthText[0]} <strong>{health.telegram_pending}</strong></article>
          <article>{healthText[1]} <strong>{health.telegram_uncertain}</strong></article>
          <article>{healthText[2]}</article>
        </div>:<p>{healthText[3]}</p>}
        </details>
      </>}
      {section==='flags'&&<>
        {!error&&result!==undefined&&<section className="feature-list" aria-live="polite">
          {[UserPlus,Bot].map((Icon,i)=>{
            const value=i?flags.ai:flags.registration_open;
            const known=typeof value==='boolean';
            return <div key={i} className="feature-row">
              <span className="feature-symbol"><Icon size={21}/></span>
              <strong>{t[24+i]}</strong>
              <span className="feature-state" data-active={known?value:undefined}>{known?flagText[(i?4:0)+(value?0:1)]:flagText[6]}</span>
              {i===0?known&&<><p>{flagText[value?2:3]}</p>
                {import.meta.env.VITE_CONTROL_REGISTRATION_78==='1'&&<button type="button" className="signup-mode" disabled={busy}
                  onClick={()=>void setRegistration(!value)}>{modeCopy[value?1:0]}<ChevronRight size={16}/></button>}</>:
                <button type="button" onClick={()=>go('ai')}>{flagText[8]}<ChevronRight size={16}/></button>}
            </div>
          })}
        </section>}
        <button className="feature-refresh" disabled={busy||(result===undefined&&!error)} onClick={()=>{setError(false);setResult(undefined);reloadFlags(n=>n+1)}}><RefreshCw size={17}/>{flagText[7]}</button>
      </>}
      {['businesses','subscriptions'].includes(section)&&
        <input type="search" aria-label={t[0]} placeholder={'ID · '+t[0]} value={search} disabled={busy} onChange={e=>{setSearch(e.target.value);setOffset(0);}}/>}
      {section==='notifications'&&<form onSubmit={async e=>{
        e.preventDefault();
        if(busy)return;
        if(preview){
          if(audience && await ask(lang,noticeText[2]+' · '+noticeText[1]+' ('+audience+')?')){
            review(false);await change('publish',draft);
          }
          return;
        }
        setBusy(true);count(undefined);
        try{
          const response=await client.rpc('control_platform',{p_area:'dashboard',p_search:'',p_offset:0});
          if(!response.error&&Number.isSafeInteger(response.data?.users))count(response.data.users);
          review(true);
        }finally{setBusy(false)}
      }}>
        {preview?<article style={{overflowWrap:'anywhere'}}><strong>{draft.title}</strong><p>{draft.message}</p>
          <small>{t[17+['update','maintenance','subscription'].indexOf(draft.kind)]} · {audience===undefined?noticeText[6]:noticeText[1]+' · '+audience}</small>
          <button type="button" disabled={busy} onClick={()=>review(false)}>{noticeText[3]}</button></article>:<>
        <label>{t[13]}<input value={draft.title} disabled={busy} onChange={e=>setDraft({...draft,title:e.target.value})} name="title" maxLength={120} required/></label>
        <label>{t[14]}<textarea value={draft.message} disabled={busy} onChange={e=>setDraft({...draft,message:e.target.value})} name="message" maxLength={2000} required/></label>
        <select value={draft.kind} disabled={busy} onChange={e=>setDraft({...draft,kind:e.target.value})} name="kind" aria-label={nav[selected]}>{['update','maintenance','subscription'].map((kind,i)=><option key={kind} value={kind}>{t[17+i]}</option>)}</select>
        <button type="button" disabled={busy} onClick={()=>setDraft({title:'',message:'',kind:'update'})}>{noticeText[4]}</button></>}
        <button disabled={busy||(preview&&!audience)}>{preview?t[15]:noticeText[0]}</button>
      </form>}
      {section==='promos'&&<form onSubmit={event=>{
        event.preventDefault();
        const fields=new FormData(event.currentTarget);
        void changePromo('issue',String(fields.get('code')),String(fields.get('plan')),
          Number(fields.get('discount')),String(fields.get('expires'))+'T23:59:00+05:00');
      }}>
        <label>{promo[0]}<input name="code" required minLength={6} maxLength={40} pattern="[A-Za-z0-9]{6,40}"/></label>
        <label>{promo[1]}<select name="plan">{plans.filter(plan=>plan.id!=='FREE').map(plan=><option key={plan.id}>{plan.id}</option>)}</select></label>
        <label>{promo[2]}<input type="number" name="discount" min="1" max="99" required/></label>
        <label>{promo[3]}<input type="date" name="expires" required/></label>
        <button disabled={busy}>{promo[4]}</button>
      </form>}
      {Array.isArray(result)&&!records.length&&<p>{t[3]}</p>}
      {records.slice(0,25).map(row=><article key={String(row.id??row.code)} className="control-record">
        {(section==='businesses'||section==='subscriptions')&&<>
          <strong>{row.name} · {row.effective_plan}</strong>
          <small>{row.business_type}</small>
          <small>{t[20]} {row.branches} · {t[21]} {row.employees} · {t[22]} {row.products}</small>
          {row.paid_until&&<time>{new Date(String(row.paid_until)).toLocaleDateString(lang)}</time>}
          {section==='subscriptions'&&walletEnabled&&<details open={walletShop===String(row.id)} onToggle={e=>{const opened=e.currentTarget.open;openWallet(old=>opened?String(row.id):old===String(row.id)?undefined:old)}}><summary>{{uz:'Balans va obuna',ru:'Баланс и подписка',en:'Balance and subscription'}[lang]}</summary>
            {walletShop===String(row.id)&&<Balance admin shopName={String(row.name)} business={String(row.id)} client={client} lang={lang}/>}</details>}
          {section==='subscriptions'&&!walletEnabled&&<details><summary>{nav[4]}</summary><form onSubmit={async e=>{
            e.preventDefault();const values=new FormData(e.currentTarget);
            const action=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')??'grant-plan';
            const until=String(values.get('until')||'');
            if(action==='grant-plan'&&(!until||Date.parse(until+'T23:59:00+05:00')<=Date.now())){setError(true);return}
            if(action==='grant-plan'&&row.paid_until&&Date.parse(String(row.paid_until))>Date.now()&&
             (row.plan!==values.get('plan')||Date.parse(until+'T23:59:00+05:00')<Date.parse(String(row.paid_until)))){
              notify({uz:'To‘langan muddatni qisqartirib bo‘lmaydi',ru:'Нельзя сокращать оплаченный срок или менять активный тариф без перерасчёта',en:'Cannot shorten a paid term or change an active plan without proration'}[lang]);return;
            }
            const label=action==='grant-plan'?t[10]+' · '+values.get('plan')+' · '+until:action==='cancel-plan'?t[11]:t[12];
            if(await ask(lang,[row.name,row.effective_plan,row.paid_until,label,values.get('reason')].join('\n')))void change(action,{id:row.id,reason:values.get('reason'),plan:values.get('plan'),until:until?until+'T23:59:00+05:00':null});
          }}>
            <label>{t[6]}<input name="reason" minLength={4} maxLength={300} required/></label>
            <select name="plan" aria-label={nav[selected]}>{plans.filter(plan=>plan.id!=='FREE').map(plan=><option key={plan.id}>{plan.id}</option>)}</select>
            <input name="until" type="date" aria-label={t[10]}/>
            <button disabled={busy} value="grant-plan">{t[10]}</button><button disabled={busy} value="cancel-plan">{t[11]}</button>
            <button disabled={busy} value="end-trial">{t[12]}</button>
          </form></details>}
        </>}
        {section==='finance'&&<><strong>{row.amount_uzs} UZS · {row.plan}</strong><small>{row.business_id} · {row.created_at}</small></>}
        {section==='promos'&&<>
          <strong>{row.code} · {row.discount_percent}% · {row.plan||'—'}</strong><small>{row.use_count}/3 · {row.expires_at}</small>
          <button disabled={busy} onClick={()=>void changePromo(row.enabled?'disable':'enable',String(row.code))}>{promo[row.enabled?6:5]}</button>
          {row.uses?.length?<details><summary>{promo[7]}</summary><ul>{row.uses.map(item=><li key={item.request??item.business}>{item.business} · {item.request??'—'}</li>)}</ul></details>:null}
        </>}
        {section==='security'&&<><strong>{row.action}</strong><small>{row.actor} · {row.created_at}</small>{row.detail&&<code>{JSON.stringify(row.detail)}</code>}</>}
        {section==='notifications'&&<><strong>{row.title}</strong><p>{row.message}</p>
          {row.archived_at?<small>{t[23]}</small>:<button disabled={busy} onClick={async ()=>{if(await ask(lang,String(row.title)+'?'))void change('archive',{id:row.id});}}>{t[16]}</button>}
        </>}
      </article>)}
      {(offset>0||records.length>25)&&<div className="controls">
        <button disabled={offset===0||busy} onClick={()=>setOffset(offset-25)}>{t[1]}</button>
        <button disabled={records.length<26||busy} onClick={()=>setOffset(offset+25)}>{t[2]}</button>
      </div>}
    </section>
  </div>;
}

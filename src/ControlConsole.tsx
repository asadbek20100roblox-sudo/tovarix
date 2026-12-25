import {RetailControl} from './RetailControl';
import {retail105} from './capabilities';
import {SmartControl} from './SmartControl';
import {smart103} from './capabilities';
import {ControlTerm} from './ControlTerm';
import {ask,Navigation,Distribution} from './ControlUI';
import {ControlPeople} from './ControlPeople';
import {ScreenRecovery} from './ScreenRecovery';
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
import { displayDate,displayInteger,emptyNotice,noticeTemplates,validNotice } from './control-operations';
import type { NoticeDraft,NoticeKind } from './control-operations';
import './control-operations.css';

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
function validSectionResponse(section:Section,data:unknown):boolean {
  if(section==='dashboard'||section==='flags')return data!==null&&typeof data==='object'&&!Array.isArray(data);
  return Array.isArray(data)&&data.every(row=>row!==null&&typeof row==='object'&&!Array.isArray(row));
}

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
  const [section,setSection]=useState<Section>(()=>location.hash==='#legal-release-checklist'?'privacy':'dashboard');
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
  const readEpoch=useRef(0);
  const [readRevision,retryRead]=useState(0);
  const sectionContent=useRef<HTMLElement>(null);
  const scrollToSection=useRef(false);
  const retryText={uz:'Qayta yuklash',ru:'Повторить загрузку',en:'Retry loading'}[lang];
  const [busy,setBusy]=useState(false);
  const [summary,setSummary]=useState<Record<string,string>>();
  const [dashboardRevision,refreshDashboard]=useState(0);
  const [dashboardUpdated,setDashboardUpdated]=useState<string>();
  const dashboardText={uz:['Ko‘rsatkichlarni yangilash','Oxirgi yangilanish','Hozirgi ma’lumot olinmadi'],ru:['Обновить показатели','Обновлено','Актуальные данные не получены'],en:['Refresh dashboard','Last refreshed','Current data unavailable']}[lang];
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
    if(import.meta.env.VITE_CONTROL_DIRECTORY_76==='1')void Promise.resolve(client.rpc('control_summary')).then(r=>{if(active)setSummary(r.error?undefined:r.data)}).catch(()=>{if(active)setSummary(undefined)});
    void Promise.resolve(client.rpc('control_integration_health')).then(response=>{
      if(active)setHealth(response.error?undefined:response.data);
    }).catch(()=>{if(active)setHealth(undefined)});
    return ()=>{active=false;};
  },[client,section,dashboardRevision]);
  const [draft,setDraft]=useState<NoticeDraft>(emptyNotice);
  const [templatePrompt,setTemplatePrompt]=useState('');
  const [noticeFailure,setNoticeFailure]=useState(false);
  const [noticeRecovery,setNoticeRecovery]=useState<'none'|'pending'|'failed'>('none');
  const noticeBlocked=useRef(false);
  const noticeSubmission=useRef(false);
  const mutationLock=useRef(false);
  const [audience,count]=useState<number>();
  const [preview,review]=useState(false);
  const noticeText={
    uz:['Ko‘rib chiqish','Barcha akkauntlar','Tasdiqlash','Tahrirlash','Qoralamani tozalash','Tizim holati','Auditoriya aniqlanmadi'],
    ru:['Предпросмотр','Все аккаунты','Подтвердить','Изменить','Очистить черновик','Состояние системы','Аудитория неизвестна'],
    en:['Preview','All accounts','Confirm','Edit','Clear draft','System health','Audience unavailable']
  }[lang];
  const composerText={uz:['E’lon shabloni','O‘zingiz yozing','Auditoriyani qayta tekshirish','To‘liq sarlavha va matn kiriting','E’lon yuborilgani tasdiqlanmadi. Takrorlashdan oldin e’lonlar ro‘yxatini tekshiring.','E’lonlarni qayta yuklash'],ru:['Шаблон объявления','Написать самостоятельно','Повторить проверку аудитории','Заполните заголовок и текст','Публикация не подтверждена. Проверьте список объявлений, прежде чем повторять.','Повторить обновление объявлений'],en:['Announcement template','Write your own','Retry audience check','Enter a title and message','Publication not confirmed. Check the announcements list before trying again.','Retry announcements refresh']}[lang];
  const [error,setError]=useState(false);
  const [toast,notify]=useState('');
  const [period,range]=useState(0);
  useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>notify(''),3500);return()=>clearTimeout(timer)},[toast]);
  const hasRpc=section!=='users'&&section!=='payments'&&section!=='settings'&&section!=='support'&&section!=='ai'&&section!=='shops'&&section!=='privacy';

  useEffect(()=>{
    if(!hasRpc) return;
    let active=true;
    const epoch=readEpoch.current;
    const current=()=>active&&epoch===readEpoch.current;
    const timeout=window.setTimeout(()=>{
      if((section==='subscriptions'||section==='businesses')&&businessId(search)){
        void findTerm(search,async n=>{
          if(!current())return null;
          const r=await client.rpc('control_platform',{p_area:section,p_search:'',p_offset:n});
          return r.error?null:r.data;
        }).then(row=>{if(current()){setError(!row);setResult(row?[row]:null)}}).catch(()=>{if(current()){setResult(null);setError(true)}});
        return;
      }
      const request=section==='promos'?client.rpc('control_promos',{p_offset:offset}):client.rpc('control_platform',{p_area:section,p_search:search,p_offset:offset});
      void Promise.resolve(request).then(response=>{
        if(!current()) return;
        const recovering=section==='notifications'&&offset===0&&noticeBlocked.current;
        const invalid=Boolean(response.error)||!validSectionResponse(section,response.data);
        setError(invalid);
        setResult(invalid?null:response.data);
        if(recovering){noticeBlocked.current=invalid;setNoticeRecovery(invalid?'failed':'none');}
        if(section==='dashboard')setDashboardUpdated(invalid?undefined:new Date().toISOString());
      }).catch(()=>{if(current()){setError(true);setResult(null);if(section==='dashboard')setDashboardUpdated(undefined);if(section==='notifications'&&offset===0&&noticeBlocked.current)setNoticeRecovery('failed')}});
    },search?150:0);
    return ()=>{active=false;window.clearTimeout(timeout);};
  },[client,hasRpc,offset,search,section,flagsRevision,dashboardRevision,readRevision]);
  // Never leave actions from the previous search/page clickable while a new read is pending.
  function clearRead(){readEpoch.current++;setResult(undefined);setError(false);}
  function reloadRead(){
    if(section==='notifications'&&noticeBlocked.current){reloadAnnouncements();return;}
    clearRead();
    if(section==='dashboard'){setHealth(undefined);setSummary(undefined);setDashboardUpdated(undefined);refreshDashboard(n=>n+1)}
    else if(section==='flags')reloadFlags(n=>n+1);
    else retryRead(n=>n+1);
  }
  function updateSearch(value:string){if(value===search&&offset===0)return;clearRead();setSearch(value);setOffset(0);}
  function updateOffset(value:number){if(value===offset)return;clearRead();setOffset(value);}
  useEffect(()=>{if(scrollToSection.current){scrollToSection.current=false;window.scrollTo({top:0,behavior:'instant'});sectionContent.current?.focus({preventScroll:true});}},[section]);
  async function change(command:string,payload:Record<string,unknown>) {
    if(busy||mutationLock.current) return false;
    mutationLock.current=true;setBusy(true);setError(false);
    try {
      const response=await client.rpc('control_platform',{p_area:section,p_search:search,p_offset:offset,p_command:command,p_payload:payload});
      if(response.error){setError(true);return false;} else {notify({uz:'Bajarildi',ru:'Готово',en:'Done'}[lang]);if(businessId(search)){setResult(null);setSearch('');setOffset(0)}else setResult(response.data);if(command==='publish'){setDraft(emptyNotice());setTemplatePrompt('');setNoticeFailure(false);}return true;}
    } catch {setError(true);return false;}
    finally{mutationLock.current=false;setBusy(false);}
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
  function reloadAnnouncements(){
    // Only a successful newest-page list read may release the publication lock.
    noticeBlocked.current=true;setNoticeRecovery('pending');clearRead();setOffset(0);reloadFlags(n=>n+1);
  }
  async function checkAudience() {
    setBusy(true);count(undefined);setError(false);
    try{
      const response=await client.rpc('control_platform',{p_area:'dashboard',p_search:'',p_offset:0});
      if(!response.error&&Number.isSafeInteger(response.data?.users)&&response.data.users>=0)count(response.data.users);
    }catch{/* unavailable remains explicit; retry is a read only */}
    finally{review(true);setBusy(false)}
  }
  function go(next:Section) {scrollToSection.current=true;clearRead();if(location.hash==='#legal-release-checklist')history.replaceState(null,'',location.pathname+location.search);review(false);setSection(next);setOffset(0);setSearch('');setResult(undefined);setError(false);if(next==='dashboard'){setHealth(undefined);setSummary(undefined);setDashboardUpdated(undefined)}}
  const records=Array.isArray(result)?result as RecordRow[]:[];
  const object=(result??{}) as Record<string,number|string|Record<string,number>>;
  const flags=(result??{}) as Record<string,unknown>;
  const distribution=object.plan_distribution;
  const amounts=distribution&&typeof distribution==='object'&&!Array.isArray(distribution)&&Object.values(distribution).every(value=>typeof value==='number'&&Number.isFinite(value)&&value>=0)?distribution:undefined;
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
    <section ref={sectionContent} className="control-content" data-update-blocked={busy} aria-busy={busy} tabIndex={-1}>
      <header className="cp-bar">    <button className="control-menu-toggle" type="button" aria-label={menuCopy[0]} aria-controls="control-section-drawer"
      aria-haspopup="dialog" aria-expanded={menuOpen} onClick={()=>{
        drawer.current?.showModal();
        setMenuOpen(true);
      }}><Menu size={20} aria-hidden="true"/><span className="control-menu-caption">{{uz:'Bo‘limlar',ru:'Разделы',en:'Sections'}[lang]}</span></button>
<h2>{section==='security'?{uz:'Faoliyat tarixi',ru:'История действий',en:'Activity log'}[lang]:nav[selected]}</h2><ShieldCheck size={20}/></header>
      <ScreenRecovery lang={lang} resetKey={section} onClose={()=>{if(section!=='dashboard')go('dashboard');else reloadRead()}}>
      {toast&&<div className="cp-toast" role="status">{toast}</div>}
      {section==='users'&&<ControlPeople {...{client,lang,t}} manage={id=>{go('subscriptions');setSearch(id);openWallet(id)}}/>}
      {section==='settings'&&<article><h3>{admin}</h3><div className="controls">{preferences}</div>{device}</article>}
      {error&&<div className="control-read-error" role="alert"><p>{t[5]}</p>{hasRpc&&<button type="button" onClick={reloadRead} disabled={busy}><RefreshCw size={16} aria-hidden="true"/>{retryText}</button>}</div>}
      {hasRpc&&result===undefined&&!error&&<div className="loading-skeleton" role="status" aria-label={t[4]}/>}
      {section==='payments'&&walletEnabled&&<TopupInbox client={client} lang={lang}/>}
      {section==='payments'&&<ManualSubscriptions editTerm={id=>{go('subscriptions');setSearch(id);openWallet(id)}} client={client} lang={lang} confirmAction={message=>ask(lang,message)}/>}
      {section==='settings'&&<ControlPassword client={client} lang={lang} changed={passwordChanged}/>}
      {section==='support'&&<SupportDesk client={client} lang={lang}/>}
      {section==='ai'&&<AIControl client={client} lang={lang}/>}
      {section==='shops'&&<ControlShops client={client} lang={lang}/>}
      {section==='privacy'&&<ControlPrivacy client={client} lang={lang}/>}
      {section==='dashboard'&&<aside className="cp-ops-toolbar">
        <small role="status">{dashboardUpdated?dashboardText[1]+' · '+displayDate(dashboardUpdated,dateTime):result===undefined&&!error?t[4]:dashboardText[2]}</small>
        <button type="button" disabled={busy||result===undefined&&!error} onClick={reloadRead}><RefreshCw size={16} aria-hidden="true"/>{dashboardText[0]}</button>
      </aside>}
      {section==='dashboard'&&result!=null&&<>
        <div className="grid control-metrics">{[0,1,6,5,7,2,8,3,4,9,10].map(i=>{
          const key=metricKeys[i],Icon=icons[i],v=displayInteger(object[key],lang);
          return <article key={key}><span><Icon size={17}/>{metrics[i]}</span><strong>{v}</strong></article>
        })}</div>
         {summary&&<div className="grid control-metrics">{['stores','pending','ending','cash','bonus'].map((k,i)=><article key={k}><span>{extra[i]}</span><strong>{displayInteger(summary[k],lang)}</strong></article>)}</div>}
        <div className="cp-graphs">{amounts&&<Distribution values={amounts} lang={lang}/>}
        {object.new_7d!=null&&object.previous_new_7d!=null&&<article className="cp-trend">
        <select aria-label={metrics[3]} value={period} onChange={e=>range(+e.target.value)}><option value={0}>{metrics[3]}</option><option value={1}>{metrics[4]}</option></select>
        <strong>{String(object[period?'previous_new_7d':'new_7d'])}</strong>
        {[3,4].map((i,n)=><label key={i}>{metrics[i]} · {String(object[metricKeys[i]])}<span><i style={{width:Number(object[metricKeys[i]])*100/Math.max(1,Number(object.new_7d),Number(object.previous_new_7d))+'%',opacity:period===n?1:.38}}/></span></label>)}</article>}</div>
        <details><summary>{noticeText[5]} · CONTROL 1.0.5 · #26</summary>
          <p>Supabase RPC · {health?displayDate(health.observed_at,dateTime):healthText[3]}</p>
          <p>Service Worker · {navigator.serviceWorker?.controller?'✓':'—'}</p>
        {health?<div className="grid control-metrics">
          {health.sales_from && health.sales_count !== undefined && health.gross_sales_uzs !== undefined && <>
            <article><span>{commerceText[0]}</span><strong>{displayInteger(health.sales_count,lang)}</strong>
              <small>{commerceText[3]} {displayDate(health.sales_from,date)}</small></article>
            <article><span>{commerceText[1]}</span><strong>{displayInteger(health.gross_sales_uzs,lang)}</strong></article>
          </>}
          <article><span>{commerceText[2]}</span><time dateTime={health.observed_at}>{displayDate(health.observed_at,dateTime)}</time></article>
          <article>{healthText[0]} <strong>{health.telegram_pending}</strong></article>
          <article>{healthText[1]} <strong>{health.telegram_uncertain}</strong></article>
          <article>{healthText[2]}</article>
        </div>:<p>{healthText[3]}</p>}
        </details>
      </>}
      {section==='flags'&&<>
        <RetailControl client={client} lang={lang} active={retail105}/>
        {smart103&&<SmartControl key={flagsRevision} client={client} lang={lang}/>}
        {!error&&result!==undefined&&<section className="feature-list" aria-live="polite">
          {[UserPlus,Bot].map((Icon,i)=>{
            const value=i?flags.ai:flags.registration_open;
            const known=typeof value==='boolean';
            return <div key={i} className="feature-row">
              <span className="feature-symbol"><Icon size={21}/></span>
              <strong>{t[24+i]}</strong>
              <span className="feature-state" data-active={known?value:undefined}>{known?flagText[(i?4:0)+(value?0:1)]:flagText[6]}</span>
              {i===0?known&&<p>{flagText[value?2:3]}</p>:
                <button type="button" onClick={()=>go('ai')}>{flagText[8]}<ChevronRight size={16}/></button>}
            </div>
          })}
        </section>}
        <button className="feature-refresh" disabled={result===undefined&&!error} onClick={reloadRead}><RefreshCw size={17}/>{flagText[7]}</button>
      </>}
      {['businesses','subscriptions'].includes(section)&&
        <input type="search" aria-label={t[0]} placeholder={'ID · '+t[0]} value={search} disabled={busy} onChange={e=>updateSearch(e.target.value)}/>}
      {section==='notifications'&&<form className="cp-ops-notice-form" onSubmit={async e=>{
        e.preventDefault();
        if(busy||noticeSubmission.current||noticeBlocked.current||!validNotice(draft))return;
        noticeSubmission.current=true;
        try{
          if(preview){
            if(audience && await ask(lang,noticeText[2]+' · '+noticeText[1]+' ('+audience+')?')){
              const success=await change('publish',{...draft,title:draft.title.trim(),message:draft.message.trim()});
              review(false);
              if(!success){
                setNoticeFailure(true);
                // A request may have been delivered despite a network error. Reload the list before a manual new preview.
                reloadAnnouncements();
              }
            }
          }else await checkAudience();
        }finally{noticeSubmission.current=false}
      }}>
        {noticeFailure&&<p role="alert">{composerText[4]}</p>}
        {noticeRecovery==='failed'&&<button type="button" disabled={busy} onClick={reloadAnnouncements}>{composerText[5]}</button>}
        {preview?<article className="cp-ops-preview"><strong>{draft.title.trim()}</strong><p>{draft.message.trim()}</p>
          <small>{t[17+['update','maintenance','subscription'].indexOf(draft.kind)]}</small>
          <small>{audience===undefined?noticeText[6]:noticeText[1]+' · '+audience}</small>
          <div className="controls">
            <button type="button" disabled={busy} onClick={()=>review(false)}>{noticeText[3]}</button>
            {audience===undefined&&<button type="button" disabled={busy} onClick={()=>{if(!noticeSubmission.current){noticeSubmission.current=true;void checkAudience().finally(()=>{noticeSubmission.current=false})}}}>{composerText[2]}</button>}
          </div></article>:<>
        <label>{composerText[0]}<select aria-label={composerText[0]} value="" disabled={busy} onChange={e=>{
          const kind=e.target.value as NoticeKind,tpl=noticeTemplates[lang][kind];
          if(tpl){setDraft(old=>({title:old.title.trim()?old.title:tpl.title,message:old.message,kind}));setTemplatePrompt(tpl.prompt)}
        }}><option value="">{composerText[1]}</option>{['update','maintenance','subscription'].map((kind,i)=><option key={kind} value={kind}>{t[17+i]}</option>)}</select></label>
        <label>{t[13]}<input value={draft.title} disabled={busy} onChange={e=>setDraft({...draft,title:e.target.value})} name="title" maxLength={120} required/></label>
        <small className="cp-ops-count">{draft.title.length} / 120</small>
        <label>{t[14]}<textarea value={draft.message} placeholder={templatePrompt||undefined} disabled={busy} onChange={e=>setDraft({...draft,message:e.target.value})} name="message" maxLength={2000} required/></label>
        <small className="cp-ops-count">{draft.message.length} / 2000</small>
        <select value={draft.kind} disabled={busy} onChange={e=>setDraft({...draft,kind:e.target.value as NoticeKind})} name="kind" aria-label={nav[selected]}>{['update','maintenance','subscription'].map((kind,i)=><option key={kind} value={kind}>{t[17+i]}</option>)}</select>
        <button type="button" disabled={busy} onClick={()=>{setDraft(emptyNotice());setTemplatePrompt('')}}>{noticeText[4]}</button></>}
        <button disabled={busy||noticeRecovery!=='none'||!validNotice(draft)||(preview&&!audience)}>{preview?t[15]:noticeText[0]}</button>
        {!preview&&!validNotice(draft)&&<small>{composerText[3]}</small>}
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
          {section!=='subscriptions'&&row.paid_until&&<time>{new Date(String(row.paid_until)).toLocaleDateString(lang)}</time>}
          {section==='subscriptions'&&walletEnabled&&<details open={walletShop===String(row.id)} onToggle={e=>{const opened=e.currentTarget.open;openWallet(old=>opened?String(row.id):old===String(row.id)?undefined:old)}}><summary>{{uz:'Balans va obuna',ru:'Баланс и подписка',en:'Balance and subscription'}[lang]}</summary>
            {walletShop===String(row.id)&&<Balance admin shopName={String(row.name)} business={String(row.id)} client={client} lang={lang}/>}</details>}
          {section==='subscriptions'&&!walletEnabled&&<ControlTerm key={[row.id,row.plan,row.paid_until,row.trial_until].join('/')}
            {...{client,row,lang,search,offset,busy,setBusy,notify}} update={setResult}/> }
        </>}
        {section==='finance'&&<><strong>{row.amount_uzs} UZS · {row.plan}</strong><small>{row.business_id} · {row.created_at}</small></>}
        {section==='promos'&&<>
          <strong>{row.code} · {row.discount_percent}% · {row.plan||'—'}</strong><small>{row.use_count}/3 · {row.expires_at}</small>
          <button disabled={busy} onClick={()=>void changePromo(row.enabled?'disable':'enable',String(row.code))}>{promo[row.enabled?6:5]}</button>
          {row.uses?.length?<details><summary>{promo[7]}</summary><ul>{row.uses.map(item=><li key={item.request??item.business}>{item.business} · {item.request??'—'}</li>)}</ul></details>:null}
        </>}
        {section==='security'&&<><strong>{row.action}</strong><small>{row.actor} · {row.created_at}</small>{row.detail!=null&&<details className="control-audit-details"><summary>{{uz:'Hodisa tafsilotlari',ru:'Подробности события',en:'Event details'}[lang]}</summary><pre><code>{JSON.stringify(row.detail,null,2)}</code></pre></details>}</>}
        {section==='notifications'&&<><strong>{row.title}</strong><p>{row.message}</p>
          {row.archived_at?<small>{t[23]}</small>:<button disabled={busy} onClick={async ()=>{if(await ask(lang,String(row.title)+'?'))void change('archive',{id:row.id});}}>{t[16]}</button>}
        </>}
      </article>)}
      {(offset>0||records.length>25)&&<div className="controls">
        <button disabled={offset===0||busy||section==='notifications'&&noticeRecovery!=='none'} onClick={()=>updateOffset(offset-25)}>{t[1]}</button>
        <button disabled={records.length<26||busy||section==='notifications'&&noticeRecovery!=='none'} onClick={()=>updateOffset(offset+25)}>{t[2]}</button>
      </div>}
      </ScreenRecovery>
    </section>
  </div>;
}

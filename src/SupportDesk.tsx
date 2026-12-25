import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CircleHelp, MessageSquare, RefreshCw } from 'lucide-react';
import type { Language } from './labels';
import './business-revision.css';

type Ticket = { id: string; subject: string; message: string; resolution?: string; closed_at?: string };
type Admin = {
  businesses: number; subscriptions: number; payments: number; ai_requests: number;
  tickets: Ticket[]; audit: { id: number; action: string; created_at: string }[];
};
const copy = {
  uz: ['Mavzu', 'Xabar', 'Yuborish', 'Yakunlash', 'Javob', 'Bizneslar', 'Obunalar', 'To‘lovlar', 'Bugungi AI so‘rovlari', 'Amallar jurnali', 'Ochiq', 'Yopiq'],
  ru: ['Тема', 'Сообщение', 'Отправить', 'Закрыть', 'Ответ', 'Предприятия', 'Подписки', 'Платежи', 'Запросы AI сегодня', 'Журнал действий', 'Открыто', 'Закрыто'],
  en: ['Subject', 'Message', 'Submit', 'Resolve', 'Response', 'Businesses', 'Subscriptions', 'Payments', 'AI requests today', 'Audit log', 'Open', 'Closed'],
} as const;
const ui = {
  uz: {title:'Yordam markazi',hint:'Muammo haqida yozing. Javobni shu yerda kuzating.',history:'So‘rovlar tarixi',openHistory:'Ochiq so‘rovlar',openEmpty:'Ochiq so‘rovlar yo‘q.',loading:'So‘rovlar yuklanmoqda…',error:'Yordam so‘rovlarini yuklab bo‘lmadi.',retry:'Qayta urinish',empty:'Hozircha yordam so‘rovlari yo‘q.',saved:'So‘rov tasdiqlandi.',writeError:'Natija tasdiqlanmadi. Qayta yuborishdan oldin tarixni tekshiring.',sending:'Yuborilmoqda…',refresh:'Yangilash',auditEmpty:'Hozircha yozuvlar yo‘q.'},
  ru: {title:'Центр поддержки',hint:'Опишите проблему и отслеживайте ответ здесь.',history:'История обращений',openHistory:'Открытые обращения',openEmpty:'Открытых обращений нет.',loading:'Загружаем обращения…',error:'Не удалось загрузить обращения.',retry:'Повторить',empty:'Обращений пока нет.',saved:'Запрос подтверждён.',writeError:'Результат не подтверждён. Проверьте историю перед повтором.',sending:'Отправка…',refresh:'Обновить',auditEmpty:'Записей пока нет.'},
  en: {title:'Support center',hint:'Describe the issue and follow the response here.',history:'Request history',openHistory:'Open requests',openEmpty:'No open requests.',loading:'Loading support requests…',error:'Could not load support requests.',retry:'Retry',empty:'No support requests yet.',saved:'Request confirmed.',writeError:'Result not confirmed. Check history before submitting again.',sending:'Sending…',refresh:'Refresh',auditEmpty:'No entries yet.'},
} as const;

type Props={client:SupabaseClient;lang:Language;business?:string};
export function SupportDesk(props:Props) {
  // Never show a previous business's tickets even while the replacement query is pending.
  return <ScopedSupportDesk key={props.business ? 'shop:'+props.business : 'platform'} {...props}/>;
}
function ScopedSupportDesk({client,lang,business}:Props) {
  const t = copy[lang],u=ui[lang];
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [phase,setPhase]=useState<'loading'|'ready'|'failed'>('loading');
  const [notice,setNotice]=useState<'saved'|'failed'|null>(null);
  const [busy, setBusy] = useState(false);
  const [revision, reload] = useState(0);
  const lock=useRef(false);

  useEffect(() => {
    let active = true;
    void (async()=>{
      setPhase('loading');
      try{
        if (business) {
          const result=await client.from('support_tickets').select('id,subject,message,resolution,closed_at')
            .eq('business_id', business).order('created_at', { ascending: false }).limit(50);
          if(result.error||!Array.isArray(result.data))throw new Error('support list unavailable');
          if (active) setTickets(result.data);
        } else {
          const result=await client.rpc('platform_overview');
          if(result.error||!Array.isArray(result.data?.tickets)||!Array.isArray(result.data?.audit))throw new Error('support overview unavailable');
          if (active) setAdmin(result.data);
        }
        if(active)setPhase('ready');
      }catch{if(active){setTickets([]);setAdmin(null);setPhase('failed')}}
    })();
    return () => { active = false; };
  }, [client, business, revision]);

  async function submit(e: FormEvent<HTMLFormElement>, ticket?: string) {
    e.preventDefault();
    if(lock.current)return;
    const form = e.currentTarget;
    const data = new FormData(form);
    lock.current=true;setBusy(true);setNotice(null);
    try {
      const result = business
        ? await client.from('support_tickets').insert({ business_id: business, subject: data.get('subject'), message: data.get('message') })
        : await client.rpc('resolve_ticket', { p_ticket: ticket, p_resolution: data.get('message') });
      if (result.error) throw result.error;
      form.reset();setNotice('saved');
      reload(n => n + 1);
    } catch {
      // There may have been a network interruption after the server received the request.
      setNotice('failed');reload(n=>n+1);
    } finally { lock.current=false;setBusy(false); }
  }
  const rows=business?tickets:admin?.tickets??[];
  return <section className="tvx-support" data-update-blocked={busy} aria-busy={phase==='loading'||busy}>
    {business&&<header className="tvx-support-hero"><CircleHelp aria-hidden="true"/><div><h2>{u.title}</h2><p>{u.hint}</p></div></header>}
    {notice&&<p role={notice==='failed'?'alert':'status'} className="tvx-support-message">{notice==='saved'?u.saved:u.writeError}</p>}
    {business&&<form className="tvx-support-form" onSubmit={e => void submit(e)}>
      <label>{t[0]}<input name="subject" required maxLength={120} /></label>
      <label>{t[1]}<textarea name="message" required maxLength={4000} rows={4} /></label>
      <button className="primary-button" disabled={busy}>{busy?u.sending:t[2]}</button>
    </form>}
    <div className="tvx-support-history-head"><h3>{business?u.history:u.openHistory}</h3><button type="button" disabled={phase==='loading'||busy} aria-label={phase==='failed'?u.retry:u.refresh} onClick={()=>reload(n=>n+1)}><RefreshCw size={18} aria-hidden="true"/>{phase==='failed'?u.retry:u.refresh}</button></div>
    {phase==='loading'?<p role="status" className="empty-state">{u.loading}</p>:phase==='failed'?<div role="alert" className="empty-state">{u.error}</div>:<>
      {!business&&admin&&<div className="grid">{[admin.businesses, admin.subscriptions, admin.payments, admin.ai_requests].map((value, i) =>
        <article key={i}><span>{t[5 + i]}</span><strong>{value}</strong></article>)}</div>}
      {!rows.length&&<p className="empty-state">{business?u.empty:u.openEmpty}</p>}
      {rows.map(ticket => <article key={ticket.id} className="tvx-support-ticket">
        <header><MessageSquare size={18} aria-hidden="true"/><b>{ticket.subject}</b><small className="status-chip">{t[ticket.closed_at ? 11 : 10]}</small></header>
        <p>{ticket.message}</p>{ticket.resolution&&<p>{t[4]} · {ticket.resolution}</p>}
        {!business&&!ticket.closed_at&&<form className="tvx-support-form" onSubmit={e => void submit(e, ticket.id)}>
          <label>{t[4]}<textarea name="message" required maxLength={4000} rows={3}/></label>
          <button disabled={busy}>{busy?u.sending:t[3]}</button>
        </form>}
      </article>)}
      {!business&&admin&&<><h3>{t[9]}</h3>
        {!admin.audit.length&&<p className="empty-state">{u.auditEmpty}</p>}
        {admin.audit.map(entry => <article key={entry.id}>{entry.action} · {new Date(entry.created_at).toLocaleString(lang)}</article>)}
      </>}
    </>}
  </section>;
}

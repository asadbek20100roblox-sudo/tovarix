import {telegram} from './legal/catalog';
import { useEffect, useRef, useState } from 'react';
import { CookieConsent } from './CookieConsent';
import type { SupabaseClient } from '@supabase/supabase-js';

const labels = {
  uz: {
    title: 'Maxfiylik sozlamalari', back: 'Ilovaga qaytish', legal: 'Huquqiy markaz',
    login: 'Sozlamalarni boshqarish uchun hisobingizga kiring.', pending: 'Yuklanmoqda…',
    error: 'Hisob sozlamalari hozir mavjud emas yoki amal bajarilmadi.', saved: 'Tanlov saqlandi.',
    consent: 'Rozilik sozlamalari', analytics: 'Ixtiyoriy tahlil', marketing: 'Marketing xabarlari',
    accept: 'Barchasini qabul qilish', reject: 'Barchasini rad etish', save: 'Tanlovni saqlash',
    history: 'So‘nggi o‘zgarishlar', allowed: 'Ruxsat berilgan', declined: 'Rad etilgan',
    download: 'Hisob ma’lumotlarini yuklab olish',
    scope: 'Faylda hisob ma’lumotlari, rozilik tarixi va o‘chirish so‘rovi mavjud. Do‘kon ma’lumotlari kiritilmaydi.',
    remove: 'Hisobni o‘chirishni so‘rash', confirm: 'O‘chirish so‘rovi yuborilsinmi?',
    requested: 'O‘chirish so‘rovi qayd etildi.', reviewed: 'O‘chirish so‘rovi ko‘rib chiqildi.',
  },
  ru: {
    title: 'Настройки конфиденциальности', back: 'Вернуться в приложение', legal: 'Правовой центр',
    login: 'Войдите в аккаунт, чтобы управлять настройками.', pending: 'Загрузка…',
    error: 'Настройки аккаунта недоступны или действие не выполнено.', saved: 'Настройки сохранены.',
    consent: 'Настройки согласия', analytics: 'Необязательная аналитика', marketing: 'Маркетинговые сообщения',
    accept: 'Принять всё', reject: 'Отклонить всё', save: 'Сохранить выбор',
    history: 'Последние изменения', allowed: 'Разрешено', declined: 'Отклонено',
    download: 'Скачать данные аккаунта',
    scope: 'В файл входят данные аккаунта, история согласий и запрос на удаление. Данные магазина исключены.',
    remove: 'Запросить удаление аккаунта', confirm: 'Отправить запрос на удаление?',
    requested: 'Запрос на удаление зарегистрирован.', reviewed: 'Запрос на удаление рассмотрен.',
  },
  en: {
    title: 'Privacy settings', back: 'Back to the app', legal: 'Legal center',
    login: 'Sign in to manage your settings.', pending: 'Loading…',
    error: 'Account settings are unavailable or the action could not be completed.', saved: 'Preferences saved.',
    consent: 'Consent preferences', analytics: 'Optional analytics', marketing: 'Marketing messages',
    accept: 'Accept all', reject: 'Reject all', save: 'Save preferences',
    history: 'Recent changes', allowed: 'Allowed', declined: 'Declined',
    download: 'Download account data',
    scope: 'The file contains account details, consent history and the deletion request. Store data is excluded.',
    remove: 'Request account deletion', confirm: 'Submit a deletion request?',
    requested: 'Your deletion request has been recorded.', reviewed: 'Your deletion request has been reviewed.',
  },
};

type Language = keyof typeof labels;
type Preferences = { analytics: boolean; marketing: boolean };
type PrivacyData = Preferences & {
  deletion: { id: string; reviewed_at: string | null } | null;
  history: (Preferences & { id: number; created_at: string })[];
};
type Action = 'read' | 'set_preferences' | 'export' | 'request_deletion';

export function PrivacySettings({ client }: { client: SupabaseClient | null }) {
  const requested = new URLSearchParams(location.search).get('lang');
  const lang: Language = requested === 'ru' || requested === 'en' ? requested : 'uz';
  const t = labels[lang];
  const [account, setAccount] = useState<string | null | undefined>();
  useEffect(() => {
    if (!client) return;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      setAccount(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, [client]);

  return <main className="workspace" lang={lang}>
    <nav><a href="/">{t.back}</a>{' · '}<a href={`/legal#${lang}`}>{t.legal}</a></nav>
    <h1>{t.title}</h1>
    <CookieConsent lang={lang} settings/>
    <p>{{
      uz:'Hisob ma’lumotlari yoki o‘chirish bo‘yicha yordam kerak bo‘lsa, Telegram orqali murojaat qiling.',
      ru:'По вопросам данных аккаунта и удаления обращайтесь в Telegram.',
      en:'For help with account data or deletion, contact us on Telegram.',
    }[lang]} <a href={telegram} target="_blank" rel="noreferrer">@uzPixelForge</a></p>
    {!client ? <p role="alert">{t.error}</p>
      : account === undefined ? <p role="status">{t.pending}</p>
      : account === null ? <p>{t.login}</p>
      : <AccountSettings key={account} client={client} account={account} lang={lang}/>}
  </main>;
}

function AccountSettings({ client, account, lang }: { client: SupabaseClient; account: string; lang: Language }) {
  const t = labels[lang];
  const [data, setData] = useState<PrivacyData | null>(null);
  const [choices, setChoices] = useState<Preferences>({ analytics: false, marketing: false });
  const [status, setStatus] = useState<'loading' | 'error' | 'saving' | 'saved' | 'idle'>('loading');
  const [attempt, setAttempt] = useState(0);
  const active = useRef(false);
  const sending = useRef(false);

  useEffect(() => {
    active.current = true;
    let stopped = false;
    void Promise.resolve(client.rpc('privacy_account', { p_action: 'read', p_account: account })).then(result => {
      if (stopped) return;
      if (result.error || !result.data) {
        setStatus('error');
        return;
      }
      const current = result.data as PrivacyData;
      setData(current);
      setChoices({ analytics: current.analytics, marketing: current.marketing });
      setStatus('idle');
    }).catch(() => { if (!stopped) setStatus('error'); });
    return () => { stopped = true; active.current = false; };
  }, [client, account, attempt]);

  async function act(action: Exclude<Action, 'read'>, preferences?: Preferences) {
    if (sending.current) return;
    sending.current = true;
    setStatus('saving');
    try {
      const args = { p_action: action, p_account: account };
      const { data: response, error } = await client.rpc('privacy_account', preferences
        ? { ...args, p_analytics: preferences.analytics, p_marketing: preferences.marketing }
        : args);
      if (!active.current) return;
      if (error || !response) {
        setStatus('error');
        return;
      }
      if (action === 'export') {
        const url = URL.createObjectURL(new Blob([JSON.stringify(response, null, 2)], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'tovarix-account.json';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const current = response as PrivacyData;
        setData(current);
        setChoices({ analytics: current.analytics, marketing: current.marketing });
      }
      setStatus('saved');
    } catch {
      if (active.current) setStatus('error');
    } finally {
      sending.current = false;
    }
  }

  const busy = status === 'loading' || status === 'saving';
  return <>
    {busy && <p role="status">{t.pending}</p>}
    {status === 'error' && <p role="alert">{t.error}</p>}
    {status === 'error' && !data && <button type="button" onClick={() => {
      setStatus('loading');
      setAttempt(value => value + 1);
    }}>{lang === 'uz' ? 'Qayta urinish' : lang === 'ru' ? 'Повторить' : 'Retry'}</button>}
    {status === 'saved' && <p role="status">{t.saved}</p>}
    {data && <>
      <fieldset disabled={busy}>
        <legend>{t.consent}</legend>
        <label><input type="checkbox" checked={choices.analytics} onChange={event => setChoices({ ...choices, analytics: event.target.checked })}/>{t.analytics}</label>
        <label><input type="checkbox" checked={choices.marketing} onChange={event => setChoices({ ...choices, marketing: event.target.checked })}/>{t.marketing}</label>
        <div className="toolbar">
          <button type="button" onClick={() => void act('set_preferences', { analytics: true, marketing: true })}>{t.accept}</button>
          <button type="button" onClick={() => void act('set_preferences', { analytics: false, marketing: false })}>{t.reject}</button>
          <button type="button" onClick={() => void act('set_preferences', choices)}>{t.save}</button>
        </div>
      </fieldset>
      <p>{t.scope}</p>
      <button type="button" disabled={busy} onClick={() => void act('export')}>{t.download}</button>
      {data.deletion ? <p role="status">{data.deletion.reviewed_at ? t.reviewed : t.requested}</p> : <button type="button" disabled={busy} onClick={() => {
        if (window.confirm(t.confirm)) void act('request_deletion');
      }}>{t.remove}</button>}
      <h2>{t.history}</h2>
      <ul>{data.history.map(entry => <li key={entry.id}>
        <time dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString(lang, { timeZone: 'Asia/Tashkent' })}</time>
        {' · '}{t.analytics}: {entry.analytics ? t.allowed : t.declined}{' · '}{t.marketing}: {entry.marketing ? t.allowed : t.declined}
      </li>)}</ul>
    </>}
  </>;
}

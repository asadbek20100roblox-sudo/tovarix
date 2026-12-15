import { useEffect, useState } from 'react';
import type { Language } from './labels';

const key = 'tovarix-cookie-consent-v1';
const copy = {
  uz: ['Brauzer maxfiyligi','Majburiy saqlash tizimga kirish va oflayn kassani ishlatish uchun kerak. Ixtiyoriy tahlil tanlovi shu brauzerda saqlanadi.',
    'Barchasini qabul qilish','Barchasini rad etish','Moslash','Ixtiyoriy tahlil','Tanlovni saqlash','Tanlovni o‘zgartirish','Tanlovni saqlab bo‘lmadi.'],
  ru: ['Конфиденциальность в браузере','Обязательное хранилище нужно для входа и офлайн-кассы. Выбор по необязательной аналитике сохраняется в этом браузере.',
    'Принять всё','Отклонить всё','Настроить','Необязательная аналитика','Сохранить выбор','Изменить выбор','Не удалось сохранить выбор.'],
  en: ['Browser privacy','Essential storage supports sign-in and offline checkout. Your optional analytics preference is saved in this browser.',
    'Accept all','Reject all','Customize preferences','Optional analytics','Save preferences','Change preferences','Could not save preferences.'],
} as const;

function readChoice() {
  try {
    const value = localStorage.getItem(key);
    if (value === 'allow') return true;
    if (value === 'reject') return false;
  } catch { /* Optional preferences are denied when storage is unavailable. */ }
  return null;
}

export function CookieConsent({ lang, settings = false }: { lang: Language; settings?: boolean }) {
  const [choice, setChoice] = useState(readChoice);
  const [customize, setCustomize] = useState(false);
  const [analytics, setAnalytics] = useState(() => readChoice() === true);
  const [error, setError] = useState(false);
  const t = copy[lang];
  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key !== key && event.key !== null) return;
      const current = readChoice();
      setChoice(current);
      setAnalytics(current === true);
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, []);

  function save(allowed: boolean) {
    try {
      localStorage.setItem(key, allowed ? 'allow' : 'reject');
      setChoice(allowed);
      setAnalytics(allowed);
      setError(false);
      setCustomize(false);
    } catch {
      setError(true);
    }
  }

  if (choice !== null && !customize && !settings) return null;
  return <aside className="browser-consent" aria-label={t[0]} lang={lang}>
    <strong>{t[0]}</strong>
    <p>{t[1]}</p>
    {error && <p role="alert">{t[8]}</p>}
    {(choice === null || customize) && <>
      <div className="toolbar">
        <button type="button" onClick={() => save(true)}>{t[2]}</button>
        <button type="button" onClick={() => save(false)}>{t[3]}</button>
        {!customize && <button type="button" onClick={() => setCustomize(true)}>{t[4]}</button>}
      </div>
      {customize && <>
        <label><input type="checkbox" checked={analytics} onChange={event => setAnalytics(event.target.checked)}/>{t[5]}</label>
        <button type="button" onClick={() => save(analytics)}>{t[6]}</button>
      </>}
    </>}
    {choice !== null && !customize && settings && <button type="button" onClick={() => setCustomize(true)}>{t[7]}</button>}
  </aside>;
}

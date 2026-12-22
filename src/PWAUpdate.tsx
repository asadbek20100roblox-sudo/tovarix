import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';

const blocked=()=>!!document.querySelector('[data-update-blocked="true"],dialog[open],form[aria-busy="true"]');
const copy = {
  uz: ['TOVARIX yangilanishi tayyor. Ishingizni saqlab, ilovani yangilang.', 'Yangilash'],
  ru: ['Обновление TOVARIX готово. Сохраните работу и обновите приложение.', 'Обновить'],
  en: ['A TOVARIX update is ready. Save your work, then update the app.', 'Update'],
};

export function PWAUpdate({worker='/sw.js'}:{worker?:string}) {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [applying, setApplying] = useState(false);
  const requested = useRef(false);
  const postponed = useRef<ServiceWorker | null>(null);
  useEffect(() => {
    if (!import.meta.env.PROD || Capacitor.isNativePlatform() || !('serviceWorker' in navigator)
      || !(location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) return;
    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    let installing: ServiceWorker | null = null;
    const available = () => {
      if (active && registration?.waiting && registration.waiting!==postponed.current && navigator.serviceWorker.controller) setWaiting(registration.waiting);
    };
    const stateChanged = () => { if (installing?.state === 'installed') available(); };
    const updateFound = () => {
      installing?.removeEventListener('statechange', stateChanged);
      installing = registration?.installing ?? null;
      installing?.addEventListener('statechange', stateChanged);
    };
    const check = () => { if (document.visibilityState === 'visible') {available();void registration?.update().catch(() => {});} };
    const changed = () => { if (requested.current && !blocked()) location.reload(); else {setApplying(false);setWaiting(null);} };
    void navigator.serviceWorker.register(worker,{updateViaCache:'none'}).then(value => {
      if (!active) return;
      registration = value;
      available();
      registration.addEventListener('updatefound', updateFound);
      updateFound();
      document.addEventListener('visibilitychange', check);
      navigator.serviceWorker.addEventListener('controllerchange', changed);
    }).catch(() => { /* Web app remains usable without installation. */ });
    return () => {
      active = false;
      installing?.removeEventListener('statechange', stateChanged);
      registration?.removeEventListener('updatefound', updateFound);
      document.removeEventListener('visibilitychange', check);
      navigator.serviceWorker.removeEventListener('controllerchange', changed);
    };
  }, [worker]);
  if (!waiting) return null;
  const language = document.documentElement.lang;
  const text = copy[language === 'ru' || language === 'en' ? language : 'uz'];
  return <aside className="pwa-update" role="status"><span>{text[0]}</span>
    <button disabled={applying} onClick={() => {
      if(blocked())return;
      requested.current = true;
      setApplying(true);
      waiting.postMessage({ type: 'SKIP_WAITING' });
    }}>{text[1]}</button>
    <button disabled={applying} onClick={()=>{postponed.current=waiting;setWaiting(null)}}>{{uz:'Keyinroq',ru:'Позже',en:'Later'}[language]??'Later'}</button>
  </aside>;
}

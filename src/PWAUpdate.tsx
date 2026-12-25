import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { isReloadBlocked } from './ScreenRecovery';

const copy = {
  uz: {ready:'TOVARIX yangilanishi tayyor. Ishingizni saqlab, ilovani yangilang.',update:'Yangilash',later:'Keyinroq',blocked:'Avval joriy ishni saqlang yoki ochiq oynani yoping.',reload:'Qayta yuklash',activated:'Yangilanish o‘rnatildi. Ishingizni saqlagach sahifani qayta yuklang.',slow:'Yangilanish cho‘zilyapti. Qayta urinishingiz mumkin.'},
  ru: {ready:'Обновление TOVARIX готово. Сохраните работу и обновите приложение.',update:'Обновить',later:'Позже',blocked:'Сначала сохраните текущую работу или закройте открытое окно.',reload:'Перезагрузить',activated:'Обновление установлено. Сохраните работу и перезагрузите страницу.',slow:'Обновление занимает больше времени. Можно повторить попытку.'},
  en: {ready:'A TOVARIX update is ready. Save your work, then update the app.',update:'Update',later:'Later',blocked:'Save your current work or close the open dialog first.',reload:'Reload',activated:'The update is installed. Save your work and reload the page.',slow:'The update is taking longer. You can try again.'},
};

export function PWAUpdate({worker='/sw.js'}:{worker?:string}) {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [applying, setApplying] = useState(false);
  const [activated, setActivated] = useState(false);
  const [hint, setHint] = useState<'blocked'|'slow'|null>(null);
  const requested = useRef(false);
  const postponed = useRef<ServiceWorker | null>(null);
  useEffect(() => {
    if (!import.meta.env.PROD || Capacitor.isNativePlatform() || !('serviceWorker' in navigator)
      || !(location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) return;
    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    let installing: ServiceWorker | null = null;
    let hadController=!!navigator.serviceWorker.controller;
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
    const changed = () => {
      if (!hadController) {hadController=!!navigator.serviceWorker.controller;return;}
      const accepted=requested.current;requested.current=false;
      if(accepted&&!isReloadBlocked()){location.reload();return;}
      setApplying(false);setWaiting(null);setActivated(true);setHint(isReloadBlocked()?'blocked':null);
    };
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
  useEffect(()=>{if(!applying)return;const timer=window.setTimeout(()=>{requested.current=false;setApplying(false);setHint('slow')},12000);return()=>window.clearTimeout(timer)},[applying]);
  if (!waiting&&!activated) return null;
  const language = document.documentElement.lang;
  const text = copy[language === 'ru' || language === 'en' ? language : 'uz'];
  return <aside className="pwa-update" role="status"><span>{activated?text.activated:text.ready}</span>
    <button disabled={applying} onClick={() => {
      if(isReloadBlocked()){setHint('blocked');return;}
      setHint(null);
      if(activated){location.reload();return;}
      if(!waiting)return;
      requested.current = true;
      setApplying(true);
      try{waiting.postMessage({ type: 'SKIP_WAITING' });}catch{requested.current=false;setApplying(false);setHint('slow');}
    }}>{activated?text.reload:text.update}</button>
    <button disabled={applying} onClick={()=>{postponed.current=waiting;setWaiting(null);setActivated(false);setHint(null)}}>{text.later}</button>
    {hint&&<span className="pwa-update-hint" role="status">{text[hint]}</span>}
  </aside>;
}

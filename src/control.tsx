import { PWAUpdate } from './PWAUpdate';
import { validControlTarget } from './control-origin';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { Eye, EyeOff, LogOut, Moon, Sun, ShieldCheck } from 'lucide-react';
import { AccountAccess } from './AccountAccess';
import { Brand } from './AppNavigation';
import { ControlConsole } from './ControlConsole';
import { languageNames } from './labels';
import type { Language } from './labels';
import { connectSupabaseWithOrigin } from './supabase';
import { controlRecoveryRedirect, recoveryTokenFromLink } from './control-recovery';
import { controlStorageKey, resetControlActivity, trustedControlIdleMs, watchControlIdle } from './control-idle';
import { trustedDeviceStorage } from './control-device';
import { selectControlFactor, setupControlFactor } from './control-mfa';
import type { ControlFactor } from './control-mfa';
import './style.css';
import './premium.css';
import './control-night.css';
import {readControlDensity, saveControlDensity} from './control-appearance';
import type {ControlDensity} from './control-appearance';

const copy = {
  uz: ['Administrator kirishi','Parol','Kirish','TOTP sozlash','Autentifikator kodi','Tasdiqlash','Kirish yopiq','Chiqish','Tungi mavzu'],
  ru: ['Вход администратора','Пароль','Войти','Настроить TOTP','Код приложения-аутентификатора','Подтвердить','Доступ закрыт','Выйти','Тёмная тема'],
  en: ['Administrator sign-in','Password','Sign in','Set up TOTP','Authenticator code','Verify','Access closed','Sign out','Dark theme'],
} as const;

const accessCopy = {
  uz: ['Login','Parolni ko‘rsatish','Parolni yashirish','Kirishni tiklash','Agar manzil mos kelsa, tiklash xati yuboriladi.','Kirish muvaffaqiyatsiz. Ma’lumotlarni tekshiring yoki keyinroq urinib ko‘ring.'],
  ru: ['Логин','Показать пароль','Скрыть пароль','Восстановить доступ','Если адрес подходит, будет отправлено письмо для восстановления.','Вход не выполнен. Проверьте данные или попробуйте позже.'],
  en: ['Username','Show password','Hide password','Recover access','If the address is eligible, a recovery email will be sent.','Sign-in failed. Check your details or try again later.'],
} as const;
const feedback = {
  uz: { working: 'Iltimos, kuting…', mfa: 'Ikki bosqichli tasdiqlash', code: 'Kod tasdiqlanmadi. Yangi kod bilan qayta urinib ko‘ring.', retry: 'Xizmatga ulanib bo‘lmadi. Internetni tekshiring va qayta urinib ko‘ring.', expired: 'Havola eskirgan yoki yaroqsiz. Yangi tiklash havolasini so‘rang.', email: 'Administrator emaili' },
  ru: { working: 'Подождите…', mfa: 'Двухфакторная проверка', code: 'Код не подтверждён. Повторите с новым кодом.', retry: 'Сервис недоступен. Проверьте соединение и повторите попытку.', expired: 'Ссылка истекла или недействительна. Запросите новую.', email: 'Email администратора' },
  en: { working: 'Please wait…', mfa: 'Two-factor verification', code: 'Code not verified. Try again with a new code.', retry: 'Service unavailable. Check your connection and try again.', expired: 'The link expired or is invalid. Request another recovery link.', email: 'Administrator email' },
} as const;

const recoveryCopy = {
  uz: ['Xatdagi havolani ochmasdan nusxalang va shu yerga qo‘ying.', 'Xatdagi tiklash havolasi', 'Havolani tasdiqlash'],
  ru: ['Скопируйте ссылку из письма, не открывая её, и вставьте сюда.', 'Ссылка восстановления из письма', 'Подтвердить ссылку'],
  en: ['Copy the recovery link from the email without opening it and paste it here.', 'Recovery link from the email', 'Verify recovery link'],
} as const;

type DeviceStorage = ReturnType<typeof trustedDeviceStorage>;
function Control({ client, authOrigin, device }: { client: SupabaseClient | null; authOrigin?: string; device?: DeviceStorage }) {
  const [lang, setLang] = useState<Language>(()=>{const l=localStorage.getItem('control.language');return l==='en'||l==='ru'?l:'uz'});
  const [dark, setDark] = useState(()=>localStorage.getItem('control.theme')==='dark');
  const [density,setDensity]=useState<ControlDensity>(()=>{try{return readControlDensity(localStorage)}catch{return 'comfortable'}});
  useEffect(()=>{try{saveControlDensity(localStorage,density)}catch{/* Device preference is optional. */}},[density]);
  useEffect(()=>{localStorage.setItem('control.language',lang);localStorage.setItem('control.theme',dark?'dark':'light')},[lang,dark]);
  const [session, setSession] = useState<Session | null>();
  const [state, setState] = useState<'closed' | 'pending' | 'mfa' | 'ready' | 'recovery'>('pending');
  const [factor, setFactor] = useState<ControlFactor | null>(null);
  const [status, setStatus] = useState<'signIn' | 'recoverySent' | 'code' | 'retry' | 'factorLimit' | ''>('');
  const [trusted,setTrusted] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const closing = useRef(false);
  const [locked,setLocked]=useState(false);
  const [ended,setEnded]=useState<'idle'|'password'>();
  const t = copy[lang];
  const a = accessCopy[lang];
  const f = feedback[lang];
  const deviceText = {
    uz:['Bu qurilmaga 7 kun ishonish','Qurilma ishonchli · Chiqish bilan bekor qilinadi'],
    ru:['Доверять устройству 7 дней','Устройство доверенное · выход отменяет доступ'],
    en:['Trust this device for 7 days','Trusted device · sign out to revoke access'],
  }[lang];
  const mfaText = {
    uz:['Avval qo‘shgan autentifikatoringizdagi kodni kiriting.', 'Yangi QR-kod olish', 'Autentifikatorda yangi QR-kodni skanerlang.', 'Sozlash limiti to‘ldi. Keyinroq qayta urinib ko‘ring yoki yordamga murojaat qiling.'],
    ru:['Введите код из приложения, если уже добавили CONTROL.', 'Получить новый QR-код', 'Отсканируйте новый QR-код в приложении-аутентификаторе.', 'Достигнут лимит факторов. Повторите позже или обратитесь в поддержку.'],
    en:['Enter the code from your authenticator if you already added CONTROL.', 'Get a new QR code', 'Scan the new QR code in your authenticator app.', 'The factor limit was reached. Try again later or contact support.'],
  }[lang];
  const message = status === 'signIn' ? a[5] : status === 'recoverySent' ? a[4] :
    status === 'factorLimit' ? mfaText[3] : status ? f[status] : '';
  const [showPassword, setShowPassword] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [resetSession, setResetSession] = useState(false);
  const [invalidLink, setInvalidLink] = useState(() => {
    const url = new URL(location.href);
    return [url.searchParams, new URLSearchParams(url.hash.slice(1))].some(params => params.has('error_code') || params.has('error'));
  });
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((event, value) => {
      if (event === 'PASSWORD_RECOVERY') setResetSession(true);
      if (event === 'SIGNED_OUT') {
        setResetSession(false); setFactor(null); setState('pending'); setStatus(''); setTrusted(false);
      } else if (closing.current) return;
      if (value && device?.active()) setTrusted(true);
      setSession(previous => previous !== undefined && previous?.access_token === value?.access_token ? previous : value);
    });
    return () => data.subscription.unsubscribe();
  }, [client,device]);
  const uid=session?.user.id;
  const endSession=useCallback(async(reason:'idle'|'password'|'manual')=>{
    if(!client || closing.current) return;
    closing.current=true;
    setLocked(true);setSession(null);setState('pending');setFactor(null);setResetSession(false);setStatus('');
    if(reason!=='manual')setEnded(reason);
    try {
      await client.auth.stopAutoRefresh();
      await client.auth.signOut({scope:reason==='idle'?'local':'global'});
    } catch { /* Clear the tab even when revocation cannot reach Auth. */ }
    finally {
      try {
        await device?.removeItem(controlStorageKey);
        sessionStorage.removeItem(controlStorageKey);
        resetControlActivity(localStorage);
        resetControlActivity(sessionStorage);
      } catch { /* The console is already closed. */ }
      closing.current=false;setLocked(false);setTrusted(false);
    }
  },[client,device]);
  useEffect(()=>{
    if(!uid) return;
    return watchControlIdle(trusted ? localStorage : sessionStorage,uid,()=>void endSession('idle'),trusted ? trustedControlIdleMs : undefined);
  },[uid,endSession,trusted]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => {
    if (!client || !session) return;
    let active = true;
    setState('pending');
    void (async () => {
      if (!resetSession) {
        const { data: allowed, error } = await client.rpc('control_eligible');
        if (!active) return;
        if (error || allowed !== true) { setState('closed'); return; }
      }
      const { data: assurance, error: assuranceError } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (!active) return;
      if (assuranceError || !assurance) { setState('closed'); return; }
      if (assurance.currentLevel === 'aal2') { setState(resetSession ? 'recovery' : 'ready'); return; }
      const { data: factors, error: factorError } = await client.auth.mfa.listFactors();
      if (!active) return;
      if (factorError || !factors) { setState('closed'); return; }
      const existing = selectControlFactor(factors.all);
      setFactor(previous => previous && previous.id === existing?.id && existing.status === 'unverified'
        ? previous : existing);
      // GoTrue requires AAL2 to change a password if a verified factor exists.
      if (resetSession && existing?.status !== 'verified') {
        setState(assurance.nextLevel === 'aal2' ? 'closed' : 'recovery');
        return;
      }
      setState('mfa');
    })().catch(() => { if (active) setState('closed'); });
    return () => { active = false; };
  }, [client, resetSession, session]);

  async function run(action: () => PromiseLike<{ error: unknown }>, failure: 'signIn' | 'code' | 'retry' = 'retry') {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setStatus('');
    try {
      const { error } = await action();
      if (error) setStatus(typeof error === 'object' && 'code' in error &&
        error.code === 'too_many_enrolled_mfa_factors' ? 'factorLimit' : failure);
    } catch { setStatus(failure); }
    finally { submitting.current = false; setBusy(false); }
  }
  function configureTotp(replacePending = false) {
    if (!client || resetSession || state !== 'mfa') return;
    void run(async () => {
      const result = await setupControlFactor(client.auth.mfa,replacePending);
      if (!closing.current && result.factor) setFactor(result.factor);
      return result;
    });
  }
  function signIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const login = String(data.get('login')).trim();
    const password = String(data.get('password'));
    void run(async () => {
      setEnded(undefined);
      const response = await client!.functions.invoke('control-login', { body: { login, password } });
      if (response.error || !response.data?.access_token || !response.data?.refresh_token) {
        setStatus(response.error?.context?.status === 401 ? 'signIn' : 'retry');
        return { error: null };
      }
      resetControlActivity(sessionStorage);
      const established = await client!.auth.setSession(response.data);
      if(!established.error) await client!.auth.startAutoRefresh();
      return established;
    });
  }
  const appearanceText={
    uz:{density:'Ko‘rinish zichligi',comfortable:'Qulay',compact:'Ixcham',entry:'Platformani boshqarish'},
    ru:{density:'Плотность интерфейса',comfortable:'Удобно',compact:'Компактно',entry:'Управление платформой'},
    en:{density:'Display density',comfortable:'Comfortable',compact:'Compact',entry:'Platform administration'},
  }[lang];
  const preferences=<>      <select aria-label="Language" value={lang} onChange={e => setLang(e.target.value as Language)}>
        {Object.entries(languageNames).map(([code,name]) => <option key={code} value={code}>{name}</option>)}
      </select><button className="icon-button" aria-label={t[8]} aria-pressed={dark} onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
</>;
  const densityPreference=<label className="control-density-field">{appearanceText.density}
    <select aria-label={appearanceText.density} value={density} onChange={e=>setDensity(e.target.value==='compact'?'compact':'comfortable')}>
      <option value="comfortable">{appearanceText.comfortable}</option>
      <option value="compact">{appearanceText.compact}</option>
    </select>
  </label>;
  return <main className={'workspace control-workspace ' + (dark ? 'dark' : 'light')} data-density={density}>
    {state!=='ready'&&<><header className="brand-strip control-brand-strip"><Brand /><div className="controls">
      {preferences}
      {session && <button className="icon-button" disabled={busy} aria-label={t[7]} onClick={() => void endSession('manual')}><LogOut size={17} /></button>}
    </div></header>
    <div className="page-heading control-entry-heading"><span className="control-entry-badge"><ShieldCheck aria-hidden="true" size={18}/>{appearanceText.entry}</span><h1>TOVARIX CONTROL</h1></div></>}
    {(!client || (session && state === 'closed')) && <p role="status">{t[6]}</p>}
    {ended&&<p role="status">{({
      uz:{idle:'Seans faollik bo‘lmagani uchun yakunlandi. Qayta kiring.',password:'Parol o‘zgardi. Qayta kiring.'},
      ru:{idle:'Сеанс завершён из-за бездействия. Войдите снова.',password:'Пароль изменён. Войдите снова.'},
      en:{idle:'Session ended due to inactivity. Sign in again.',password:'Password changed. Sign in again.'},
    })[lang][ended]}</p>}
    {client && session === null && !locked && <section className="auth-card">
      <h2>{t[0]}</h2>
      {recovering ? <><form onSubmit={event => {
        event.preventDefault();
        const email = String(new FormData(event.currentTarget).get('email')).trim();
        void run(async () => {
          const redirectTo = controlRecoveryRedirect(location.href);
          if (!redirectTo) return { error: true };
          setInvalidLink(false);
          const { error } = await client.auth.resetPasswordForEmail(email,{redirectTo});
          // Keep provider responses indistinguishable across addresses.
          if (error?.name === 'AuthRetryableFetchError') return { error };
          setStatus('recoverySent');
          return { error: null };
        });
      }}><input name="email" type="email" aria-label={f.email} placeholder={f.email} autoComplete="email" required />
        <button disabled={busy}>{a[3]}</button>
      </form>
      {authOrigin && <form onSubmit={event => {
        event.preventDefault();
        if (submitting.current) return;
        const form = event.currentTarget;
        const tokenHash = recoveryTokenFromLink(String(new FormData(form).get('recoveryLink')), authOrigin);
        form.reset();
        setStatus('');
        setInvalidLink(!tokenHash);
        if (!tokenHash) return;
        void run(async () => {
          const { error } = await client.auth.verifyOtp({ type: 'recovery', token_hash: tokenHash });
          if (error?.name === 'AuthRetryableFetchError') return { error };
          setInvalidLink(Boolean(error));
          return { error: null };
        });
      }}>
        <p>{recoveryCopy[lang][0]}</p>
        <input name="recoveryLink" type="password" inputMode="url" autoComplete="off" spellCheck={false}
          maxLength={4096} aria-label={recoveryCopy[lang][1]} placeholder={recoveryCopy[lang][1]} required />
        <button disabled={busy}>{recoveryCopy[lang][2]}</button>
      </form>}</> : <form id="control-sign-in" autoComplete="on" onSubmit={signIn}>
        <label htmlFor="control-username" className="control-auth-label">{a[0]}</label>
        <input id="control-username" name="login" defaultValue="ADMIN63" placeholder={a[0]} aria-label={a[0]}
          autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={24} required />
        <label htmlFor="control-password" className="control-auth-label">{t[1]}</label>
        <div className="controls control-password-row"><input id="control-password" name="password" type={showPassword ? 'text' : 'password'} placeholder={t[1]}
          aria-label={t[1]} autoComplete="current-password" maxLength={1024} required />
          <button className="icon-button" type="button" aria-label={a[showPassword ? 2 : 1]} onClick={() => setShowPassword(value => !value)}>
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <button disabled={busy} aria-busy={busy}>{t[2]}</button>
      </form>}
      <button type="button" disabled={busy} onClick={() => { setRecovering(value => !value); setStatus(''); }}>{recovering ? t[2] : a[3]}</button>
    </section>}
    {client && session && resetSession && state === 'recovery' && <AccountAccess client={client} lang={lang} recovery
      finishRecovery={() => void endSession('password')}/>}
    {client && session && state === 'mfa' && <section className="auth-card">
      <h2>{f.mfa}</h2>
      {!factor && !resetSession && <button disabled={busy} onClick={() => configureTotp()}>{t[3]}</button>}
      {factor?.status === 'unverified' && !resetSession && <>
        <p>{factor.qrCode ? mfaText[2] : mfaText[0]}</p>
        {factor.qrCode
          ? <img src={factor.qrCode} alt={t[3]} width={180} height={180} />
          : <button disabled={busy} onClick={() => configureTotp(true)}>{mfaText[1]}</button>}
      </>}
      {factor && <form onSubmit={e => {
        e.preventDefault();
        const code = String(new FormData(e.currentTarget).get('code')).trim();
        void run(async () => {
          const response = await client.auth.mfa.challengeAndVerify({ factorId:factor.id, code });
          if (!response.error) setFactor(null);
          else if (response.error.code === 'mfa_factor_not_found') {
            const latest = await client.auth.mfa.listFactors();
            if (!latest.error) setFactor(selectControlFactor(latest.data.all));
          }
          return response;
        }, 'code');
      }}><input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" aria-label={t[4]} required />
        <button disabled={busy}>{t[5]}</button>
      </form>}
    </section>}
    {busy && <p role="status">{f.working}</p>}
    {invalidLink && session === null && <p role="alert">{f.expired}</p>}
    {message && <p role={status === 'recoverySent' ? 'status' : 'alert'}>{message}</p>}
    {client && session && !resetSession && state === 'ready' && <>
      <ControlConsole preferences={<>{preferences}{densityPreference}</>} admin={session.user.email?.split('@')[0]||'CONTROL'} logout={()=>void endSession('manual')} device={<>
      {device && location.protocol === 'https:' && <div className="controls">
        {trusted ? <small>{deviceText[1]}</small> :
          <button type="button" disabled={busy} onClick={() => void run(async () => {
            await device.enable(session);
            resetControlActivity(localStorage);
            setTrusted(true);
            return {error:null};
          })}>{deviceText[0]}</button>}
      </div>}
</>} key={session.user.id} client={client} lang={lang} passwordChanged={()=>endSession('password')}/>
    </>}
  </main>;
}

const root = createRoot(document.getElementById('root')!);
void Promise.resolve().then(async ()=>{
  try { localStorage.removeItem('tovarix-control-auth'); } catch { /* Legacy storage is optional. */ }
  if (!validControlTarget(location.hostname, import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)) {
    throw new Error('Invalid CONTROL target');
  }
  const device = trustedDeviceStorage(sessionStorage,localStorage);
  const fragment = new URLSearchParams(location.hash.slice(1));
  if (fragment.get('type') === 'recovery' && device.active()) {
    await device.removeItem(controlStorageKey).catch(() => undefined);
  }
  return {connection:await connectSupabaseWithOrigin(controlStorageKey,device),device};
}).then(({connection,device}) => root.render(<><Control client={connection?.client ?? null} authOrigin={connection?.origin} device={device}/><PWAUpdate worker="/control-sw.js"/></>))
  .catch(() => root.render(<Control client={null} />));

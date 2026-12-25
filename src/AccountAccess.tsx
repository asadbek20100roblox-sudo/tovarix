import {staffAddress,staffCopy} from './staff-login';
import {staffAccounts} from './capabilities';
import {PublicPresentation} from './PublicPresentation';
import {ArrowRight,Eye,EyeOff,Mail,Phone,LockKeyhole,ShieldCheck} from 'lucide-react';
import {SignupHeader} from './SignupHeader';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { authError } from './auth-error';
import { Brand } from './AppNavigation';
import { labels } from './labels';
import type { Language } from './labels';
import { PreviewCaptcha } from './PreviewCaptcha';
import { previewCaptchaKey, previewSignup } from './preview-signup';

const copy = {
  uz: ['Ism', 'Familiya', 'Otasining ismi (ixtiyoriy)', 'Aloqa telefoni (tasdiqlanmagan)', 'Parolni takrorlang', 'Parolni tiklash', 'Tiklash havolasini so‘rash', 'Yangi parolni saqlash', 'Parollar mos emas', 'Agar hisob mavjud bo‘lsa, tiklash xati yuborish uchun so‘rov qabul qilindi.', 'Hisobga kirish', 'Sinov shartlari', 'Faqat test ma’lumotlari. Telefon aloqa uchun. Sinovda haqiqiy to‘lovlar amalga oshirilmaydi.', 'Sinov shartlarini qabul qilaman', 'Parol yangilandi'],
  ru: ['Имя', 'Фамилия', 'Отчество (необязательно)', 'Контактный телефон (не подтверждён)', 'Повторите пароль', 'Восстановить пароль', 'Запросить ссылку', 'Сохранить новый пароль', 'Пароли не совпадают', 'Если аккаунт существует, запрос на отправку письма принят.', 'Вернуться ко входу', 'Условия пилота', 'Используйте только тестовые данные. Телефон служит для связи. В пилоте реальные платежи не проводятся.', 'Принимаю условия пилота', 'Пароль обновлён'],
  en: ['First name', 'Last name', 'Middle name (optional)', 'Contact phone (unverified)', 'Repeat password', 'Reset password', 'Request reset link', 'Save new password', 'Passwords do not match', 'If the account exists, the email request has been accepted.', 'Back to sign in', 'Pilot terms', 'Use synthetic data only. The phone number is for contact. The pilot does not process real payments.', 'I accept the pilot terms', 'Password updated'],
} as const;

const verification = {
  uz: ['Tasdiqlash xatini qayta yuborish', 'So‘rov qabul qilindi. Elektron pochtangizni tekshiring.', 'Havola eskirgan yoki yaroqsiz. Yangi havola so‘rang.', 'Xatlarni tekshirib, bir daqiqadan keyin qayta urinib ko‘ring.', 'Xat yuborilmadi. Keyinroq qayta urinib ko‘ring.'],
  ru: ['Повторно отправить подтверждение', 'Запрос принят. Проверьте электронную почту.', 'Ссылка истекла или недействительна. Запросите новую.', 'Проверьте почту и повторите попытку через минуту.', 'Письмо не удалось отправить. Повторите попытку позже.'],
  en: ['Resend confirmation', 'Request accepted. Check your email.', 'The link expired or is invalid. Request a new link.', 'Check your email and try again in one minute.', 'Unable to send the email. Try again later.'],
} as const;

function callbackFailure() {
  const url = new URL(window.location.href);
  return [url.searchParams, new URLSearchParams(url.hash.slice(1))].some(params => params.has('error_code') || params.has('error'));
}

export function AccountAccess({ client, lang, recovery, finishRecovery, showPublicPresentation }: {
  client: SupabaseClient; lang: Language; recovery: boolean; finishRecovery: () => void; showPublicPresentation?:boolean;
}) {
  const [registrationOpen, setRegistrationOpen] = useState<boolean|null>(null);
  const [retry,check]=useState(0);
  const legal = {
    uz:['Foydalanish shartlari loyihasi','Maxfiylik siyosati loyihasi','Mos yangi do‘konlar uchun 30 kun PREMIUM bepul. Sinov uchun avtomatik pul yechilmaydi.'],
    ru:['Проект условий использования','Проект политики конфиденциальности','Подходящие новые магазины получают 30 дней PREMIUM бесплатно. Автоматического списания за пробный период нет.'],
    en:['Draft terms of service','Draft privacy policy','Eligible new shops get 30 days of PREMIUM free. There is no automatic charge for the trial.'],
  }[lang];
  const signupCopy={
    uz:['Bepul ro‘yxatdan o‘tish','Hozircha faqat taklif orqali. Taklif xatidagi havolani oching.','Qayta tekshirish'],
    ru:['Зарегистрироваться бесплатно','Пока регистрация доступна по приглашению. Откройте ссылку в письме с приглашением.','Проверить снова'],
    en:['Register for free','Registration is currently by invitation. Open the link in your invitation email.','Check again']
  }[lang];
  useEffect(() => {
    if (recovery) return;
    let active = true;
    void client.rpc(previewSignup?'preview_self_signup_open':'registration_open').then(result => {
      if(active){setRegistrationOpen(result.data===true);if(result.error)setStatus(authError(result.error,lang))}
    });
    return () => { active = false; };
  },[client,recovery,retry,lang]);
  const [mode, setMode] = useState<'sign-in' | 'register' | 'reset' | 'resend'>(()=>new URLSearchParams(location.search).get('signup')==='1'&&!recovery?'register':'sign-in');
  const [employee,setEmployee]=useState(false);
  const staffMode=employee&&mode==='sign-in'&&!recovery;
  const sc=staffCopy[lang];
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [invalidLink, setInvalidLink] = useState(callbackFailure);
  const [lastEmail, setLastEmail] = useState('');
  const [retryAfter, setRetryAfter] = useState(0);
  const [captcha, setCaptcha] = useState('');
  const [challenge,setChallenge] = useState(0);
  const t = copy[lang];
  const l = labels[lang];
  const registering = !recovery && registrationOpen && mode === 'register';
  const resetting = !recovery && mode === 'reset';
  const resending = !recovery && mode === 'resend';
  const requiresCaptcha = Boolean(previewCaptchaKey && !recovery && !resending);
  const previewCopy = ({
    uz: ['Magazin nomi','Xavfsizlik tekshiruvini qayta boshlash','Ro‘yxatdan o‘tish hozircha mavjud emas','Akkaunt ochilmadi. Kirish yoki parolni tiklashni sinab ko‘ring.'],
    ru: ['Название магазина','Повторить проверку безопасности','Регистрация сейчас недоступна','Не удалось открыть аккаунт. Попробуйте войти или восстановить пароль.'],
    en: ['Shop name','Retry security check','Registration is currently unavailable','Could not open the account. Try signing in or resetting the password.'],
  } as const)[lang];
  const messages = verification[lang];
  const callback = import.meta.env.VITE_TOVARIX_AUTH_REDIRECT_URL || window.location.origin + '/';

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current || (requiresCaptcha && !captcha)) return;
    const data = new FormData(e.currentTarget);
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    if ((registering || recovery) && password !== data.get('confirmation')) {
      setStatus(t[8]);
      return;
    }
    if ((resetting || resending) && Date.now() < retryAfter) {
      setStatus(messages[3]);
      return;
    }
    setInvalidLink(false);
    if(!staffMode)setLastEmail(email);
    sending.current = true;
    setBusy(true);
    setStatus('');
    try {
      if (recovery) {
        const { error } = await client.auth.updateUser({ password });
        if (error) setStatus(authError(error,lang));
        else { setStatus(t[14]); finishRecovery(); }
      } else if (resending) {
        const { error } = await client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: callback } });
        setRetryAfter(Date.now() + 60_000);
        setStatus(error ? (error.status === 429 ? messages[3] : messages[4]) : messages[1]);
      } else if (resetting) {
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: callback, captchaToken: captcha||undefined });
        setRetryAfter(Date.now() + 60_000);
        setStatus(previewSignup ? t[9] : error ? (error.status === 429 ? messages[3] : messages[4]) : t[9]);
      } else if (registering) {
        const { error, data: result } = await client.auth.signUp({ email, password, options: {
          emailRedirectTo: callback,
          captchaToken: captcha||undefined,
          data: {
            given_name: String(data.get('given_name')).trim(), family_name: String(data.get('family_name')).trim(),
            middle_name: String(data.get('middle_name')).trim(), contact_phone: String(data.get('contact_phone')).trim(),
            language: lang, terms_revision: 'pilot-v0.4',
            ...(previewSignup ? {preview_shop:String(data.get('shop')).trim()} : {}),
          },
        } });
        if (error) setStatus(previewSignup && ['email_exists','user_already_exists'].includes(error.code??'') ? previewCopy[3] : authError(error,lang));
        else if (!result.session) setStatus(previewSignup?previewCopy[2]:l[37]);
      } else {
        const address=staffMode ? staffAddress(email) : email;
        if(!address){setStatus(sc.invalid);return;}
        const { error } = await client.auth.signInWithPassword({ email:address, password, options:{captchaToken:captcha||undefined} });
        if (error) setStatus(staffMode && error.code==='invalid_credentials'?sc.invalid:authError(error,lang));
      }
    } catch { setStatus(staffMode?authError({},lang):messages[4]); } finally {
      if(requiresCaptcha){setCaptcha('');setChallenge(value=>value+1);}
      sending.current=false; setBusy(false);
    }
  }

  const [shown,reveal]=useState('');
  const hints={uz:['Kamida 8 ta belgi','Parolni ko‘rsatish','Parolni yashirish'],ru:['Минимум 8 символов','Показать пароль','Скрыть пароль'],en:['At least 8 characters','Show password','Hide password']}[lang];
  const title = recovery ? t[7] : mode==='register' ? l[25] : resetting ? t[5] : resending ? messages[0] : l[24];
  function field(label: string, input: React.ReactElement) {
    const visible=shown===label;
    if(registering)return <div className="access-field">
      <span>{label}</span><div className="signup-input"><LockKeyhole size={17}/>{input}
      <button type="button" aria-label={hints[visible?2:1]+' · '+label} aria-pressed={visible} onClick={()=>reveal(visible?'':label)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></div>;
    return recovery ? input : <label className="access-field">{label}{input}</label>;
  }
  return <section data-update-blocked={busy} className={registering?"auth-card signup page-enter":"auth-card page-enter"}>
    {registering?<SignupHeader {...{title,lang}}/>:<div className="auth-title"><Brand /><h1>{title}</h1></div>}
    {!recovery&&mode==='sign-in'&&<>
      {staffAccounts&&<button type="button" aria-pressed={staffMode} disabled={busy} onClick={()=>{setEmployee(!employee);setStatus('');setCaptcha('');setChallenge(n=>n+1);}}>{employee?sc.owner:sc.choose}</button>}
      <button className="signup-entry" disabled={busy} onClick={()=>{setStatus('');setCaptcha('');reveal('');setMode('register')}}>{signupCopy[0]}<ArrowRight size={17}/></button>
    </>}
    {!recovery&&mode==='register'&&!registrationOpen?<div className="signup-closed" role="status">
      {registrationOpen===null?<progress/>:<><p>{signupCopy[1]}</p><button onClick={()=>{setRegistrationOpen(null);setStatus('');check(n=>n+1)}}>{signupCopy[2]}</button></>}
    </div>:<form key={recovery?'recovery':staffMode?'employee':mode} onSubmit={e => void submit(e)}>
      {registering && <>
        <div className="signup-names">{['given_name','family_name','middle_name'].map((name,i) => <label className="access-field" key={name}>{t[i]}<input autoComplete={['given-name','family-name','additional-name'][i]} name={name} aria-label={t[i]} maxLength={80} required={i<2} /></label>)}</div>
        {previewSignup&&<label className="access-field">{previewCopy[0]}<input name="shop" aria-label={previewCopy[0]} placeholder={previewCopy[0]} minLength={2} maxLength={100} required/></label>}
        <label className="access-field">{t[3]}<span className="signup-input"><Phone size={17}/><input autoComplete="tel" type="tel" name="contact_phone" aria-label={t[3]} placeholder="+998901234567" pattern={previewSignup?'\\+998[1-9][0-9]{8}':'\\+[1-9][0-9]{7,14}'} required maxLength={16} /></span></label>
      </>}
      {staffMode&&<label className="access-field">{sc.login}<input name="email" autoComplete="username" spellCheck={false} autoCorrect="off" autoCapitalize="none" minLength={3} maxLength={32} required /></label>}
      {!recovery && !staffMode && <label className="access-field">Email<span className={registering?"signup-input":undefined}>{registering&&<Mail size={17}/>}<input name="email" defaultValue={lastEmail} type="email" placeholder={registering?"name@example.com":"Email"} aria-label="Email" autoComplete="email" required /></span></label>}
      {!resetting && !resending && field(l[26], <input name="password" type={registering&&shown===l[26]?'text':'password'} placeholder={registering?hints[0]:l[26]} aria-label={l[26]} autoComplete={registering || recovery ? 'new-password' : 'current-password'} minLength={8} required />)}
      {(registering || recovery) && field(t[4], <input name="confirmation" type={registering&&shown===t[4]?'text':'password'} placeholder={registering?'••••••••':t[4]} aria-label={t[4]} autoComplete="new-password" minLength={8} required />)}
      {registering && <>
        <div className="signup-legal">
          <a href={'/legal/terms?lang='+lang} target="_blank" rel="noreferrer">{legal[0]}</a>
          <a href={'/legal/privacy?lang='+lang} target="_blank" rel="noreferrer">{legal[1]}</a>
          {!previewSignup&&<p>{legal[2]}</p>}
        </div>
        <details><summary><ShieldCheck size={16}/>{t[11]}</summary><p>{t[12]}</p></details>
        <label className="permission"><input type="checkbox" required name="terms" />{t[13]}</label>
      </>}
      {requiresCaptcha&&<PreviewCaptcha key={mode+challenge} siteKey={previewCaptchaKey} onToken={setCaptcha} errorText={previewCopy[1]}/>}
      <button className="primary-button" disabled={busy||(requiresCaptcha&&!captcha)}>{resetting ? t[6] : title}{registering&&<ArrowRight size={18}/>}</button>
    </form>}
    {invalidLink && <p role="alert">{messages[2]}</p>}
    {status && <p role="status">{status}</p>}
    {!recovery && !staffMode && <div className="controls">
      {!previewSignup&&mode !== 'resend' && <button type="button" disabled={busy} onClick={() => { setStatus(''); setMode('resend'); }}>{messages[0]}</button>}
      {mode === 'sign-in' ? <>

        <button type="button" disabled={busy} onClick={() => { setStatus(''); setCaptcha(''); setMode('reset'); }}>{t[5]}</button>
      </> : <button type="button" disabled={busy} onClick={() => { setStatus(''); setCaptcha(''); setMode('sign-in'); }}>{t[10]}</button>}
    </div>}
    {!previewSignup&&showPublicPresentation&&!recovery&&!invalidLink&&mode==='sign-in'&&
      <PublicPresentation signup={()=>{if(!sending.current)setMode('register')}}/>}
  </section>;
}

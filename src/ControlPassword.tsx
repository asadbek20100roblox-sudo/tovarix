import { useRef,useState } from 'react';
import type { FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { authError } from './auth-error';
import type { Language } from './labels';

const copy={
  uz:['Parolni o‘zgartirish','Yangi parol','Parolni takrorlang','Parollar mos emas.','Tasdiqlangan administrator seansi talab qilinadi.','Saqlash'],
  ru:['Смена пароля','Новый пароль','Повторите пароль','Пароли не совпадают.','Требуется действующий сеанс администратора с MFA.','Сохранить'],
  en:['Change password','New password','Repeat password','Passwords do not match.','An active administrator session with MFA is required.','Save password'],
} as const;

export function ControlPassword({client,lang,changed}:{client:SupabaseClient;lang:Language;changed:()=>Promise<void>}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const sending=useRef(false);
  const t=copy[lang];
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(sending.current)return;
    const form=event.currentTarget;
    const data=new FormData(form);
    const password=String(data.get('password')??'');
    if (password!==data.get('confirmation')){setError(t[3]);return;}
    sending.current=true;
    setBusy(true);setError('');
    try {
      const [allowed,assurance]=await Promise.all([client.rpc('control_eligible'),client.auth.mfa.getAuthenticatorAssuranceLevel()]);
      if(allowed.error||allowed.data!==true||assurance.error||assurance.data?.currentLevel!=='aal2'){setError(t[4]);return;}
      const response=await client.auth.updateUser({password});
      if(response.error){setError(authError(response.error,lang));return;}
      form.reset();
      await changed();
    } catch {setError(t[4]);}
    finally {sending.current=false;setBusy(false);}
  }
  return <section><h3>{t[0]}</h3>
    <form onSubmit={submit} aria-busy={busy}>
      <label>{t[1]}<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required/></label>
      <label>{t[2]}<input name="confirmation" type="password" autoComplete="new-password" minLength={8} maxLength={72} required/></label>
      <button type="submit" disabled={busy}>{t[5]}</button>
    </form>
    {error&&<p role="alert">{error}</p>}
  </section>;
}

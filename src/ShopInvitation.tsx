import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { Brand } from './AppNavigation';
import { authError } from './auth-error';
import { languageNames } from './labels';
import type { Language } from './labels';

const copy = {
  uz: { title:'Magazinni faollashtirish', password:'Yangi parol', repeat:'Parolni takrorlang', agreement:'Magazinni ochish va ko‘rsatilgan biznes kontaktlarini saqlashga roziman.', finish:'Parolni saqlash va magazinni ochish', done:'Magazin faol. TOVARIX’ga kiring va birinchi mahsulotni qo‘shing.', signIn:'TOVARIX’ga kirish', mismatch:'Parollar mos emas.', unavailable:'Taklif yaroqsiz, muddati tugagan yoki boshqa hisobga yuborilgan. Administrator bilan bog‘laning.', wait:'Iltimos, kuting…' },
  ru: { title:'Активация магазина', password:'Новый пароль', repeat:'Повторите пароль', agreement:'Я согласен открыть магазин и сохранить указанные бизнес-контакты.', finish:'Сохранить пароль и открыть магазин', done:'Магазин активирован. Войдите в TOVARIX и добавьте первый товар.', signIn:'Войти в TOVARIX', mismatch:'Пароли не совпадают.', unavailable:'Приглашение недействительно, истекло или адресовано другому аккаунту. Обратитесь к администратору.', wait:'Подождите…' },
  en: { title:'Activate shop', password:'New password', repeat:'Repeat password', agreement:'I agree to open the shop and store the provided business contact details.', finish:'Save password and open shop', done:'Shop activated. Sign in to TOVARIX and add your first product.', signIn:'Sign in to TOVARIX', mismatch:'Passwords do not match.', unavailable:'The invitation is invalid, expired or belongs to another account. Contact the administrator.', wait:'Please wait…' },
} as const;

export function ShopInvitation({client,id}:{client:SupabaseClient;id:string}) {
  const [lang,setLang]=useState<Language>('uz');
  const [session,setSession]=useState<Session | null>();
  const [verified,setVerified]=useState<{ userId:string; shop:{ name:string; email:string; active:boolean } | null }>();
  const [complete,setComplete]=useState(false);
  const [busy,setBusy]=useState(false);
  const [issue,setIssue]=useState<'mismatch'|'unavailable'|{code?:string;status?:number}>();
  const submitting=useRef(false);
  const t=copy[lang];
  useEffect(()=>{
    const {data}=client.auth.onAuthStateChange((_event,next)=>setSession(next));
    return ()=>data.subscription.unsubscribe();
  },[client]);
  const userId=session?.user.id;
  const shop=verified?.userId===userId?verified?.shop:undefined;
  useEffect(()=>{
    if(!userId) return;
    let current=true;
    void client.rpc('shop_invitation_preview',{p_id:id}).then(result=>{
      if(current)setVerified({userId,shop:result.error?null:result.data});
    });
    return ()=>{current=false;};
  },[client,id,userId]);
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(submitting.current || !session || !shop || shop.active) return;
    const values=new FormData(event.currentTarget);
    const password=String(values.get('password')??'');
    if(password!==values.get('confirmation')) {setIssue('mismatch');return;}
    submitting.current=true;setBusy(true);setIssue(undefined);
    try {
      const updated=await client.auth.updateUser({password});
      if(updated.error && updated.error.code!=='same_password') {setIssue(updated.error);return;}
      const accepted=await client.rpc('accept_shop_invitation',{p_id:id,p_accept_terms:values.get('terms')==='on'});
      if(accepted.error || !accepted.data){setIssue('unavailable');return;}
      setComplete(true);
      await client.auth.signOut({scope:'local'});
    } catch {setIssue('unavailable');}
    finally {submitting.current=false;setBusy(false);}
  }
  return <main className="workspace light"><section className="auth-card">
    <div className="auth-title"><Brand/><h1>{t.title}</h1></div>
    <select aria-label="Language" value={lang} onChange={event=>setLang(event.target.value as Language)}>
      {Object.entries(languageNames).map(([code,name])=><option key={code} value={code}>{name}</option>)}
    </select>
    {complete||shop?.active?<><p role="status">{t.done}</p><a href="/">{t.signIn}</a></>:
      session&&shop?<form onSubmit={event=>void save(event)}>
        <h2>{shop.name}</h2><p>{shop.email}</p>
        <label>{t.password}<input name="password" type="password" minLength={8} autoComplete="new-password" required/></label>
        <label>{t.repeat}<input name="confirmation" type="password" minLength={8} autoComplete="new-password" required/></label>
        <label className="permission"><input type="checkbox" name="terms" required/>{t.agreement}</label>
        <button className="primary-button" disabled={busy} aria-busy={busy}>{busy?t.wait:t.finish}</button>
      </form>:session===undefined||(session&&shop===undefined)?<p role="status">{t.wait}</p>:<p role="alert">{t.unavailable}</p>}
    {issue&&<p role="alert">{typeof issue==='string'?t[issue]:authError(issue,lang)}</p>}
  </section></main>;
}

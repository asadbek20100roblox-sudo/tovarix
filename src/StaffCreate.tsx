import {useRef,useState} from 'react';
import type {FormEvent} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
import {staffAddress,staffCopy} from './staff-login';
export function StaffFields({lang,role='cashier',grants=['sell']}:{lang:Language;role?:string;grants?:string[]}){
 const c=staffCopy[lang];
 return <><label>{c.role}<select name="role" defaultValue={role}>{Object.entries(c.roles).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
  <fieldset><legend>{c.rights}</legend>{Object.entries(c.permissions).map(([key,label])=><label key={key} className="permission"><input type="checkbox" name="permissions" defaultChecked={grants.includes(key)} value={key}/>{label}</label>)}</fieldset></>;
}
export function StaffCreate({client,business,lang,done}:{client:SupabaseClient;business:string;lang:Language;done:()=>void}){
 const c=staffCopy[lang], lock=useRef(false);
 const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
 async function create(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current)return;
  const form=e.currentTarget,d=new FormData(form),login=String(d.get('login')||'').trim().toLowerCase(),password=String(d.get('password')||'');
  if(!staffAddress(login)||new TextEncoder().encode(password).length>72){setStatus(c.errors.fields);return}
  lock.current=true;setBusy(true);setStatus('');
  try{
   const {data,error}=await client.functions.invoke('staff-account',{body:{business,name:d.get('name'),login,password,role:d.get('role'),permissions:d.getAll('permissions')}});
   if(error||data?.code!=='created'){let code='unknown';
     if(error?.context instanceof Response){try{code=(await error.context.json()).code}catch{/* Unconfirmed response. */}}
     setStatus(c.errors[code as keyof typeof c.errors]||c.errors.unknown);return;}
   form.reset();setStatus(c.ready);done();
  }catch{setStatus(c.errors.unknown)}finally{lock.current=false;setBusy(false)}
 }
 return <details><summary>{c.add}</summary><form onSubmit={e=>void create(e)} aria-busy={busy}>
 <p>{c.hint}</p><label>{c.name}<input name="name" autoComplete="off" required maxLength={100}/></label>
 <label>{c.login}<input name="login" spellCheck={false} autoCapitalize="none" autoCorrect="off" autoComplete="off" placeholder="aziza.kassir" required minLength={3} maxLength={32}/></label>
 <label>{c.password}<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required/></label>
 <StaffFields lang={lang}/><button disabled={busy}>{c.add}</button></form>{status&&<p role="status">{status}</p>}</details>;
}

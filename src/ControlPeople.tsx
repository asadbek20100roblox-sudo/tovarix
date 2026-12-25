import {useEffect,useRef,useState} from 'react';
import {Copy,EllipsisVertical,Search,X} from 'lucide-react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Language} from './labels';
import {loginBucket,visibleAccountIds} from './control-directory-view';
import type {LoginBucket} from './control-directory-view';
import './control-directory.css';

type Shop={name:string;business_id:string;plan:string;email:string};
type Person={id:string;email:string;given_name?:string;family_name?:string;banned:boolean;last_sign_in_at?:string|null;businesses?:number;shops?:Shop[];archived?:boolean;test?:boolean};
const advanced=import.meta.env.VITE_CONTROL_DIRECTORY_76==='1';
const activityText={
 uz:{scope:'Faqat joriy sahifa',all:'Barchasi',recent:'Oxirgi 7 kun',older:'7 kundan oldin',never:'Hali kirmagan',unknown:'Noma’lum',select:'Ko‘rinadiganlarni tanlash',clear:'Tanlovni tozalash',shown:'Ko‘rsatilmoqda',loading:'Yuklanmoqda'},
 ru:{scope:'Только текущая страница',all:'Все',recent:'За 7 дней',older:'Более 7 дней назад',never:'Никогда не входили',unknown:'Неизвестно',select:'Выбрать видимых',clear:'Снять выделение',shown:'Показано',loading:'Загрузка'},
 en:{scope:'Current page only',all:'All accounts',recent:'Last 7 days',older:'Over 7 days ago',never:'Never signed in',unknown:'Unknown',select:'Select visible page',clear:'Clear selection',shown:'Showing',loading:'Loading'},
};
const name=(r:Person)=>[r.given_name,r.family_name].filter(Boolean).join(' ')||r.email||'—';
const labels={
 uz:['Barchasi','Faol','Bloklangan','Ism','Profil','ID nusxalash','Tanlangan','Amal bajarildi','Hisob himoyalangan yoki ruxsat yo‘q','Ulanishni tekshiring','Magazinlar','Oxirgi kirish','Seanslar tugaydi. Qayta kirish kerak bo‘ladi.','Hisobga kirish yopiladi va seanslar tugaydi.','Kirish tiklanadi.','Yopish','Arxiv','Test','Arxivdan tiklash','Test hisobini o‘chirish','Bu amalni qaytarib bo‘lmaydi.','Obunalar','Sahifa','Yangilash'],
 ru:['Все','Активные','Заблокированные','Имя','Профиль','Копировать ID','Выбрано','Готово','Защищённый аккаунт или нет прав','Проверьте соединение','Магазины','Последний вход','Сеансы завершатся. Понадобится новый вход.','Вход будет запрещён, сеансы завершены.','Доступ будет восстановлен.','Закрыть','Архив','Тестовые','Восстановить из архива','Удалить тестовую запись','Действие необратимо.','Подписки','Страница','Обновить'],
 en:['All','Active','Suspended','Name','Profile','Copy ID','Selected','Done','Protected account or access denied','Check connection','Shops','Last login','Sessions will end. Sign in again to continue.','Sign-in will be blocked and sessions ended.','Sign-in will be restored.','Close','Archived','Test','Unarchive','Delete test account','This cannot be undone.','Subscriptions','Page','Refresh']
};
export function ControlPeople({client,lang,t,manage}:{client:SupabaseClient;lang:Language;t:readonly string[];manage:(id:string)=>void}){
 const l=labels[lang],a=activityText[lang],sheet=useRef<HTMLDialogElement>(null),lock=useRef(false);
 const [query,search]=useState(''),[page,move]=useState(0),[filter,apply]=useState(0),[sort,order]=useState(false);
 const [recency,setRecency]=useState<LoginBucket|'all'>('all');
 const [rows,set]=useState<Person[]>(),[ids,mark]=useState<string[]>([]),[revision,reload]=useState(0);
 const [person,show]=useState<Person>(),[action,choose]=useState(''),[busy,wait]=useState(false),[message,tell]=useState(''),[error,fail]=useState('');
 const [bulk,batch]=useState<Person[]>([]);
 const targets=bulk.length?bulk:person?[person]:[];
 const [linked,link]=useState<Shop[]>();
 useEffect(()=>{if(!message)return;const timer=setTimeout(()=>tell(''),3500);return()=>clearTimeout(timer)},[message]);
 useEffect(()=>{
  let active=true;
  const timer=setTimeout(async()=>{
   try{
    const term=query.trim();
    if(advanced){
     const r=await client.rpc('control_directory',{p_query:term,p_offset:page*25,p_filter:filter,p_sort:sort});
     if(r.error||!Array.isArray(r.data))throw Error();
     if(active){if(page&&r.data.length===0)move(page-1);else set(r.data)}return;
    }
    // Legacy RPC searches names and email. Resolve a phone through the shop directory.
    let text=term;
    const uuid=/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(term);
    if(!uuid&&/^\+?[0-9 ()-]{7,}$/.test(term)){
     const r=await client.rpc('control_shop_list',{p_search:term,p_status:'active',p_offset:0});
     if(r.error||!Array.isArray(r.data))throw Error();
     const emails=[...new Set<string>(r.data.map((s:Shop)=>s.email).filter(Boolean))];
     if(emails.length!==1){if(active){set([]);if(emails.length>1)fail(l[10]+' · '+emails.length)}return}
     text=emails[0];
    }
    const list:Person[]=[];
    for(let offset=uuid?0:page*25;active;offset+=25){
     const r=await client.rpc('control_platform',{p_area:'users',p_search:uuid?'':text,p_offset:offset});
     if(r.error||!Array.isArray(r.data))throw Error();
     if(!uuid){list.push(...r.data);break}
     const match=r.data.find((p:Person)=>p.id===term.toLowerCase());
     if(match){list.push(match);break}
     if(r.data.length<26||offset>=475)break;
    }
    if(active)set(list);
   }catch{if(active){fail(t[5]);set([])}}
  },query?270:0);
  return()=>{active=false;clearTimeout(timer)};
 },[client,query,page,revision,filter,sort,l,t]);
 useEffect(()=>{
  if(!person||advanced||!person.email)return;
  let active=true;
  void client.rpc('control_shop_list',{p_search:person.email,p_status:'active',p_offset:0}).then(r=>{
   if(active){if(r.error||!Array.isArray(r.data))fail(t[5]);else link(r.data.filter((s:Shop)=>s.email?.toLowerCase()===person.email.toLowerCase()&&s.business_id))}
  }).then(undefined,()=>{if(active)fail(t[5])});
  return()=>{active=false};
 },[client,person,t]);
 function reset(n=0){move(n);mark([]);set(undefined);fail('');reload(x=>x+1)}
 const loaded=(rows??[]).slice(0,25).filter(p=>advanced||!filter||(filter===2?!!p.banned:!p.banned));
 if(sort&&!advanced)loaded.sort((a,b)=>name(a).localeCompare(name(b),lang));
 const now=Date.now();
 const counts={all:loaded.length,recent:0,older:0,never:0,unknown:0};
 for(const p of loaded)counts[loginBucket(p.last_sign_in_at,now)]++;
 const list=recency==='all'?loaded:loaded.filter(p=>loginBucket(p.last_sign_in_at,now)===recency);
 const visibleIds=visibleAccountIds(list);
 const allPicked=visibleIds.length>0&&visibleIds.every(id=>ids.includes(id));
 const commands:Record<string,string>={suspend:t[7],restore:t[8],'revoke-sessions':t[9],archive:t[16],unarchive:l[18],purge:l[19]};
 async function copy(value:string){try{await navigator.clipboard.writeText(value);tell(l[7])}catch{fail(t[5])}}
 async function submit(reason:string){
  if(lock.current)return;
  if(!person||reason.trim().length<4){fail(t[6]+' · 4+');return}
  lock.current=true;wait(true);fail('');
  try{
   const selected=targets.map(p=>p.id);
   const response=advanced?await client.rpc('control_accounts',{p_ids:selected,p_action:action,p_reason:reason,p_confirm:true}):
    await client.rpc('control_platform',{p_area:'users',p_search:person.email||'',p_offset:0,p_command:action,p_payload:{id:person.id,reason}});
   if(response.error){fail(response.error.code==='42501'||response.error.message?.includes('account unavailable')?l[8]:t[5]);return}
   const data=response.data;
   const unverified={uz:'Natija tasdiqlanmadi. Ro‘yxatni yangilang.',ru:'Результат не подтверждён. Обновите список.',en:'Result not confirmed. Refresh the list.'}[lang];
   let result=commands[action]+' · '+l[7];
   if(advanced){
    if(data?.action!==action||data.changed!==selected.length||!Array.isArray(data.ids)||
       data.ids.length!==selected.length||!selected.every(id=>data.ids.includes(id))){fail(unverified);return}
    result+=' · '+(action==='revoke-sessions'?data.revoked:data.changed);
   }else{
    if(!Array.isArray(data)){fail(unverified);return}
    if(action==='revoke-sessions'){
     result={uz:'Server javob berdi. Seanslar soni mavjud emas.',ru:'Сервер ответил. Число отозванных сеансов недоступно.',en:'Server responded. Revocation count unavailable.'}[lang];
    }else{
     const row=data.find((p:Person)=>p.id===person.id);
     if(!row||!Object.hasOwn(row,'banned')||(action==='suspend'?row.banned!==true:row.banned!==null&&row.banned!==false)){
      fail(unverified);return
     }
    }
   }
   sheet.current?.close();reset(page);tell(result);
  }catch{fail(l[9])}finally{lock.current=false;wait(false)}
 }
 const picked=list.filter(p=>ids.includes(p.id));
 function openBatch(key:string){
  if(!picked.length||picked.length!==ids.length)return;
  batch(picked);show(picked[0]);choose(key);fail('');tell('');sheet.current?.showModal();
 }
 return <>
 <div className="cp-tools" data-update-blocked={busy}>
 <label><Search size={17}/><input type="search" aria-label={t[0]} placeholder={t[0]+' · Email, ID, +998'} maxLength={120} value={query} onChange={e=>{search(e.target.value);reset()}}/></label>
 <select aria-label={l[0]} value={filter} onChange={e=>{apply(+e.target.value);reset()}}>{[0,1,2,...(advanced?[16,17]:[])].map(i=><option value={i} key={i}>{l[i]}</option>)}</select>
 <button aria-pressed={sort} onClick={()=>{order(!sort);reset()}}>{l[3]} A–Z</button>
 <button onClick={()=>reset(page)}>{l[23]}</button></div>
 {!advanced&&<small>{l[22]} {page+1} · {a.scope}</small>}
 {rows&&<section className="directory-view" aria-label={a.scope}>
 <div className="directory-view-heading"><strong>{l[11]}</strong><span>{a.scope}</span></div>
 <div className="directory-chips">{(['all','recent','older','never','unknown'] as const).map(key=><button key={key} type="button" aria-pressed={recency===key} onClick={()=>{setRecency(key);mark([])}}>{a[key]} · {counts[key]}</button>)}</div>
 <div className="directory-view-heading"><small role="status">{a.shown} · {list.length}/{loaded.length}</small><button type="button" disabled={!visibleIds.length} onClick={()=>mark(allPicked?[]:visibleIds)}>{allPicked?a.clear:a.select}</button></div>
 </section>}
 {ids.length>0&&<div className="controls"><b>{l[6]} · {ids.length}</b><button onClick={()=>void copy(ids.join('\n'))}>{l[5]}</button> {advanced&&picked.length>0&&<>
 {picked.every(p=>!p.archived)&&<button onClick={()=>openBatch('archive')}>{t[16]}</button>}
 {picked.every(p=>p.archived)&&<button onClick={()=>openBatch('unarchive')}>{l[18]}</button>}
 {picked.every(p=>p.archived&&p.test&&!p.businesses)&&<button onClick={()=>openBatch('purge')}>{l[19]}</button>}</>}
 <button aria-label={l[15]} onClick={()=>mark([])}>×</button></div>}
 {message&&!person&&<div className="cp-toast" role="status">{message}</div>}
 {error&&!person&&<p role="alert">{error}</p>}
 {!rows?<div role="status" aria-label={a.loading} className="loading-skeleton"/>:!list.length&&!error?<p>{t[3]}</p>:null}
 {list.map(p=><article className="cp-person" key={p.id}>
 <label className="directory-check"><input type="checkbox" aria-label={l[6]+' '+name(p)} checked={ids.includes(p.id)} onChange={e=>{const checked=e.target.checked;mark(previous=>checked?[...new Set([...previous,p.id])]:previous.filter(id=>id!==p.id))}}/></label>
 <span className="cp-avatar">{name(p).slice(0,2).toUpperCase()}</span>
 <div><strong>{name(p)}</strong>{p.email&&name(p)!==p.email&&<small>{p.email}</small>}
 <small>{l[10]} · {p.shops?.map(s=>s.name+' / '+s.plan).join(', ')||p.businesses||0}{' · '+l[11]+' '+(p.last_sign_in_at&&loginBucket(p.last_sign_in_at,now)!=='unknown'?new Date(p.last_sign_in_at).toLocaleDateString(lang,{timeZone:'Asia/Tashkent'}):a[loginBucket(p.last_sign_in_at,now)])}</small>
 <span className={p.banned?'cp-bad':'cp-good'}>{l[p.archived?16:p.banned?2:1]}</span></div>
 <button aria-label={l[4]+' · '+name(p)} onClick={()=>{tell('');batch([]);fail('');link(p.shops);show(p);choose('');sheet.current?.showModal()}}><EllipsisVertical size={20}/></button></article>)}
 <dialog ref={sheet} className="cp-sheet" aria-label={l[4]} onCancel={e=>{if(lock.current)e.preventDefault()}} onClose={()=>{batch([]);show(undefined);fail('')}}>
 {person&&<><button className="cp-close" disabled={busy} aria-label={l[15]} onClick={()=>sheet.current?.close()}><X size={18}/></button><h3>{bulk.length?l[6]+' · '+bulk.length:name(person)}</h3>
 {!!bulk.length&&<ul>{bulk.map(p=><li key={p.id}>{name(p)} · {p.email||p.id}</li>)}</ul>}
 {!bulk.length&&person.email!==name(person)&&<p>{person.email}</p>}
 {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
 {!action?<><button onClick={()=>void copy(person.id)}><Copy size={16}/>{l[5]}</button>
 <h4>{l[10]}</h4>{linked?.map(s=><button key={s.business_id} onClick={()=>manage(s.business_id)}>{s.name} · {s.plan} · {l[21]}</button>)}
 {linked?.length===0&&<p>{t[3]}</p>}{!linked&&!error&&<progress/>}
 <hr/>{[person.banned?'restore':'suspend','revoke-sessions',...(advanced?[person.archived?'unarchive':'archive',...(person.test&&person.archived&&!person.businesses?['purge']:[])]:[])].map(k=><button key={k} onClick={()=>{choose(k);fail('')}}>{commands[k]}</button>)}</>:
 <form onSubmit={e=>{e.preventDefault();void submit(String(new FormData(e.currentTarget).get('reason')))}}><strong>{commands[action]}</strong>
 <p>{action==='purge'?l[20]:action==='suspend'?l[13]:action==='restore'?l[14]:action==='revoke-sessions'?l[12]:commands[action]}</p>
 <label>{t[6]}<input required minLength={4} maxLength={300} name="reason"/></label>
 {action==='purge'&&<label>DELETE<input required pattern="DELETE"/></label>}
 <button type="button" disabled={busy} onClick={()=>bulk.length?sheet.current?.close():choose('')}>{t[1]}</button><button disabled={busy}>{busy?t[4]:commands[action]}</button></form>}</>}
 </dialog>
 {(page>0||(rows?.length??0)>25)&&<div className="controls"><button disabled={!page} onClick={()=>reset(page-1)}>{t[1]}</button>{page+1}<button disabled={(rows?.length??0)<26} onClick={()=>reset(page+1)}>{t[2]}</button></div>}
 </>
}

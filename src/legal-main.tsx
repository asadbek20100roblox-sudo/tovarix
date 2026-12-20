import {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {ArrowLeft, ArrowUpRight, FileText, Moon, Printer, ShieldCheck, Sun} from 'lucide-react';
import {documents, legalRevision, resolveDocument, telegram} from './legal/catalog';
import {summaries} from './legal/summaries';
import './style.css';
import './legal.css';

const texts = import.meta.glob<string>('./legal/*.md', {query:'?raw', import:'default'});
const copy = {
  uz: ['Huquqiy markaz','Tasdiqlanmagan loyiha','Kuchga kirish sanasi belgilanmagan. Amaldagi oferta emas.','Hujjatlar','Ilovaga qaytish','Maxfiylik va cookie sozlamalari','Chop etish','Mavzuni almashtirish','Hujjat topilmadi','Asosiy matn — o‘zbek tilida.','Uzbekcha asl matn'],
  ru: ['Правовой центр','Неутверждённый проект','Дата вступления в силу не установлена. Документ не является действующей офертой.','Документы','Вернуться в приложение','Конфиденциальность и настройки cookie','Печать','Сменить тему','Документ не найден','Краткое содержание на русском. Полный исходный текст ниже на узбекском.','Оригинал на узбекском'],
  en: ['Legal center','Unapproved draft','No effective date has been set. This draft is not an active offer.','Documents','Back to app','Privacy and cookie settings','Print','Change theme','Document not found','English summary. The full Uzbek source follows below.','Uzbek original'],
} as const;
const requested = new URLSearchParams(location.search).get('lang') || location.hash.slice(1);
const lang = requested === 'ru' || requested === 'en' ? requested : 'uz';
const index = lang==='uz'?0:lang==='ru'?1:2;
const t = copy[lang];
const path = /^\/legal\/([^/]+)\/?$/.exec(location.pathname)?.[1] ?? '';
const id = resolveDocument(path);
const unknown = Boolean(path && !id);
const privacyOrigin = location.hostname==='tovarix-retail-demo.vercel.app' || import.meta.env.VITE_DEMO_ONLY==='1'
  ? 'https://tovarix-cloud.vercel.app' : '';
const href = (slug='') => '/legal'+(slug?'/'+slug:'')+'?lang='+lang;

function LegalCenter(){
  const [dark,setDark]=useState(()=>{
    try {
      const choice=localStorage.getItem('tovarix.legal.theme')??localStorage.getItem('tovarix.theme');
      return choice?choice==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
    }catch{return false}
  });
  const [body,setBody]=useState('');
  useEffect(()=>{
    document.documentElement.lang=lang;
    document.title=(id?documents[id][index]:t[0])+' · TOVARIX';
    if(id)void texts['./legal/'+id+'.md']?.().then(setBody);
  },[]);
  useEffect(()=>{
    document.documentElement.dataset.legalTheme=dark?'dark':'light';
    try{localStorage.setItem('tovarix.legal.theme',dark?'dark':'light')}catch{/* Theme still works in session. */}
  },[dark]);
  return <main className={'legal-shell '+(dark?'dark':'light')}>
    <header className="legal-header">
      <a className="legal-brand" href={href()}><img src="/app-192.png" alt="" width={40} height={40}/> TOVARIX</a>
      <nav aria-label="Language" className="legal-languages">{[['uz','O‘zbekcha'],['ru','Русский'],['en','English']].map(([locale,label])=>
        <a key={locale} aria-current={lang===locale?'page':undefined} href={'/legal'+(id?'/'+path:'')+'?lang='+locale}>{label}</a>)}</nav>
      <button type="button" aria-label={t[7]} onClick={()=>setDark(!dark)}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button>
    </header>
    <div className="legal-hero">
      <a href={id||unknown?href():'/'}><ArrowLeft size={16}/> {id||unknown?t[0]:t[4]}</a>
      <h1>{id?documents[id][index]:unknown?t[8]:t[0]}</h1>
      <div><ShieldCheck size={18}/> <strong>{t[1]}</strong> <span>· {legalRevision}</span></div>
      <p>{t[2]}</p>
    </div>
    {id ? <article className="legal-document">
      <div className="legal-tools"><button type="button" onClick={()=>window.print()}><Printer size={17}/>{t[6]}</button></div>
      {lang!=='uz'&&<aside><p>{t[9]}</p><p>{summaries[id][lang==='ru'?0:1]}</p><strong>{t[10]}</strong></aside>}
      <div lang="uz" className="legal-prose" aria-busy={!body}><Markdown remarkPlugins={[remarkGfm]}>{body}</Markdown></div>
    </article> : !unknown&&<nav className="legal-grid" aria-label={t[3]}>
      {Object.entries(documents).map(([slug,titles])=><a href={href(slug)} key={slug}><FileText size={20}/><span>{titles[index]}</span><ArrowUpRight size={16}/></a>)}
    </nav>}
    <footer className="legal-footer">
      <a href={privacyOrigin+'/settings/privacy?lang='+lang}>{t[5]}</a>
      <a href={telegram} target="_blank" rel="noreferrer">@uzPixelForge <ArrowUpRight size={16}/></a>
    </footer>
  </main>;
}

createRoot(document.getElementById('legal-root')!).render(<LegalCenter/>);

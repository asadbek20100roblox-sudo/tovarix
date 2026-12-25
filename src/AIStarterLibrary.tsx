import {useState} from 'react';
import {BookOpen, ChevronDown, ClipboardPenLine, Search} from 'lucide-react';
import type {Language} from './labels';
import {promptStarters, type PromptStarterId} from './analytics-stats';

const text={
 uz:{title:'Tayyor savollar',description:'Savolni qoralamaga qo‘shing, tekshiring va o‘zingiz yuboring.',groups:{all:'Hammasi',sales:'Savdolar',finance:'Moliya',stock:'Ombor'},search:'Savol topish',empty:'Mos savol topilmadi.'},
 ru:{title:'Библиотека вопросов',description:'Добавьте вопрос в черновик, проверьте и отправьте сами.',groups:{all:'Все',sales:'Продажи',finance:'Финансы',stock:'Склад'},search:'Найти вопрос',empty:'Подходящих вопросов нет.'},
 en:{title:'Question library',description:'Add a question to your draft, review it and send it yourself.',groups:{all:'All',sales:'Sales',finance:'Finance',stock:'Stock'},search:'Find a question',empty:'No matching questions.'}
} as const;
export function AIStarterLibrary({lang,disabled,initialOpen,select}:{lang:Language;disabled:boolean;initialOpen:boolean;select:(id:PromptStarterId)=>void}){
 const [group,setGroup]=useState<'all'|'sales'|'finance'|'stock'>('all');
 const [query,setQuery]=useState('');
 const [open,setOpen]=useState(initialOpen);
 const t=text[lang];
 const matches=promptStarters.filter(item=>(group==='all'||group===item.group)&&item.text[lang].toLocaleLowerCase(lang).includes(query.trim().toLocaleLowerCase(lang)));
 return <details className="tvx-ai-starters" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary><BookOpen size={19} aria-hidden="true"/><strong>{t.title}</strong><ChevronDown className="tvx-starter-chevron" size={18} aria-hidden="true"/></summary>
  <div className="tvx-starter-content">
    <p>{t.description}</p>
    <div className="tvx-starter-groups" aria-label={t.title}>{(['all','sales','finance','stock'] as const).map(id=><button type="button" className="tvx-starter-filter" key={id} aria-pressed={group===id} onClick={()=>setGroup(id)}>{t.groups[id]}</button>)}</div>
    <label className="tvx-business-search"><Search size={17} aria-hidden="true"/><input type="search" placeholder={t.search} aria-label={t.search} value={query} onChange={e=>setQuery(e.target.value)} /></label>
    <div className="tvx-prompt-grid">{matches.map(item=><button type="button" key={item.id} data-starter={item.id} disabled={disabled} onClick={()=>select(item.id)}><ClipboardPenLine size={17} aria-hidden="true"/><span>{item.text[lang]}</span></button>)}</div>
    {!matches.length&&<p role="status">{t.empty}</p>}
  </div>
 </details>
}

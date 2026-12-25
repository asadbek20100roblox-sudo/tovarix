import {Component, type ReactNode} from 'react';
import {AlertTriangle, LoaderCircle, RefreshCw, X} from 'lucide-react';
import type {Language} from './labels';
import './screen-recovery.css';
export type RecoveryProps={children:ReactNode;lang?:Language;resetKey?:string|number;onClose?:()=>void};
const labels={
 uz:{title:'Bu bo‘lim ochilmadi.',body:'Boshqa bo‘limlardan foydalanishingiz mumkin. Internetni tekshiring va ishni saqlagach qayta yuklang.',global:'Internetni tekshiring va sahifani qayta yuklang. Yangilanish yoki sinxronlash davom etayotgan bo‘lsa, tugashini kuting.',close:'Bo‘limni yopish',reload:'Sahifani yangilash',wait:'Avval ochiq oynani yoping yoki joriy ishni saqlang.'},
 ru:{title:'Этот раздел не открылся.',body:'Остальные разделы доступны. Проверьте соединение и после сохранения работы обновите страницу.',global:'Проверьте соединение и перезагрузите страницу. Если идёт синхронизация или обновление, дождитесь завершения.',close:'Закрыть раздел',reload:'Обновить страницу',wait:'Сначала закройте открытое окно или сохраните текущую работу.'},
 en:{title:'This screen could not open.',body:'Other sections are still available. Check your connection and reload the page after saving your work.',global:'Check your connection and reload the page. If an update or sync is in progress, wait until it finishes.',close:'Close section',reload:'Reload page',wait:'Close the open dialog or save your current work first.'},
} as const;
export function isReloadBlocked(root:Pick<Document,'querySelector'>=document){return !!root.querySelector('[data-update-blocked="true"],dialog[open],form[aria-busy="true"]')}
class Boundary extends Component<RecoveryProps,{failed:boolean;blocked:boolean}>{
 state={failed:false,blocked:false};
 static getDerivedStateFromError(){return {failed:true,blocked:false}}
 render(){
   if(!this.state.failed)return this.props.children;
   const current=this.props.lang??document.documentElement.lang;
   const lang:Language=current==='ru'||current==='en'?current:'uz';const t=labels[lang];
   return <section className="screen-recovery" role="alert"><div className="screen-recovery-icon"><AlertTriangle aria-hidden="true" size={24}/></div><div className="screen-recovery-text"><h2>{t.title}</h2><p>{this.props.onClose?t.body:t.global}</p><div className="screen-recovery-actions">{this.props.onClose&&<button type="button" onClick={()=>{this.props.onClose?.();this.setState({failed:false,blocked:false})}}><X aria-hidden="true" size={18}/>{t.close}</button>}<button className="primary-button" type="button" onClick={()=>{if(isReloadBlocked()){this.setState({blocked:true});return}location.reload()}}><RefreshCw aria-hidden="true" size={18}/>{t.reload}</button></div>{this.state.blocked&&<p className="screen-recovery-hint" role="status">{t.wait}</p>}</div></section>
 }
}
export function ScreenRecovery(props:RecoveryProps){return <Boundary key={props.resetKey} {...props}/>}

const loadingCopy={uz:{ai:'AI yuklanmoqda…',labels:'Yorliq muharriri yuklanmoqda…',model:'3D ko‘rinish yuklanmoqda…'},ru:{ai:'Загрузка AI…',labels:'Загрузка редактора этикеток…',model:'Загрузка 3D-просмотра…'},en:{ai:'Loading AI…',labels:'Loading label editor…',model:'Loading 3D viewer…'}} as const;
export function ScreenLoading({lang,section}:{lang:Language;section:keyof typeof loadingCopy.en}){return <div className="screen-loading" role="status" aria-busy="true"><LoaderCircle aria-hidden="true" size={22}/><span>{loadingCopy[lang][section]}</span></div>}

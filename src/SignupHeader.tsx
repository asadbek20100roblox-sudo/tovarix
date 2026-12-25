import type {Language} from './labels';

export function SignupHeader({lang,title}:{lang:Language;title:string}){
 return <header className="signup-head">
  <div><h1>{title}</h1><p>{{uz:'Do‘koningiz uchun hisob yarating',ru:'Создайте аккаунт для своего магазина',en:'Create an account for your store'}[lang]}</p></div>
  <svg aria-hidden="true" viewBox="0 0 148 132">
   <defs>
    <linearGradient id="store-wall" x2="0" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="var(--tx-art-light, #a2c5ff)"/></linearGradient>
    <linearGradient id="store-glass" x2="1" y2="1"><stop stopColor="var(--tx-art-mid, #3eccff)"/><stop offset="1" stopColor="var(--tx-action, #2452ca)"/></linearGradient>
   </defs>
   <circle cx="81" cy="72" r="60" fill="#fff" opacity=".07"/>
   <ellipse cx="80" cy="115" rx="62" ry="9" fill="var(--tx-drawer, #06236d)" opacity=".46"/>
   <path d="M14 34h10m-5-5v10m102-16h8m-4-4v8M5 77h6m-3-3v6" stroke="var(--tx-art-light, #94eeff)" strokeWidth="2" strokeLinecap="round"/>
   <rect x="27" y="48" width="105" height="64" rx="5" fill="var(--tx-art-mid, #709deb)"/>
   <rect x="27" y="48" width="91" height="64" rx="5" fill="url(#store-wall)"/>
   <rect x="35" y="64" width="45" height="33" rx="3" fill="url(#store-glass)" stroke="#fff" strokeWidth="3"/>
   <path d="M37 92l23-26h11L44 95h-7zm19 3 23-26v6L61 95" fill="#fff" opacity=".28"/>
   <rect x="88" y="64" width="23" height="48" rx="3" fill="var(--tx-action, #1646ae)" stroke="white" strokeWidth="3"/>
   <circle cx="94" cy="89" r="2" fill="var(--tx-art-light, #9dfaff)"/>
   <path d="M34 29h84l20 22H18z" fill="var(--tx-art-mid, #518efa)"/>
   {Array.from({length:6},(_,i)=><path key={i} d={`M${34+i*14} 29h14L${35+i*17} 51v2a8.5 8.5 0 0 1-17 0v-2Z`} fill={i%2?'var(--tx-on-action, #f0f8ff)':'var(--tx-art-mid, #24c5ef)'}/>)}
   <rect x="31" y="24" width="90" height="7" rx="3.5" fill="white"/>
   <path d="M22 112h114" stroke="var(--tx-art-light, #c4e4ff)" strokeWidth="6" strokeLinecap="round"/>
   <path d="M5 95l16-6 16 6v17l-16 7-16-7z" fill="#ffa547"/><path d="M5 95l16-6 16 6-16 7z" fill="#ffdc90"/><path d="M21 102l16-7v17l-16 7z" fill="#f67837"/><path d="M13 92l16 7v7" fill="none" stroke="#fff1bc" strokeWidth="4"/>
  </svg>
 </header>
}

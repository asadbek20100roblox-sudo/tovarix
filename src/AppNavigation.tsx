import {QuickActions} from './QuickActions';
import {NoticeCenter,type Notice} from './NoticeCenter';
import { useEffect, useRef, useState } from 'react';
import { Boxes, History, Menu, Store, X } from 'lucide-react';
import type { Language } from './labels';
import { FeatureHub } from './FeatureHub';
import { groups, icons, languageIndex, settingsTab, readRecentTools, recordRecentTool, writeRecentTools, footerToolLabels, readMobileWorkspace, writeMobileWorkspace, warehouseShortcutIds, mobileProductTarget } from './navigation';
import type { Access, Group, MobileWorkspace } from './navigation';

const navigationCopy = {
  uz: ['Menyu', 'Bildirishnomalar', 'Tez qo‘shish', 'Yopish', 'Onlayn', 'Oflayn', 'Hisobotlar', 'Hisob', 'Bildirishnomalar yo‘q'],
  ru: ['Меню', 'Уведомления', 'Быстрое добавление', 'Закрыть', 'Онлайн', 'Офлайн', 'Отчёты', 'Аккаунт', 'Уведомлений нет'],
  en: ['Menu', 'Notifications', 'Quick add', 'Close', 'Online', 'Offline', 'Reports', 'Account', 'No notifications'],
};

export const businessLabel={uz:'Mening biznesim',ru:'Мой бизнес',en:'My business'};
export function Brand() {
  return <span className="wordmark"><span className="brand-mark"><Store size={19} strokeWidth={2.15} /></span><span>TOVARIX<small>PIXELFORGE UZ</small></span></span>;
}

const recentCopy={
  uz:['So‘nggi bo‘limlar','Tarixni tozalash','Ochish'],
  ru:['Недавние разделы','Очистить историю','Открыть'],
  en:['Recent tools','Clear recent tools','Open'],
} as const;

function RecentTools({scope,tab,pages,lang,access,go}:{scope:string;tab:number;pages:string[];lang:Language;access:(id:number)=>Access;go:(id:number)=>void}){
  const t=recentCopy[lang];
  const [history,setHistory]=useState<number[]>(()=>{
    try{return readRecentTools(localStorage,scope)}catch{return []}
  });
  const eligible=Boolean(pages[tab])&&tab>0&&access(tab)==='open';
  useEffect(()=>{
    if(!eligible)return;
    setHistory(old=>old[0]===tab?old:recordRecentTool(old,tab));
  },[tab,eligible]);
  useEffect(()=>{
    try{writeRecentTools(localStorage,scope,history)}catch{/* Device preference only. */}
  },[scope,history]);
  const recent=history.filter(id=>Boolean(pages[id])&&access(id)==='open');
  if(!recent.length)return null;
  return <nav className="drawer-recent" aria-label={t[0]}>
    <div className="drawer-recent-heading">
      <span><History size={16} aria-hidden="true"/>{t[0]}</span>
      <button type="button" onClick={e=>{
        const parent=e.currentTarget.closest('.drawer-content');
        setHistory([]);
        parent?.querySelector<HTMLButtonElement>('.drawer-links button')?.focus();
      }}>{t[1]}</button>
    </div>
    <div className="drawer-recent-grid">{recent.map(id=>{
      const Icon=icons[id];
      return <button key={id} type="button" className="recent-tool" aria-label={t[2]+' · '+pages[id]} onClick={()=>go(id)}>
        <Icon size={18} aria-hidden="true"/><span>{pages[id]}</span>
      </button>;
    })}</div>
  </nav>;
}

const mobileCopy={
  uz:['Mobil ko‘rinish','Avval ombor','Yoqilgan','O‘chirilgan','Ombor yorliqlari','Barcha bo‘limlar quyida qoladi.','Ombor bo‘limlari mavjud emas.'],
  ru:['Мобильный вид','Склад прежде всего','Вкл.','Выкл.','Быстрый доступ к складу','Все разделы остаются в меню ниже.','Доступных складских разделов нет.'],
  en:['Mobile layout','Warehouse first','On','Off','Warehouse shortcuts','All tools remain in the menu below.','No warehouse sections available.'],
} as const;

function MobileWarehouseTools({mode,change,pages,access,go,lang}:{
  mode:MobileWorkspace; change:(mode:MobileWorkspace)=>void; pages:string[]; access:(id:number)=>Access;go:(id:number)=>void; lang:Language;
}){
  const t=mobileCopy[lang];
  const warehouse=mode==='warehouse';
  const available=warehouseShortcutIds(pages,access);
  return <div className="drawer-mobile-workflow" role="group" aria-label={t[0]}>
    <button type="button" className="warehouse-preference" aria-pressed={warehouse}
      aria-label={t[1]} onClick={()=>change(warehouse?'all':'warehouse')}>
      <Boxes size={20} aria-hidden="true"/>
      <span>{t[1]}</span>
      <span className="warehouse-state" aria-hidden="true">{t[warehouse?2:3]}</span>
    </button>
    {warehouse&&<>
      {available.length>0?<nav aria-label={t[4]} className="warehouse-shortcuts">{available.map(id=>{
        const Icon=icons[id];
        return <button className="warehouse-shortcut" key={id} type="button" aria-label={pages[id]+' · '+t[4]} onClick={()=>go(id)}>
          <Icon size={19} aria-hidden="true"/><span>{pages[id]}</span>
        </button>;
      })}</nav>:<small>{t[6]}</small>}
      <small>{t[5]}</small>
    </>}
  </div>;
}

function currentMobileWorkspace(account:string|undefined):MobileWorkspace {
  try{return account?readMobileWorkspace(localStorage,account):'all'}catch{return 'all'}
}

export function AppNavigation({ quick=[1,2],labels=false,scan,showBusiness, pages, tab, go, lang, profile, role, online, noticeScope, alerts, showStatus = true, desktop = false, account, access = () => 'open', canUpgrade = false, openPlans }: {
  quick?:number[];labels?:boolean;scan?:()=>void;showBusiness?:()=>void; pages: string[]; tab: number; go: (tab: number) => void; lang: Language;
  profile?: string; role?: string; online: boolean; noticeScope:string; alerts: Notice[]; showStatus?: boolean; desktop?: boolean; account?: string; access?: (id:number)=>Access; canUpgrade?: boolean; openPlans?:()=>void;
}) {
  const drawer = useRef<HTMLDialogElement>(null);

  const t = navigationCopy[lang];
  const SettingsIcon=icons[settingsTab];
  const hub=useRef<HTMLDialogElement>(null);
  const [hubGroup,setHubGroup]=useState<Group>();
  const [hubSession,setHubSession]=useState(0);
  // Preference stays on this device and is isolated by operator. Switching it
  // does not navigate, touch a cart, or alter any permission.
  const [mobilePreference,setMobilePreference]=useState(()=>({account,mode:currentMobileWorkspace(account)}));
  const mobileMode=mobilePreference.account===account?mobilePreference.mode:currentMobileWorkspace(account);
  function changeMobileMode(mode:MobileWorkspace) {
    setMobilePreference({account,mode});
    try{if(account)writeMobileWorkspace(localStorage,account,mode)}catch{/* optional storage */}
  }
  const mobileTarget=mobileProductTarget(mobileMode,pages,access);
  const warehouseStock=mobileTarget===3;

  const active=tab===settingsTab?undefined:groups.find(group=>group.tabs.some(id=>id===tab));
  const label=(group:Group)=>group.labels[languageIndex[lang]];
  const hubTitle=label(hubGroup??groups[5]);
  const more={uz:'Yana',ru:'Ещё',en:'More'}[lang];
  function route(id:number) {
    if(access(id)==='hidden'||!pages[id])return;
    drawer.current?.close();
    hub.current?.close();
    go(id);
  }
  function showPlans() { drawer.current?.close();hub.current?.close();if(openPlans)openPlans();else go(settingsTab); }
  function showHub(group?:Group) {
    drawer.current?.close();
    setHubGroup(group);
    setHubSession(value=>value+1);
    hub.current?.showModal();
  }
  function mainItems() {
    return groups.map(group=>{
      const Icon=group.icon;
      return <button type="button" key={group.id} aria-current={active===group?'page':undefined}
        onClick={()=>group.id==='home'?route(0):showHub(group.id==='tools'?undefined:group)}>
        <Icon size={18}/>{label(group)}
      </button>;
    });
  }
  const businessItem=showBusiness && <button type="button" className="my-business" onClick={()=>{
    drawer.current?.close();hub.current?.close();showBusiness();
  }}><Store size={18}/>{businessLabel[lang]}</button>;
  const shortcuts=[
    {group:groups[0],id:0,title:label(groups[0])},
    {group:groups[1],id:1,title:pages[1]},
    {group:groups[2],id:mobileTarget,title:warehouseStock?pages[3]:label(groups[2])},
    {group:groups[3],id:groups[3].tabs.find(id=>pages[id]&&access(id)==='open'),title:label(groups[3])},
  ];
  const selected = shortcuts.findIndex(item=>item.group===active);
  return <>
    <header className="app-bar">
      <div className="app-bar-start">
        <button type="button" className="icon-button menu-button" aria-label={t[0]} onClick={() => drawer.current?.showModal()}><Menu size={21} /></button>
        <span className="app-section-name" title={pages[tab]}>{pages[tab]}</span>
      </div>
      <div className="app-bar-actions">
        {showStatus && <span aria-label={t[online?4:5]} className={'network-pill ' + (online ? 'is-online' : 'is-offline')}><span />{t[online ? 4 : 5]}</span>}
        <NoticeCenter key={noticeScope} scope={noticeScope} items={alerts} {...{online,lang}}/>
        <QuickActions key={noticeScope} scope={noticeScope} title={t[2]} close={t[3]} go={route} demo={account==='demo'} {...{quick,scan,access,lang,labels}}/>
        {profile && <span className="profile-chip"><span className="avatar">{profile.slice(0, 1).toUpperCase()}</span>
          <span><strong title={profile}>{profile}</strong><small>{role || t[7]}</small></span></span>}
      </div>
    </header>
    <dialog ref={drawer} className="menu-drawer" aria-label={t[0]} onClick={e => { if (e.target === e.currentTarget) drawer.current?.close(); }}>
      <div className="drawer-content">
        <div className="drawer-brand"><Brand /><button className="icon-button" aria-label={t[3]} onClick={() => drawer.current?.close()}><X size={22} /></button></div>
        {profile && <div className="drawer-profile"><span className="avatar">{profile[0].toUpperCase()}</span><div><strong>{profile}</strong><small>{role || t[7]}</small></div></div>}
        {account&&<MobileWarehouseTools mode={mobileMode} change={changeMobileMode} {...{pages,access,lang}} go={route}/>}
        <nav aria-label={t[0]} className="drawer-links">{mainItems()}{businessItem}
          <button type="button" className="navigation-settings" aria-current={tab===settingsTab?'page':undefined} onClick={()=>route(settingsTab)}>
            <SettingsIcon size={18}/>{pages[settingsTab]}
          </button>
        </nav>
        {account&&noticeScope&&<RecentTools key={noticeScope} scope={noticeScope} {...{tab,pages,lang,access}} go={route}/>}
      </div>
    </dialog>
    <dialog ref={hub} className="feature-hub" aria-labelledby="feature-hub-title">
      <header className="notice-title"><h2 id="feature-hub-title">{hubTitle}</h2>
        <button type="button" className="icon-button" aria-label={t[3]} onClick={()=>hub.current?.close()}><X size={20}/></button>
      </header>
      {hubSession>0&&<FeatureHub key={hubSession} {...{pages,lang,account,access,canUpgrade}} group={hubGroup} open={route} openPlans={showPlans} showAll={()=>setHubGroup(undefined)}/>}
      {!hubGroup&&businessItem}
    </dialog>
    {desktop&&<nav className="desktop-navigation" aria-label="TOVARIX">
      <Brand/>{mainItems()}{businessItem}
      <button type="button" className="navigation-settings" aria-current={tab===settingsTab?'page':undefined} onClick={()=>route(settingsTab)}>
        <SettingsIcon size={18}/>{pages[settingsTab]}
      </button>
    </nav>}
    <nav className="bottom-navigation" aria-label="TOVARIX">
      <span className="nav-selection" aria-hidden style={{transform:'translateX('+100*(selected<0?shortcuts.length:selected)+'%)'}}/>
      {shortcuts.map(({group,id,title})=>{
        const isWarehouseItem=group.id==='products'&&warehouseStock;
        const Icon=isWarehouseItem?icons[3]:group.icon;
        // Compact labels avoid orphaned letters on 320px screens. The
        // accessible name starts with the visible label, then the full title.
        const {shortTitle,accessibleTitle}=footerToolLabels(lang,group.id,title,isWarehouseItem);
        return <button type="button" key={group.id} aria-label={accessibleTitle} aria-current={active===group?'page':undefined}
          onClick={()=>id!==undefined&&access(id)==='open'?route(id):showHub(group)}>
          <Icon size={20}/><span>{shortTitle}</span>
        </button>;
      })}
      <button type="button" aria-current={!shortcuts.some(item=>item.group===active)?'page':undefined} onClick={()=>showHub()}>
        <Menu size={20}/><span>{more}</span>
      </button>
    </nav>
  </>;
}

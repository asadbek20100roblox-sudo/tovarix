import {staffCopy} from './staff-login';
import {ScreenRecovery,ScreenLoading} from './ScreenRecovery';
import './workspace-access-notice.css';
import {StaffCreate,StaffFields} from './StaffCreate';
import {staffAccounts,productModels} from './capabilities';
import './product-model.css';
import {SerialScale} from './SerialScale';
import {markIdentity,markHash} from './retail105';
import {RetailPrices} from './RetailPrices';
import {retail105} from './capabilities';
import {smartAI} from './SmartAI';
import {ScanReview,type PurchaseLine} from './ScanReview';
import {Expiry,useSmartData,expiryNotices,writeOff} from './Expiry';
import {smart103} from './capabilities';
import {PremiumWelcome} from './PremiumWelcome';
import {enabled as policies,PolicyEditor,usePolicy} from './RetailPolicy';
import {UnitPreferences,readUnits} from './UnitPreferences';
import {Balance,walletEnabled} from './Balance';
import {ShopPreset,readPreset,rememberPreset,serverType,presetUnits} from './ShopPreset';
import {EditPrice,Markup,QuantityDialog,Tender} from './RetailPOS';
import {fractionalUnits} from './capabilities';
import {units,frequentProducts,customUnit} from './units';
import {SettingsHub,useAppearance,type Preferences} from './SettingsHub';
import {ClientSyncPanel} from './ClientSyncPanel';
import {ShiftCashCount} from './ShiftCashCount';
import {useClientPalette} from './ClientPalette';
import {unitName,unitLabel,searchKey} from './units';
import {smartPlanning} from './capabilities';
import {SmartPlanning,type DraftLine} from './SmartPlanning';
import type {Notice} from './NoticeCenter';
import {ReleaseNews} from './ReleaseNews';
import {stockNotice} from './NoticeCenter';
import { Activity } from './Activity';
import { stockFloor } from './retail';
import { cacheCatalog, readCatalog, forgetCatalog } from './catalog-cache';
import { Filters } from "./Filters";
import {ReceiptSearch,ReceiptIdCopy,receiptSearchCopy} from './ReceiptSearch';
import {lookupExactReceipt} from './receipt-search';
import { productMatch, customerMatch, saleMatch, type Criteria } from "./filtering";
import { catalogTools, barcodeRegistry, extendedRetail } from './capabilities';
import { CartJump } from './CartJump';
import { lazy, Suspense, useMemo, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { labels, languageNames } from './labels';
import type { Language } from './labels';
import { internalBarcode, saleTotal } from './commerce';
import { collectByKey } from './keyset';
import { canCorrectSale, checkoutConflict, importLegacySale, listSales, removeSale, replaceRejectedSale, saveSale } from './sale-queue';
import { barcodeCopy } from './barcode-copy';
import {ScaleSettings,scaleProfile} from "./ScaleSettings";
import { decodeScale, barcodeIndex, validCode, detectedFormat, repeatScan, formatNames, formats, type Format } from './barcode-lookup';
import { receiptText } from './receipt-text';
import { holdCart, readHeldCart, takeHeldCart } from './pos-draft';
import { clearAccountCache } from './account-cache';
import type { QueueEntry } from './sale-queue';
import { Barcode, CheckCircle2, CreditCard, LogOut, Moon, Package, Plus, RotateCw, Search, ShoppingCart, Star, Sun, Wallet } from 'lucide-react';
import { CustomerDebts, debtTitle } from './CustomerDebts';
import { operationIntent, resolveIntent, operationDraft } from './operation-intent';
import { CookieConsent } from './CookieConsent';
import { AccountAccess } from './AccountAccess';
import { previewSignup } from './preview-signup';
import { businessLabel, AppNavigation, Brand } from './AppNavigation';
import { CreditReturns } from './CreditReturns';
import { toolAccess } from './navigation';
import { Dashboard, dashboardCopy } from './Dashboard';
import {PrinterSetup} from './PrinterSetup';
import {useConfirmedReceipt} from './useConfirmedReceipt';
import {receiptBands,sendUsbReceipt,type ReceiptDevice} from './automatic-receipts';
import {brandedAt,options,signature,slip,thanks} from './retail105';
import { SupportDesk } from './SupportDesk';

import { ManualSubscriptions } from './ManualSubscriptions';
import { TelegramSettings } from './TelegramSettings';
import { CatalogImport } from './CatalogImport';
import { PurchaseOrders } from './PurchaseOrders';
import { OnboardingProgress } from './OnboardingProgress';
import { CustomerProfile } from './CustomerProfile';
import { InventoryLots } from './InventoryLots';
import { InventoryReplenishment } from './InventoryReplenishment';
import { LoyaltySettings } from './LoyaltySettings';
import type { Loyalty } from './LoyaltySettings';
import { AnalyticsReport, type SalesReport } from './AnalyticsReport';
import { previousReportPeriod, reportPeriod, tashkentDate } from './report-period';

const LabelStudio=lazy(()=>import('./LabelStudio'));
const ProductModelPanel=lazy(()=>import('./ProductModelPanel'));
const AIChat = lazy(() => import('./AIChat').then(module => ({ default: module.AIChat })));

type Named = { id: string; name: string };
type Product = Named & { alias?:string; barcode: string; price: number; cost: number | null; attributes: Record<string, string> };
type Stock = { product_id: string; quantity: number };
type Item = { product_id: string; name: string; quantity: number; price: number; weighted?: boolean; unit?:string; pricing?:{label?:string;factor?:number;packs:number;pack_price?:number}; partial_returnable?: boolean };
type Sale = { operator_id?: string; cash?:number;card?:number;credit?: boolean; id: string; total: number; cost: number | null; created_at: string; items: Item[]; sale_returns?: { sale_id: string } | null; partial_returns?: { product_id: string; quantity: number; total: number }[] };
type Report = SalesReport;
type Billing = {
  plan: string; paid_until: string | null; trial_until: string | null; trial_started_at: string | null;
  payments: { amount_uzs: number; captured_at: string; provider: string; plan: string }[];
};
type Expense = { id: string; amount: number; description: string };
type ShiftSummary = { expected_cash: number | null; closing_cash: number; cash_variance: number | null };
type Shift = { id: string; opening_cash: number; opened_at: string };
type Snapshot = { products: Product[]; stock: Stock[]; sales: Sale[] };
const extra = {
  uz: ['Mijozlar', 'Yetkazib beruvchilar', 'Xodimlar', 'Telefon', 'Boshqa filialga o‘tkazish', 'Miqdor'],
  ru: ['Клиенты', 'Поставщики', 'Сотрудники', 'Телефон', 'Перемещение в филиал', 'Количество'],
  en: ['Customers', 'Suppliers', 'Staff', 'Phone', 'Transfer to location', 'Quantity'],
} as const;
const attributeNames = {
  uz: ['O‘lcham', 'Rang', 'Partiya', 'Yaroqlilik muddati', 'Seriya raqami', 'Kafolat', 'O‘lchov birligi', 'Toifa'],
  ru: ['Размер', 'Цвет', 'Партия', 'Срок годности', 'Серийный номер', 'Гарантия', 'Единица измерения', 'Категория'],
  en: ['Size', 'Color', 'Batch', 'Expires', 'Serial number', 'Warranty', 'Unit of measure', 'Category'],
} as const;
const attributeKeys = ['size','color','batch','expiry','serial','warranty','unit','category'] as const;

type Purchase = { id: string; product_id: string; quantity: number; total_uzs: number | null; reference: string };
type Contact = Named & { phone: string | null };
type Staff = { staff_login?:string|null; user_id: string; role: string; permissions: string[]; store_scope: string[] | null; display_name: string | null; blocked_at: string | null };
const empty: Snapshot = { products: [], stock: [], sales: [] };
const explain = (error: unknown) => error && typeof error === 'object' && 'message' in error
  ? String(error.message) : String(error);

function withoutFinancialData(data: Snapshot): Snapshot {
  return {
    stock: data.stock,
    products: data.products.map(product => ({ ...product, cost: null })),
    sales: data.sales.map(sale => ({
      id: sale.id, total: sale.total, created_at: sale.created_at, cost: null, sale_returns: sale.sale_returns,
      items: sale.items.map(item => ({
        product_id: item.product_id, name: item.name, quantity: item.quantity, price: item.price, weighted: item.weighted, unit:item.unit,pricing:item.pricing,
        partial_returnable: item.partial_returnable === true || 'unit_cost' in item,
      })),
      partial_returns: sale.partial_returns?.map(item => ({ product_id: item.product_id, quantity: item.quantity, total: item.total })),
    })),
  };
}

function load<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; }
  catch { return fallback; }
}

export function Workspace({ client, showPublicPresentation=false }: { client: SupabaseClient; showPublicPresentation?:boolean }) {
  const [session, setSession] = useState<Session | null>();
  const activeUser = useRef<string | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [lang, setLang] = useState<Language>(() => {
    const value = localStorage.getItem('tovarix.language');
    return value === 'ru' || value === 'en' ? value : 'uz';
  });
  const [dark, setDark] = useState(() => localStorage.getItem('tovarix.theme') === 'dark');
  useAppearance(setDark);
  const paletteControls=useClientPalette(dark,setDark);
  const [status, setStatus] = useState('');
  const [setup, setSetup] = useState<{ uid:string; failed:boolean }>();
  const [setupRetry,setSetupRetry]=useState(0);
  const uid=session?.user.id;
  const resumeSetup=({
    uz:'Magazinni tayyorlashda xato. Qayta urinib ko‘ring.',
    ru:'Не удалось создать магазин. Повторите попытку.',
    en:'Shop setup did not finish. Try again.',
  } as const)[lang];
  const managedStaff=Boolean(session?.user.app_metadata?.tovarix_staff_request);
  const t = labels[lang];
  useEffect(() => {
    if (!previewSignup && session?.user.user_metadata.terms_revision === 'pilot-v0.4') {
      void client.rpc('complete_profile').then(result => { if (result.error) setStatus(result.error.message); });
    }
  }, [client, session?.user.id, session?.user.user_metadata.terms_revision]);
  useEffect(()=>{
    if (!previewSignup || !uid || managedStaff) return;
    let active=true;
    void (async()=>{
      try {
        const {error}=await client.rpc('finish_preview_signup');
        if(active)setSetup({uid,failed:Boolean(error)});
      } catch {if(active)setSetup({uid,failed:true});}
    })();
    return ()=>{active=false;};
  },[client,uid,setupRetry,managedStaff]);
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((event, next) => {
      if (activeUser.current && activeUser.current !== (next?.user.id ?? null)) {
        void forgetCatalog(activeUser.current).catch(() => undefined);
        try { clearAccountCache(localStorage, activeUser.current); } catch { /* Auth state still changes without storage. */ }
      }
      activeUser.current = next?.user.id ?? null;
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (event === 'SIGNED_OUT') setRecovering(false);
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, [client]);
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('tovarix.language', lang);
    localStorage.setItem('tovarix.theme', dark ? 'dark' : 'light');
  }, [lang, dark]);

  const strip=<header className="brand-strip"><Brand />
      <div className="controls">
        <select aria-label="Language" value={lang} onChange={e => setLang(e.target.value as Language)}>
          {Object.entries(languageNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <button className="icon-button" aria-label={t[38]} aria-pressed={dark} onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        {session && <button className="icon-button" aria-label={t[23]} onClick={async () => {
          const { error } = await client.auth.signOut({ scope: 'local' });
          if (error) setStatus(error.message);
        }}><LogOut size={17} /></button>}
      </div>
    </header>;
  const prefs:Preferences={dark,theme:setDark,...paletteControls,language:setLang,email:managedStaff?undefined:session?.user.email,phone:session?.user.phone,logout:async()=>{
    const {error}=await client.auth.signOut({scope:'local'});if(error)setStatus(error.message);
  }};
  return <main className={'workspace ' + (dark ? 'dark' : 'light')} data-palette={paletteControls.palette}>
    {(!session||recovering||new URLSearchParams(location.search).get('mode')==='platform')&&strip}
    {status && <p role="status">{status}</p>}
    {session === undefined && <div className="loading-skeleton" aria-busy="true" /> }
    {session === null && !recovering && <>
      <CookieConsent lang={lang}/>
      <a href={`/legal#${lang}`}>{lang === 'uz' ? 'Huquqiy markaz' : lang === 'ru' ? 'Правовой центр' : 'Legal center'}</a>
    </>}
    {(session === null || recovering) && <AccountAccess showPublicPresentation={showPublicPresentation} client={client} lang={lang} recovery={recovering} finishRecovery={() => setRecovering(false)} />}
    {session && !recovering && new URLSearchParams(location.search).get('mode') === 'platform' && <SupportDesk key={session.user.id} client={client} lang={lang} />}
    {session && !recovering && new URLSearchParams(location.search).get('mode') !== 'platform' &&
      (previewSignup && !managedStaff && (setup?.uid!==uid || setup?.failed)
        ? setup?.uid===uid && setup?.failed
          ? <button onClick={()=>{setSetup(undefined);setSetupRetry(value=>value+1);}}>{resumeSetup}</button>
          : <div className="loading-skeleton" aria-busy="true"/>
        : <BusinessPicker managedStaff={managedStaff} prefs={prefs} strip={strip} key={session.user.id} client={client} user={session.user.id} profile={typeof session.user.user_metadata.full_name === 'string' && session.user.user_metadata.full_name.trim() || (managedStaff?staffCopy[lang].person:session.user.email) || staffCopy[lang].person} lang={lang} />)}
  </main>;
}

function BusinessPicker({ client, user, lang, profile,prefs,strip,managedStaff }: {managedStaff:boolean;prefs:Preferences;strip:React.ReactNode; client: SupabaseClient; user: string; lang: Language; profile: string }) {
  const picker=useRef<HTMLDialogElement>(null);
  const creating = useRef(false);
  const [createBusy, setCreateBusy] = useState(false);
  const onboardingKey = 'tovarix.onboarding.' + user;
  const [onboardingDraft] = useState(() => operationDraft<Record<string,string>>(onboardingKey));
  const selectionKey = 'tovarix.cache.' + user + '.selection';
  const [preferred] = useState(() => load<{ business?: string; store?: string }>(selectionKey, {}));
  const [shopsLoaded,setShopsLoaded]=useState(false);
  const [businesses, setBusinesses] = useState<(Named & { owner_id?: string })[]>(() => load('tovarix.cache.' + user + '.businesses', []));
  const [business, setBusiness] = useState(() => businesses.find(item => item.id === preferred.business)?.id ?? businesses[0]?.id ?? '');
  const [stores, setStores] = useState<Named[]>(() => load('tovarix.cache.' + user + '.stores.' + business, []));
  const [store, setStore] = useState(() => stores.find(item => item.id === preferred.store)?.id ?? stores[0]?.id ?? '');
  useEffect(() => {
    if (!business || !store) return;
    try { localStorage.setItem(selectionKey, JSON.stringify({ business, store })); } catch { /* Optional preference. */ }
  }, [business, store, selectionKey]);
  const [error, setError] = useState('');
  const [revision, refresh] = useState(0);
  const [membership, setMembership] = useState<{ business: string; role: string; name: string | null; permissions: string[]; scoped: boolean } | null>(null);
  useEffect(() => {
    if (!business) return;
    let active = true;
    const cachedSell='tovarix.checkout-access.'+user+'.'+business;
    const refreshMember=()=>{
      if(!navigator.onLine){
        setMembership(current=>current?.business===business ? current : load(cachedSell,false)
          ? {business,role:'cashier',name:null,permissions:['sell'],scoped:true} : null);
        return;
      }
      void client.from('members').select('role,display_name,permissions,store_scope,blocked_at').eq('business_id',business).eq('user_id',user).maybeSingle()
        .then(result=>{
          if(!active)return;
          const row=result.data;
          const member=row&&!row.blocked_at
            ? {business,role:row.role,name:row.display_name,permissions:row.permissions??[],scoped:row.store_scope!==null} : null;
          setMembership(member);
          if(!result.error)try{localStorage.setItem(cachedSell,JSON.stringify(member?.permissions.includes('sell')??false));}catch{/* Optional storage. */}
        });
    };
    refreshMember();
    window.addEventListener('online',refreshMember);
    return () => { active=false;window.removeEventListener('online',refreshMember); };
  }, [business, client, user]);
  const t = labels[lang];

  useEffect(() => {
    let active = true;
    void client.from('businesses').select('id,name,owner_id').order('name').then(result => {
      if (!active) return;
      if (result.error) setError(result.error.message);
      else {
        setShopsLoaded(true);setBusinesses(result.data);
        try { localStorage.setItem('tovarix.cache.' + user + '.businesses', JSON.stringify(result.data)); } catch { /* Storage quota. */ }
        if (!result.data.some(b => b.id === business)) {
          setStore(''); setStores([]); setMembership(null);
          setBusiness(result.data[0]?.id ?? '');
        }
      }
    });
    return () => { active = false; };
  }, [business, client, revision, user]);

  useEffect(() => {
    if (!business) return;
    let active = true;
    void client.from('stores').select('id,name').eq('business_id', business).order('name').then(result => {
      if (!active) return;
      if (result.error) setError(result.error.message);
      else {
        setStores(result.data);
        try { localStorage.setItem('tovarix.cache.' + user + '.stores.' + business, JSON.stringify(result.data)); } catch { /* Storage quota. */ }
        setStore(old => result.data.some(s => s.id === old) ? old : result.data[0]?.id ?? '');
      }
    });
    return () => { active = false; };
  }, [business, client, revision, user]);

  const [shopType,chooseType]=useState(onboardingDraft?.p_type??'other');
  const [offer,setOffer]=useState<HTMLFormElement|null>(null);
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const saved=operationDraft<{p_premium?:boolean}>(onboardingKey);
    const checkOffer=import.meta.env.VITE_TRIAL_CHOICE_77==='1'&&!previewSignup&&!businesses.length&&!saved;
    await finishBusiness(e.currentTarget,saved?.p_premium,checkOffer);
  }
  async function finishBusiness(form:HTMLFormElement,premium?:boolean,checkOffer=false) {
    const data = new FormData(form);
    if (creating.current) return;
    if (!navigator.onLine) { setError(({uz:'Internetga ulaning.',ru:'Подключитесь к интернету.',en:'Connect to the internet.'})[lang]); return; }
    creating.current = true; setCreateBusy(true); setError('');
    try {
      if(checkOffer){
        const eligibility=await client.rpc('signup_trial_available');
        if(eligibility.error || typeof eligibility.data!=='boolean')throw new Error('Trial eligibility unavailable');
        if(eligibility.data){setOffer(form);return}
        premium=false;
      }
      const payload = {
        p_name: String(data.get('name')), p_store: String(data.get('store')), p_type: serverType(shopType),
        p_address: String(data.get('businessAddress')), p_unit: String(data.get('unit')), p_register: String(data.get('register')),
      };
      const request = operationIntent(onboardingKey,premium===undefined?payload:{...payload,p_premium:premium});
      const { data:created, error } = premium===undefined?await client.rpc('onboard_business', { ...payload, p_request: request }):
        await client.rpc('onboard_with_choice',{...payload,p_request:request,p_premium:premium});
      resolveIntent(onboardingKey,error);
      if (error) throw error;
      if(created)rememberPreset(user,created,shopType);
      chooseType("other");form.reset(); picker.current?.close(); refresh(n => n + 1);
    } catch {
      setError(({uz:'Korxona yaratilmadi yoki natija tasdiqlanmadi. Avvalgi ma’lumotlarni o‘zgartirmasdan qayta urinib ko‘ring.',ru:'Создание не подтверждено. Повторите запрос с прежними данными.',en:'Creation was not confirmed. Retry with the original details.'})[lang]);
    } finally { creating.current = false; setCreateBusy(false); }
  }

  const orgCopy = {
    uz: ['Manzil','Biznes turi','O‘lchov birligi','Kassa nomi','Supermarket','Oziq-ovqat do‘koni','Elektronika','Kiyim va poyabzal','Ulgurji savdo','Qurilish mollari','Avto ehtiyot qismlar','Kosmetika','Dorixona','Boshqa','Dona','kg','l','m'],
    ru: ['Адрес','Тип бизнеса','Единица измерения','Название кассы','Супермаркет','Продуктовый магазин','Электроника','Одежда и обувь','Оптовая торговля','Стройматериалы','Автозапчасти','Косметика','Аптека','Другой','Штука','кг','л','м'],
    en: ['Address','Business type','Unit of measure','Register name','Supermarket','Grocery','Electronics','Clothing and footwear','Wholesale','Construction supplies','Auto parts','Cosmetics','Pharmacy','Other','Piece','kg','L','m'],
  }[lang];
  const owner = businesses.some(item => item.id === business && item.owner_id === user);
  const roleKey = owner ? 'owner' : membership?.business === business ? membership.role : null;
  const roles = {
    uz: { owner: 'Egasi', admin: 'Administrator', accountant: 'Hisobchi', cashier: 'Kassir', manager: 'Boshqaruvchi', warehouse: 'Omborchi' },
    ru: { owner: 'Владелец', admin: 'Администратор', accountant: 'Бухгалтер', cashier: 'Кассир', manager: 'Управляющий', warehouse: 'Кладовщик' },
    en: { owner: 'Owner', admin: 'Administrator', accountant: 'Accountant', cashier: 'Cashier', manager: 'Manager', warehouse: 'Warehouse' },
  }[lang];
  const role = roleKey ? roles[roleKey as keyof typeof roles] : undefined;

  const choices=<>
    {error && <p role="alert">{error}</p>}
    <div className="controls branch-filters">
      <label>{t[6]} <select value={business} onChange={e => {
        picker.current?.close(); setStore(''); setStores([]); setBusiness(e.target.value);
      }}>
        {businesses.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select></label>
      <label>{t[7]} <select value={store} onChange={e => setStore(e.target.value)}>
        {stores.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select></label>
      <button className="icon-button" aria-label={t[42]} onClick={() => refresh(n => n + 1)}><RotateCw size={17} /></button>
    </div>
    {managedStaff&&shopsLoaded&&!businesses.length&&<p role="status">{staffCopy[lang].noAccess}</p>}
    {!managedStaff&&<details><summary>{t[27]}</summary><form onSubmit={e => void create(e)}>
      <input name="name" defaultValue={onboardingDraft?.p_name} aria-label={t[6]} placeholder={t[6]} required maxLength={200} />
      <input name="store" defaultValue={onboardingDraft?.p_store} aria-label={t[7]} placeholder={t[7]} required maxLength={200} />
      <input name="businessAddress" defaultValue={onboardingDraft?.p_address} maxLength={250} aria-label={orgCopy[0]} placeholder={orgCopy[0]} />
      <ShopPreset lang={lang} value={shopType} change={chooseType}/>
      <select name="unit" aria-label={orgCopy[2]} defaultValue={onboardingDraft?.p_unit ?? "piece"}>
        {['piece','kg','l','m'].map((unit,index) => <option key={unit} value={unit}>{orgCopy[14 + index]}</option>)}
      </select>
      <input name="register" defaultValue={onboardingDraft?.p_register} maxLength={100} aria-label={orgCopy[3]} placeholder={orgCopy[3]} />
      <button disabled={createBusy} aria-busy={createBusy}>{t[27]}</button>
    </form></details>}
  </>;
  if(!business||!store) return <>{strip}{choices}{offer&&<PremiumWelcome lang={lang} choose={premium=>{setOffer(null);void finishBusiness(offer,premium)}}/>}</>;
  return <>
    <dialog className="notice-dialog business-dialog" ref={picker} aria-label={businessLabel[lang]}>
      <header className="notice-title"><h2>{businessLabel[lang]}</h2>
        <button className="icon-button" onClick={()=>picker.current?.close()} aria-label={lang==='uz'?'Yopish':lang==='ru'?'Закрыть':'Close'}>×</button></header>
      {choices}
    </dialog>
    {business && store && <Operations prefs={prefs} showBusiness={()=>picker.current?.showModal()} key={[user,business,store].join('.')} {...{ client, user, business, store, stores, lang, refresh, businessName: businesses.find(item=>item.id===business)?.name ?? '', profile: membership?.business === business && membership.name || profile, role, owner }} member={membership?.business===business ? membership : null} />}
  </>;
}

function Operations({ prefs, showBusiness, client, user, business, store, stores, lang, refresh, businessName, profile, role, owner, member }: {
  prefs:Preferences;showBusiness:()=>void; client: SupabaseClient; user: string; business: string; store: string; stores: Named[];
  businessName: string; profile: string; role?: string; owner: boolean; member: {permissions:string[];scoped:boolean}|null;
  lang: Language; refresh: (update: (n: number) => number) => void;
}) {
  const [dueNotices,debtNotify]=useState<Notice[]>([]);
  const [aiNotice,aiNotify]=useState('');
  const [planNotices,notify]=useState<Notice[]>([]);
  const [suggestion,suggest]=useState<DraftLine[]>();
  const scope = [user, business, store].join('.');
  const favoritesKey = 'tovarix.cache.' + scope + '.favorites';
  const [favorites, setFavorites] = useState(() => load<string[]>(favoritesKey, []));
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [category, setCategory] = useState('');
  const [confirmedSale, setConfirmedSale] = useState<{id:string; amount:number}>();
  useEffect(() => {
    if (!confirmedSale) return;
    const timer = window.setTimeout(() => setConfirmedSale(undefined), 4500);
    return () => window.clearTimeout(timer);
  }, [confirmedSale]);
  function toggleFavorite(id: string) {
    const next = favorites.includes(id) ? favorites.filter(value => value !== id) : [...favorites, id];
    setFavorites(next);
    try { localStorage.setItem(favoritesKey, JSON.stringify(next)); } catch { /* Still available in this session. */ }
  }
  const legacyCacheKey = 'tovarix.cache.' + scope;
  const cacheKey = legacyCacheKey + '.v041';
  const [finance, setFinance] = useState({ cost: false, profit: false });
  useEffect(() => {
    try {
      const legacy = load<Snapshot | null>(legacyCacheKey, null);
      if (legacy && !localStorage.getItem(cacheKey)) localStorage.setItem(cacheKey, JSON.stringify(withoutFinancialData(legacy)));
      localStorage.removeItem(legacyCacheKey);
    } catch { /* Optional storage. */ }
  }, [legacyCacheKey, cacheKey]);
  const outboxKey = 'tovarix.outbox.' + scope;
  const [snapshot, setSnapshot] = useState(() => {
    try {
      const cached=load(cacheKey,load(legacyCacheKey,empty));
      return cached===empty ? empty : withoutFinancialData(cached);
    }
    catch { return empty; }
  });
  useEffect(() => {
    let active = true;
    void readCatalog(scope).then(value => {
      if (active && value) setSnapshot(current => current === empty ? value as Snapshot : current);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [scope]);
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [queueReady, setQueueReady] = useState(false);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'error'>('idle');
  const [online, setOnline] = useState(navigator.onLine);
  const [tab, setTab] = useState(0);
  const [scanTarget,openScan]=useState<number>();
  const [visited,setVisited]=useState([0]);
  const [settingsEntry,setSettingsEntry]=useState({section:-1,sequence:0});
  const [features,setFeatures]=useState<{purchases:boolean;expenses:boolean;suppliers:boolean}>();
  const [featureError,setFeatureError]=useState(false);
  const [featureRetry,setFeatureRetry]=useState(0);
  useEffect(()=>{
    let active=true;
    setFeatureError(false);
    void Promise.resolve(client.rpc('workspace_features',{p_business:business})).then(result=>{
      if(!active)return;
      if(result.error||!result.data||!['purchases','expenses','suppliers'].every(key=>typeof result.data[key]==='boolean')){setFeatures(undefined);setFeatureError(true);return;}
      setFeatures(result.data);
    }).catch(()=>{if(active){setFeatures(undefined);setFeatureError(true);}});
    return ()=>{active=false;};
  },[client,business,featureRetry,online]);
  const [period, setPeriod] = useState(1);
  const [cashOverview, setCashOverview] = useState<{ expenses: number; cash: number | null } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const checkoutSubmitting = useRef(false);
  const sending = useRef(false);
  const [revision, reload] = useState(0);
  const [shift, setShift] = useState<Shift | null>(null);
  const shiftCashInput=useRef<HTMLInputElement>(null);
  const [lowOnly, setLowOnly] = useState(false);
  const cartPanel = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const [productFilters,setProductFilters]=useState<Criteria>({});
  const [modelProduct,setModelProduct]=useState<string|null>(null);
  useEffect(()=>{setModelProduct(null)},[business,store]);
  const [customerFilters,setCustomerFilters]=useState<Criteria>({});
  const [saleFilters,setSaleFilters]=useState<Criteria>({});
  const [receiptId,setReceiptId]=useState<string>();
  const [saleSearchRevision,refreshSaleSearch]=useState(0);
  const [saleLookupIssue,setSaleLookupIssue]=useState<string>();
  const [saleResult,setSaleResult]=useState<{key:string;rows:Sale[]}>();
  const [saleLimit,setSaleLimit]=useState(50);
  const [balances,setBalances]=useState<Record<string,string>>();
  const salesActive=!!receiptId||Object.keys(saleFilters).length>0||snapshot.sales.length>=250;
  const salesAllowed=toolAccess(14,owner,member?.permissions??[],Boolean(member?.scoped))==='open';
  const salesResultKey=JSON.stringify([receiptId,saleFilters,saleSearchRevision,revision]);
  const filteredSales=saleResult?.key===salesResultKey?saleResult.rows:undefined;
  const exactLookupFailed=saleLookupIssue===salesResultKey;
  useEffect(()=>{
    if(tab!==14||!salesActive||!salesAllowed)return;
    const abort=new AbortController();
    setSaleResult(undefined);setSaleLookupIssue(undefined);
    const loadSales=receiptId?lookupExactReceipt<Sale>(client,business,store,receiptId,saleFilters,'history',abort.signal):collectByKey<Sale>(cursor=>{
      let request=client.from('sales_access')
        .select('id,total,cost,created_at,items,credit,cash,card,operator_id,sale_returns(sale_id),partial_returns(product_id,quantity,total)')
        .eq('business_id',business).eq('store_id',store).order('id').limit(250).abortSignal(abort.signal);
      if(cursor)request=request.gt('id',cursor);
      if(saleFilters.from)request=request.gte('created_at',saleFilters.from+'T00:00:00+05:00');
      if(saleFilters.to)request=request.lt('created_at',new Date(Date.parse(saleFilters.to+'T00:00:00+05:00')+86400000).toISOString());
      if(saleFilters.min)request=request.gte('total',saleFilters.min);
      if(saleFilters.max)request=request.lte('total',saleFilters.max);
      return request.overrideTypes<Sale[],{merge:false}>();
    },row=>row.id,abort.signal);
    void loadSales.then(rows=>{
      if(!abort.signal.aborted)setSaleResult({key:salesResultKey,rows:rows.filter(row=>saleMatch(row,saleFilters))
        .map(row=>({...row,sale_returns:Array.isArray(row.sale_returns)?row.sale_returns[0]??null:row.sale_returns}))
        .sort((a,b)=>{
          const order=saleFilters.sort;
          if(order==='amountUp'||order==='amountDown')return (a.total-b.total)*(order==='amountUp'?1:-1);
          return (Date.parse(b.created_at)-Date.parse(a.created_at))*(order==='old'?-1:1);
        })});
    }).catch(err=>{if(!abort.signal.aborted){if(receiptId)setSaleLookupIssue(salesResultKey);else setError(explain(err));}});
    return ()=>abort.abort();
  },[salesActive,salesAllowed,salesResultKey,receiptId,saleFilters,business,client,store,tab]);
  const salesShown=salesActive?(filteredSales??[]).slice(0,saleLimit):snapshot.sales;
  const allowBalances=catalogTools&&(owner||Boolean(member?.permissions.includes('customer')&&!member.scoped));
  useEffect(()=>{
    if(tab!==6||!allowBalances)return;
    let active=true;
    setBalances(undefined);
    void client.rpc('customer_balance_index',{p_business:business}).then(result=>{
      if(active&&!result.error&&result.data)setBalances(result.data);
    });
    return ()=>{active=false;};
  },[business,client,revision,tab,allowBalances]);
  const customerMatches=(c:Contact)=>customerMatch(c.name,allowBalances&&balances?balances[c.id]??'0':undefined,customerFilters);
  const [catalogPage, setCatalogPage] = useState(0);
  const [preset,setPreset]=useState(()=>readPreset(user,business));
  const unitKey='tv.customUnits.'+user+'.'+business;
  const [extraUnits,setUnits]=useState(()=>readUnits(unitKey));
  const [productDraft,draftProduct]=useState({name:'',unit:'dona',price:'',cost:''});
  const productForm=useRef<HTMLFormElement>(null);
  const [weigh,measure]=useState<Product>();
  const [scaleInput,prefill]=useState<{raw:string;amount:boolean}>();
  const [tender,receive]=useState('');
  const [barcode, setBarcode] = useState('');
  const marks=useRef<Record<string,string[]>>({});
  const markGeneration=useRef(0);
  const [cart, setCart] = useState<Record<string, number>>({});
  const heldKey = 'tovarix.cache.' + scope + '.held-cart';
  const [heldCart, setHeldCart] = useState(() => readHeldCart(localStorage, heldKey));
  const [draftError, setDraftError] = useState(false);
  const draftText = {
    uz: ['Savatni saqlash', 'Savatni qaytarish', 'Saqlangan savatni o‘chirish', 'Savatni tiklab bo‘lmadi. Katalogni va qoldiqlarni tekshiring.', 'Faqat mahsulotlar va miqdorlar saqlanadi.'],
    ru: ['Отложить корзину', 'Вернуть корзину', 'Удалить отложенную корзину', 'Не удалось восстановить корзину. Проверьте каталог и остатки.', 'Сохраняются товары и количество.'],
    en: ['Hold cart', 'Restore held cart', 'Discard held cart', 'Could not restore the cart. Check the catalogue and stock.', 'Only items and quantities are saved.'],
  }[lang];
  const [discount, setDiscount] = useState(0);
  const [card, setCard] = useState(0);
  const [onAccount,setOnAccount]=useState(false);
  const [creditTender,setCreditTender]=useState(0);
  const [loyaltyCustomer,setLoyaltyCustomer]=useState('');
  const [loyalty,setLoyalty]=useState<Loyalty>();
  const [points,setPoints]=useState(0);
  useEffect(()=>{
    if (tab!==1 || !extendedRetail) return;
    let active=true;
    setLoyalty(undefined);
    void client.rpc('loyalty_profile',{p_business:business,p_customer:loyaltyCustomer||null}).then(result=>{
      if (active && !result.error) setLoyalty(result.data);
    });
    return ()=>{active=false;};
  },[client,business,tab,loyaltyCustomer]);
  const [debtor,setDebtor]=useState('');
  const [due,setDue]=useState('');
  const creditLabel={uz:'Qarzga sotish',ru:'Продажа в долг',en:'Sell on account'}[lang];
  const [cameras,setCameras]=useState<string[]>([]);
  const [camera,setCamera]=useState('');
  const [scanning, setScanning] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const [receiptFeedback, setReceiptFeedback] = useState<{ id: string; copied: boolean }>();
  const receiptTools = {
    uz: ['Elektron chek', 'PDF / chop etish', 'Chek nusxalandi', 'Chek yuborilmadi. PDF yoki chop etishni sinab ko‘ring.', 'Chekni yopish'],
    ru: ['Электронный чек', 'PDF / печать', 'Чек скопирован', 'Не удалось отправить чек. Используйте PDF или печать.', 'Закрыть чек'],
    en: ['Share receipt', 'PDF / Print', 'Receipt copied', 'Could not share receipt. Use PDF or print.', 'Close receipt'],
  }[lang];
  const [label,setLabel]=useState<Product[]|null>(null);
  const [picked,setPicked]=useState<string[]>([]);
  const [format,setFormat]=useState<Format>('code128');
  const [scanDelay,setScanDelay]=useState(500);
  const [scanInfo,setScanInfo]=useState<{text:string;missing?:string;at:number}>();
  const lastScan=useRef<{key:string;at:number}|null>(null);
  const [generating,setGenerating]=useState(false);
  const findCode=useMemo(()=>barcodeIndex(snapshot.products),[snapshot.products]);
  const bc=barcodeCopy[lang];
  const inventoryAccess=owner||!!member?.permissions.includes('inventory');
  const smart=useSmartData(client,business,store,revision,smart103&&online&&inventoryAccess);
  const canEdit=owner||Boolean(member?.permissions.includes('catalog'));
  const batch=useMemo(()=>snapshot.products.filter(p=>picked.includes(p.id)),[picked,snapshot.products]);
  const [loadingCustomers,setLoadingCustomers]=useState(true);
  const [customerLimit,setCustomerLimit]=useState(50);
  const [customers,setCustomers]=useState<Contact[]>([]);
  const [suppliers,setSuppliers]=useState<Contact[]>([]);
  const [supplierLoad,setSupplierLoad]=useState<'loading'|'ready'|'error'>('loading');
  const [checkoutCustomers,setCheckoutCustomers]=useState<Contact[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [staffLoad,setStaffLoad]=useState<'loading'|'ready'|'error'>('loading');
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const purchaseSending=useRef(false);
  const [purchaseDraft] = useState(() => operationDraft<{p_supplier:string;p_reference:string;p_lines:{product_id:string;quantity:number;total:number}[];p_due:string;p_paid:number;p_method:string}>('tovarix.purchase-request.beta.'+scope));
  const [expenseDraft] = useState(() => operationDraft<{p_amount:number;p_description:string;p_method:string}>('tovarix.expense-request.'+scope));
  const [invoice,setInvoice]=useState<PurchaseLine[]>();
  const [purchaseRows, setPurchaseRows] = useState(purchaseDraft?.p_lines.length ?? 1);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [shiftSummary, setShiftSummary] = useState<ShiftSummary | null>(null);
  const [retail,setRetail]=useState<{import:boolean;prices:boolean;scale:boolean}>();
  useEffect(()=>{
    if(!retail105)return;
    let live=true;
    setRetail(undefined);
    void client.rpc('retail_access',{p_business:business}).then(r=>{if(live&&!r.error)setRetail(r.data)});
    return ()=>{live=false};
  },[client,business]);
  const [billing, setBilling] = useState<Billing | null>(null);
  const [announcements,setAnnouncements]=useState<{id:string;title:string;message:string;created_at:string;kind:string}[]>([]);
  useEffect(()=>{
    let active=true;
    void client.rpc('platform_announcements').then(result=>{if(active&&!result.error)setAnnouncements(result.data??[]);});
    return ()=>{active=false;};
  },[client]);
  const [report, setReport] = useState<Report | null>(null);
  const [previousReport, setPreviousReport] = useState<Report | null>(null);
  const [operatorNames,setOperatorNames]=useState<Record<string,string>>({});
  const canSeeStaffNames=owner||Boolean(member?.permissions.includes('staff')&&!member.scoped);
  // Fetch only display names for operators already in the authorized report. Do not expose IDs or emails.
  useEffect(()=>{
    if(tab!==11||!report||!canSeeStaffNames)return;
    const ids=report.operators.map(row=>row.operator_id).filter(id=>id!==user);
    if(!ids.length)return;
    let active=true;
    const controller=new AbortController();
    void client.from('members').select('user_id,display_name').eq('business_id',business).in('user_id',ids)
      .abortSignal(controller.signal).then(({data})=>{
        if(active)setOperatorNames(Object.fromEntries((data??[]).filter(row=>row.display_name).map(row=>[row.user_id,row.display_name])));
      });
    return ()=>{active=false;controller.abort()};
  },[tab,report,canSeeStaffNames,client,business,user]);
  const [reportPreset, setReportPreset] = useState<'today'|'yesterday'|'week'|'month'|'custom'>('week');
  const [reportStart, setReportStart] = useState(tashkentDate);
  const [reportEnd, setReportEnd] = useState(tashkentDate);
  const selectedReportPeriod=reportPeriod(reportPreset,reportStart,reportEnd);
  const reportFrom=selectedReportPeriod?.from, reportUntil=selectedReportPeriod?.until;
  const reportText={
    uz:['Davr','Bugun','Kecha','7 kun','30 kun','Boshqa davr','Boshlanish','Oxiri','Davrni tekshiring (1–93 kun)','Yuklanmoqda','O‘rtacha chek'],
    ru:['Период','Сегодня','Вчера','7 дней','30 дней','Другой период','Начало','Конец','Проверьте период (1–93 дня)','Загрузка','Средний чек'],
    en:['Period','Today','Yesterday','7 days','30 days','Custom period','Start','End','Check the period (1–93 days)','Loading','Average receipt'],
  }[lang];
  const x = extra[lang];
  const lifecycle = {
    uz: ['Smenani ochish','Smenani yopish','Kassadagi naqd','To‘liq qaytarish','Qaytarilgan','Kam qoldiq','Excel yuklash','Excel saqlash'],
    ru: ['Открыть смену','Закрыть смену','Наличные в кассе','Полный возврат','Возвращён','Низкий остаток','Импорт Excel','Экспорт Excel'],
    en: ['Open shift','Close shift','Cash in drawer','Full return','Returned','Low stock','Import Excel','Export Excel'],
  }[lang];
  const [printer,setup]=useState(()=>options(scope));
  const [width, setWidth] = useState<number>(printer.width);
  const [paper,describe]=useState<{brand:boolean;change?:number}>({brand:true});
  const [usbPrinter,pairPrinter]=useState<ReceiptDevice>();
  useEffect(()=>{
    const unsubscribe=usbPrinter?.onDisconnect?.(()=>pairPrinter(current=>current===usbPrinter?undefined:current));
    return ()=>{unsubscribe?.();void usbPrinter?.disconnect()};
  },[usbPrinter]);
  const [receiptIssue,setReceiptIssue]=useState<{id:string;kind:'print'|'load'}>();
  const [retryingReceipt,retryReceipt]=useState(false);
  const receiptStatus = {uz:['Savdo saqlandi. Chek yuklanmadi.','Chekni qayta ochish','Chop etishni tasdiqlab bo‘lmadi. Savdo saqlandi. Qayta chop etishdan oldin qog‘ozni tekshiring.'],
    ru:['Продажа сохранена, но чек не загрузился.','Загрузить чек','Печать не подтверждена. Продажа сохранена. Проверьте бумагу перед повторной печатью.'],
    en:['Sale saved, but the receipt could not be loaded.','Load receipt','Printing was not confirmed. Your sale is saved. Check the paper before printing another copy.']}[lang];
  const printNext=useRef('');
  const printJob=useRef('');
  const cashier=receipt?.operator_id===user&&!profile.includes('@')&&profile!==user?profile:'—';
  const receiptNode=useConfirmedReceipt(receipt?.id,printJob,printer.auto,receipt&&usbPrinter?()=>{
    const text=receiptText(receipt,businessName,branchName,lang,{...paper,cashier,address:printer.address,phone:printer.phone});
    return sendUsbReceipt(usbPrinter,receiptBands(text,printer.width)).catch(error=>{
      pairPrinter(current=>current===usbPrinter?undefined:current);throw error;
    });
  }:null,id=>setReceiptIssue({id,kind:'print'}));
  function printable(s:Sale):Sale{
    // Legacy sales recorded a weight flag only. Never infer units from a subsequently edited catalog.
    return {...s,items:s.items.map(item=>({...item,unit:item.unit??(item.weighted?'kg':item.weighted===false?'dona':undefined)}))};
  }
  async function reprint(s:Sale){
    const saved=slip(scope,s.id);
    if(retail105){
      const r=await client.rpc('receipt_brand',{p_sale:s.id});
      if(typeof r.data==='boolean')saved.brand=r.data;
    }
    describe(saved);setLabel(null);setReceipt(printable(s));
  }
  const management = {
    uz: ['Xaridlar','Tahlil','Moliya','Yordam','Hujjat raqami','Xarid summasi','Yetkazib beruvchisiz','Tovar bo‘yicha savdo','Marja','Oxirgi 7 kun','Oldingi 7 kun','Qo‘llab-quvvatlash uchun korxona egasiga yoki PixelForge UZ vakiliga murojaat qiling.'],
    ru: ['Закупки','Аналитика','Финансы','Поддержка','Номер документа','Сумма закупки','Без поставщика','Продажи по товарам','Маржа','Последние 7 дней','Предыдущие 7 дней','Для поддержки обратитесь к владельцу предприятия или представителю PixelForge UZ.'],
    en: ['Purchases','Analytics','Finance','Support','Document reference','Purchase amount','No supplier','Sales by product','Margin','Last 7 days','Previous 7 days','For support, contact the business owner or your PixelForge UZ representative.'],
  }[lang];
  const t = labels[lang];
  const money = (value: number | null) => value === null ? '—' : new Intl.NumberFormat(lang, { style: 'currency', currency: 'UZS', maximumFractionDigits: 0 }).format(value);

  useEffect(() => {
    let active = true;
    const abort=new AbortController();
    const products=collectByKey<Product>(after=>{
      let request=client.from('catalog_access').select('id,name,barcode,price,cost,attributes')
        .eq('business_id',business).order('id').limit(500).abortSignal(abort.signal);
      if(after)request=request.gt('id',after);
      return request;
    },row=>row.id,abort.signal);
    const branchStock=collectByKey<Stock>(after=>{
      let request=client.from('stock').select('product_id,quantity')
        .eq('business_id',business).eq('store_id',store).order('product_id').limit(500).abortSignal(abort.signal);
      if(after)request=request.gt('product_id',after);
      return request;
    },row=>row.product_id,abort.signal);
    const aliases=barcodeRegistry ? collectByKey<{product_id:string;code:string}>(after=>{
      let request=client.from('product_barcodes').select('product_id,code').eq('business_id',business)
        .eq('secondary',true).order('product_id').limit(500).abortSignal(abort.signal);
      if(after) request=request.gt('product_id',after);
      return request;
    },row=>row.product_id,abort.signal):[];
    void Promise.all([
      products,branchStock,aliases,
      client.from('sales_access').select('id,total,cost,created_at,items,credit,cash,card,operator_id,sale_returns(sale_id),partial_returns(product_id,quantity,total)').eq('business_id', business).eq('store_id', store).order('created_at', { ascending: false }).limit(250),
      client.rpc('financial_access', { p_business: business }),
      client.from('shifts').select('id,opening_cash,opened_at').eq('business_id', business).eq('store_id', store).eq('operator_id', user).is('closed_at', null).maybeSingle(),
    ]).then(([products, stock, codes, sales, access, shifts]) => {
      if (!active) return;
      const issue = sales.error ?? access.error ?? shifts.error;
      if (issue) { setError(issue.message); return; }
      setShift(shifts.data);
      setFinance(access.data ?? { cost: false, profit: false });
      const records: Sale[] = (sales.data ?? []).map(row => {
        const returns = row.sale_returns;
        return { ...row, sale_returns: Array.isArray(returns) ? returns[0] ?? null : returns };
      });
      const byProduct=new Map(codes.map(row=>[row.product_id,row.code]));
      for(const p of products) p.alias=byProduct.get(p.id);
      const data = { products: products.sort((a,b)=>a.name.localeCompare(b.name)), stock, sales: records };
      setSnapshot(data);
      void cacheCatalog([user,business,store].join('.'), {
        products:products.map(({id,name,price,barcode,alias,attributes})=>({id,name,price,barcode,alias,attributes,cost:null})),
        stock, sales:[],
      }).catch(()=>undefined);
      try { localStorage.setItem(cacheKey, JSON.stringify(withoutFinancialData(data))); }
      catch { /* Online data remains usable when browser storage is full. */ }
    }).catch(err=>{if(active)setError(explain(err));});
    return () => { active = false; abort.abort(); };
  }, [client, business, store, user, cacheKey, revision]);

  useEffect(() => {
    let active = true;
    if(tab!==6)return;
    const abort=new AbortController();
    setLoadingCustomers(true);
    setCustomers([]);
    void collectByKey<Contact>(after=>{
        let request=client.from('contacts').select('id,name,phone').eq('business_id',business).eq('kind','customer').order('id').limit(500);
        const term=customerFilters.name?.trim();
        if(term&&!/[%_*\\]/.test(term))request=request.ilike('name','%'+term+'%');
        if(after) request=request.gt('id',after);
        return request.abortSignal(abort.signal);
      },row=>row.id,abort.signal).then(rows=>{if(active)setCustomers(rows.sort((a,b)=>a.name.localeCompare(b.name,lang)*(customerFilters.sort==='za'?-1:1)));})
        .catch(err=>{if(active)setError(explain(err));})
        .finally(()=>{if(active)setLoadingCustomers(false);});
    return ()=>{active=false;abort.abort();};
  },[tab,client,business,revision,customerFilters,lang]);
  const visibleCustomers=tab===6?customers.filter(customerMatches):[];

  useEffect(()=>{
    let active=true;
    if (tab === 1 || tab === 7 || tab === 10) {
      if(tab!==1)setSupplierLoad('loading');
      const failed=()=>{if(!active)return;if(tab===1)setError(({uz:'Mijozlar ro‘yxatini yuklab bo‘lmadi.',ru:'Не удалось загрузить список клиентов.',en:'Could not load the customer list.'})[lang]);else{setSuppliers([]);setSupplierLoad('error');}};
      void Promise.resolve(client.from('contacts').select('id,name,phone').eq('business_id', business).eq('kind', tab === 1 ? 'customer' : 'supplier').order('name'))
        .then(result => { if(!active)return;if(result.error){if(tab===1)setError(result.error.message);else failed();return;}
          (tab===1?setCheckoutCustomers:setSuppliers)(result.data ?? []);if(tab!==1)setSupplierLoad('ready');
        }).catch(failed);
    }
    if (tab === 10) {
      void client.from('purchase_access').select('id,product_id,quantity,total_uzs,reference').eq('business_id', business)
        .eq('store_id', store).order('created_at', { ascending: false }).limit(250)
        .then(result => { if (active) { setPurchases(result.data ?? []); if (result.error) setError(result.error.message); } });
    }
    if (tab === 12) {
      void client.from('expenses').select('id,amount,description').eq('business_id', business).eq('store_id', store)
        .order('created_at', { ascending: false }).limit(50).then(result => { if (active) setExpenses(result.data ?? []); });
    }
    if (tab === 1) {
      void client.from('shifts').select('expected_cash,closing_cash,cash_variance')
        .eq('business_id', business).eq('store_id', store).eq('operator_id', user)
        .not('closed_at', 'is', null).order('closed_at', { ascending: false }).limit(1).maybeSingle()
        .then(result => { if (active) setShiftSummary(result.data); });
    }
    if (owner && (tab===5||tab===0||tab===9)) {
      void client.rpc('billing_overview', { p_business: business }).then(result => {
        if (active) setBilling(result.data);
      });
    }
    if (tab === 11 || tab === 12 || (tab === 8 && owner)) {
      setReport(null); setPreviousReport(null);
      const selected=tab===8?reportPeriod('week','',''):reportFrom&&reportUntil?{from:reportFrom,until:reportUntil}:null;
      if (selected) {
        const previous=previousReportPeriod(selected);
        void Promise.all([
          client.rpc('sales_report', { p_business: business, p_from: selected.from, p_until: selected.until }),
          client.rpc('sales_report', { p_business: business, p_from: previous.from, p_until: previous.until }),
      ]).then(([current, previous]) => {
        if (!active) return;
        setReport(current.data);
        setPreviousReport(previous.data);
        const error = current.error ?? previous.error;
        if (error) setError(error.message);
        });
      }
    }
    if (tab === 8) {
      setStaffLoad('loading');
      const failed=()=>{if(active){setStaff([]);setStaffLoad('error')}};
      void Promise.resolve(client.from('members').select(staffAccounts?'user_id,role,permissions,store_scope,display_name,blocked_at,staff_login':'user_id,role,permissions,store_scope,display_name,blocked_at').eq('business_id',business).overrideTypes<Staff[],{merge:false}>())
        .then(result => { if(!active)return;if(result.error){failed();return;}setStaff(result.data??[]);setStaffLoad('ready'); }).catch(failed);
    }
    return () => { active = false; };
  }, [tab, business, store, client, revision, user, owner, reportFrom, reportUntil, lang]);

  function makeLabel(items:Product[]) {
    setReceipt(null);
    setLabel([...items]);
    requestAnimationFrame(()=>document.querySelector('.label-print')?.scrollIntoView({block:'start'}));
  }

  async function generate(items:Product[],remove:string|null=null) {
    if(!barcodeRegistry||!canEdit||generating||!items.length||items.length>100) return;
    if(remove && !window.confirm(bc[23]+' · '+remove+'?')) return;
    setGenerating(true); setError(''); setScanInfo(undefined); setLabel(null);
    try {
      const result=await client.rpc('manage_barcodes',{p_business:business,p_products:items.map(p=>p.id),p_remove:remove});
      if(result.error) throw result.error;
      setScanInfo({text:bc[18]+' · '+result.data,at:performance.now()});
      reload(n=>n+1);
    } catch {setError(bc[17]);}
    finally {setGenerating(false);}
  }

  useEffect(() => {
    if (tab !== 0 || !owner) return;
    let active = true;
    setCashOverview(null);
    const end = new Date(Date.parse(tashkentDate()+'T00:00:00+05:00')+86400000);
    const start = new Date(end.getTime()-period*86400000);
    void client.rpc('dashboard_cash', { p_business: business, p_store: store, p_from: start.toISOString(), p_until: end.toISOString() })
      .then(result => { if (active && !result.error) setCashOverview(result.data); });
    return () => { active = false; };
  }, [tab, owner, period, business, store, client, revision]);

  const inventory = new Map(snapshot.stock.map(item => [item.product_id, Number(item.quantity)]));
  const quantity = (id: string) => inventory.get(id) ?? 0;
  const categories = [...new Set(snapshot.products.map(p => p.attributes?.category)
    .filter((value): value is string => typeof value === 'string' && Boolean(value)))].sort((a, b) => a.localeCompare(b, lang));
  const activeCategory = categories.includes(category) ? category : '';
  const term = searchKey(query.trim());
  const canAudit=owner || Boolean(member?.permissions.includes('audit') && !member.scoped);
  const minimumLabel={uz:'Minimal qoldiq',ru:'Минимальный остаток',en:'Minimum stock'}[lang];
  const matchingProducts = snapshot.products.filter(p => (tab!==2||productMatch(p,quantity(p.id),productFilters)) && (tab !== 3 || !lowOnly || quantity(p.id) <= stockFloor(p.attributes?.minimum)) &&
    searchKey([p.name,p.barcode,p.alias,p.attributes?.category,p.attributes?.sku].join(' ')).includes(term)
    && (tab !== 1 || !favoritesOnly || favorites.includes(p.id))
    && (!activeCategory || p.attributes?.category === activeCategory));
  if(tab===2&&productFilters.sort){
    const order=productFilters.sort;
    matchingProducts.sort((a,b)=>{
      if(order==='az'||order==='za')return a.name.localeCompare(b.name,lang)*(order==='az'?1:-1);
      const diff=order.startsWith('price')?a.price-b.price:quantity(a.id)-quantity(b.id);
      return order.endsWith('Up')?diff:-diff;
    });
  }
  const lastCatalogPage = Math.max(0, Math.ceil(matchingProducts.length / 30) - 1);
  const shownCatalogPage = Math.min(catalogPage, lastCatalogPage);
  const selected = snapshot.products.filter(p => cart[p.id] > 0);
  const lines = selected.map(p => ({ product_id: p.id, quantity: cart[p.id], expected_price: p.price, operator_id: user }));
  const spendingPoints = !onAccount && Boolean(loyaltyCustomer);
  const rewardDiscount = spendingPoints && loyalty?.enabled ? points * loyalty.value : 0;
  const loyaltyReady = !spendingPoints || (online && loyalty?.enabled && Number.isSafeInteger(points)
    && points>=0 && (points===0 || BigInt(points)<=BigInt(loyalty.points)) && Number.isSafeInteger(rewardDiscount));
  const loyaltyText = {
    uz: ['Sodiqlik mijozi','Sarflanadigan ballar','Sodiqlik faqat internetda ishlaydi','Sodiqlik chegirmasi'],
    ru: ['Клиент лояльности','Списать баллы','Лояльность требует подключения','Скидка лояльности'],
    en: ['Loyalty customer','Points to redeem','Loyalty requires a connection','Loyalty discount'],
  }[lang];
  const policy=usePolicy({client,business,store,lang},lines,discount,spendingPoints);
  let total: number | null = null;
  try { if(policy.ready) total = saleTotal(selected.map(p => ({ price: p.price, quantity: cart[p.id] })), discount + rewardDiscount + policy.saving); }
  catch { /* Invalid amounts cannot be submitted. */ }
  const sales = snapshot.sales.filter(s => !s.sale_returns).map(s => ({
    ...s,
    total: s.total - (s.partial_returns ?? []).reduce((sum, returned) => sum + returned.total, 0),
  }));
  const branchName = stores.find(item => item.id === store)?.name ?? t[7];
  const critical = snapshot.products.filter(p => quantity(p.id) <= stockFloor(p.attributes?.minimum)).map(p => ({ id: p.id, name: p.name, barcode:p.barcode, unit:p.attributes?.unit, quantity: quantity(p.id) }));
  const endOfToday = Date.parse(tashkentDate()+'T00:00:00+05:00')+86400000;
  const periodSales = sales.filter(s => Date.parse(s.created_at) >= endOfToday-period*86400000 && Date.parse(s.created_at)<endOfToday);
  const chartDays = period === 1 ? 7 : period;
  const daily = Array.from({ length: chartDays }, (_, index) => {
    const day = new Date(endOfToday-(chartDays-index)*86400000);
    const end = new Date(day.getTime()+86400000);
    return { date: day, value: sales.filter(s => new Date(s.created_at) >= day && new Date(s.created_at) < end).reduce((sum, s) => sum + s.total, 0) };
  });

  const unitChoices=[...new Set([...units.map(u=>u.id),...extraUnits,...snapshot.products.map(p=>unitName(p.attributes?.unit)).filter(u=>customUnit(u)),productDraft.unit])];
  const popular=useMemo(()=>frequentProducts(snapshot.sales),[snapshot.sales]);
  const isWeighted=(p:Product)=>unitName(p.attributes?.unit)==='kg'||(fractionalUnits&&units.some(u=>u.digits&&u.id===unitName(p.attributes?.unit)));
  const shortPaid=!!tender&&total!==null&&Number(tender)<total-card-(onAccount?creditTender:0);
  function add(id: string) {
    const product = snapshot.products.find(p => p.id === id);
    if (!product) return;
    if(isWeighted(product)&&product.price>0){setScanning(false);prefill(undefined);measure(product);return}
    const limit = isWeighted(product) ? quantity(id) : Math.floor(quantity(id));
    setCart(old => ({ ...old, [id]: Math.min(limit, Math.round(((old[id] || 0) + 1) * 1000) / 1000) }));
  }

  function scanProduct(code: string) {
    code=code.trim();
    if (!code) return;
    const mark=markIdentity(code);
    if(mark||/^(?:\]d2|\(01\)|01\d{14}21)/.test(code)){
      setQuery('');setScanning(false);
      const unavailable={uz:'Marka tasdiqlanmadi yoki sotilgan',ru:'Код не подтверждён или уже продан',en:'Mark unverified or sold'}[lang];
      if(!mark||tab!==1||!retail105||!navigator.onLine){setError(unavailable);return}
      const generation=markGeneration.current;
      void markHash(mark).then(async hash=>{
        const r=await client.rpc('retail_mark',{p_business:business,p_store:store,p_gtin:mark.gtin,p_hash:hash});
        if(generation!==markGeneration.current)return;
        const p=snapshot.products.find(p=>p.id===r.data);
        if(!p||r.error||isWeighted(p))throw Error();
        const list=marks.current[p.id]??[];
        if(list.includes(hash)||list.length>=quantity(p.id))throw Error();
        marks.current[p.id]=[...list,hash];
        setCart(old=>({...old,[p.id]:list.length+1}));setError('');
      }).catch(()=>setError(unavailable));
      return;
    }
    const {product,ambiguous}=findCode(code);
    const at=performance.now();
    const key=tab+':'+(product?.id??code);
    if (repeatScan(lastScan.current,key,at,scanDelay)) {setQuery('');return;}
    lastScan.current={key,at};
    setScanInfo(undefined);
    const profile=tab===1&&scaleProfile(scope);
    const scale=profile?decodeScale(code,profile):null;
    if(scale!==null){
      const matches=scale?snapshot.products.filter(p=>p.attributes?.sku===scale.sku):[];
      const match=matches[0];
      if(!scale||product||ambiguous||matches.length!==1||unitName(match.attributes?.unit)!=='kg'||match.price<=0){
        setError(({uz:'Tarozi kodi yoki artikul noto‘g‘ri',ru:'Проверьте код весов и артикул',en:'Check scale code and SKU'})[lang]);
        return;
      }
      setError('');setQuery('');setScanning(false);prefill(scale);measure(match);return;
    }
    if (ambiguous) {
      setError(({uz:'Kod bir nechta mahsulotga mos',ru:'Код соответствует нескольким товарам',en:'Ambiguous barcode'})[lang]);
      return;
    }
    setError(''); setCatalogPage(0); setCategory(''); setFavoritesOnly(false);
    if (!product) {
      setQuery(code);
      setScanInfo({text:bc[7]+' · '+code,missing:code,at});
      return;
    }
    if(tab===2)setProductFilters({});
    setQuery(tab===1?'':product.barcode);
    const limit=isWeighted(product)?quantity(product.id):Math.floor(quantity(product.id));
    const full=tab===1&&(cart[product.id]||0)>=limit;
    setScanInfo({text:product.name+' · '+(full?bc[25]:money(product.price)),at});
    if(tab===1&&!full) add(product.id);
  }
  const cameraResult = useEffectEvent((code: string) => scanProduct(code));

  useEffect(() => {
    if (!scanning || !video.current || (tab !== 1 && tab !== 2)) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    const element = video.current;
    void import('./hardware').then(({ openScanner }) => {
      if (cancelled) return () => {};
      return openScanner(element, code => {
        if (cancelled) return;
        cameraResult(code);
        setScanning(false);
      }, () => { if (!cancelled) { setError(bc[6]); setScanning(false); } }, camera);
    }).then(cancel => {
      if (cancelled) cancel();
      else {
        stop = cancel;
        const stream=element.srcObject as MediaStream | null;
        const current=stream?.getVideoTracks()[0]?.getSettings().deviceId;
        void navigator.mediaDevices.enumerateDevices().then(devices=>{
          if (!cancelled) setCameras(devices.filter(d=>d.kind==='videoinput' && d.deviceId)
            .map(d=>d.deviceId).sort((a,b)=>camera?a.localeCompare(b):Number(b===current)-Number(a===current)));
        }).catch(()=>undefined);
      }
    }).catch(() => { if (!cancelled) { setError(bc[6]); setScanning(false); } });
    return () => { cancelled = true; stop?.(); };
  }, [scanning,tab,camera,bc]);

  async function mutate(e: FormEvent<HTMLFormElement>, operation: (data: FormData) => PromiseLike<{ error: unknown }>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (form.dataset.submitting === 'true') return;
    form.dataset.submitting = 'true';
    form.setAttribute('aria-busy','true');
    const buttons=Array.from(form.querySelectorAll<HTMLButtonElement>('button:not([type]),button[type="submit"]'));
    const disabled=buttons.map(button=>button.disabled);
    buttons.forEach(button=>{button.disabled=true;});
    setError('');
    try {
      const result = await operation(new FormData(form));
      if (result.error) throw result.error;
      form.reset();
      reload(n => n + 1);
    } catch (err) { setError(tab===8?staffCopy[lang].errors.unknown:(err && typeof err==='object' && 'code' in err && err.code==='23505' && tab===2)?bc[9]:/pending operation mismatch/.test(explain(err))
      ? ({uz:'Natijasi tasdiqlanmagan so‘rov mavjud. Avvalgi ma’lumotlar bilan qayta yuborish uchun sahifani yangilang.',ru:'Есть неподтверждённый запрос. Обновите страницу и повторите исходную операцию.',en:'An operation is unconfirmed. Reload and retry the original details.'})[lang]
      : /network unavailable|fetch|network/i.test(explain(err))
      ? ({uz:'Internet bilan bog‘lanishda xatolik. Ma’lumotlarni o‘zgartirmasdan qayta urinib ko‘ring.',ru:'Ошибка сети. Повторите без изменения данных.',en:'Network error. Retry without changing details.'})[lang]
      : /open shift required/.test(explain(err))
      ? ({uz:'Naqd operatsiya uchun avval kassada smenani oching.',ru:'Откройте кассовую смену для наличной операции.',en:'Open a cashier shift before a cash operation.'})[lang]
      : explain(err)); }
    finally { delete form.dataset.submitting; form.removeAttribute('aria-busy'); buttons.forEach((button,index)=>{button.disabled=disabled[index];}); }
  }

  // Read only after server confirmation. A receipt fetch/driver failure never retries checkout.
  const readConfirmedReceipt=useCallback(async(id:string,entry:QueueEntry,fresh:boolean)=>{
    try{
      const row=await client.from('sales_access').select('id,total,created_at,items,credit,cash,card,operator_id')
        .eq('business_id',business).eq('store_id',store).eq('id',id).single();
      if(!row.data)throw Error();
      let brand=true;
      try{
        if(retail105){
          const result=await client.rpc('receipt_brand',{p_sale:row.data.id});
          if(typeof result.data==='boolean')brand=result.data;
        }else{
          const result=await client.from('subscriptions').select('plan,paid_until,trial_until,trial_started_at').eq('business_id',entry.request.p_business).maybeSingle();
          brand=brandedAt(result.data,row.data.created_at);
        }
      }catch{/* Missing branding metadata must not hide a confirmed receipt. */}
      describe(slip(scope,row.data.id,{brand,change:entry.change}));
      if(fresh&&printNext.current===entry.request.p_request){printNext.current='';printJob.current=row.data.id;}
      setReceiptIssue(undefined);setLabel(null);setReceipt(printable({...row.data,cost:null}));
    }catch{setReceiptIssue({id,kind:'load'})}
  },[client,business,scope,store]);
  const synchronize = useCallback(async (foregroundRequest?:string) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      const transmit = async () => {
        let raw: string | null = null;
        try { raw = localStorage.getItem(outboxKey); } catch { /* IndexedDB queue remains available. */ }
        if (raw) {
          await importLegacySale(scope, raw);
          try { localStorage.removeItem(outboxKey); } catch { /* Imported request is already durable. */ }
        }
        const entries = await listSales(scope);
        setQueue(entries);
        setQueueReady(true);
        if (!navigator.onLine) return;
        let failed = false;
        if (entries.some(sale => sale.status === 'pending')) setSyncState('syncing');
        for (const entry of entries.filter(sale => sale.status === 'pending')) {
          const { data: session } = await client.auth.getSession();
          if (session.session?.user.id !== user) break;
          const { data, error } = await client.rpc(entry.request.p_loyalty_customer?'checkout_loyalty':entry.request.p_customer?'checkout_on_account':'checkout', entry.request);
          if (error) {
            const reason = checkoutConflict(error);
            if (reason === null) { failed = true; break; }
            await saveSale({ ...entry, status: 'conflict', reason });
            continue;
          }
          await saveSale({ ...entry, status: 'confirmed', receiptId: data });
          setConfirmedSale({id:entry.request.p_request,amount:entry.request.p_expected});
          reload(n => n + 1);
          await readConfirmedReceipt(data,entry,foregroundRequest===entry.request.p_request);
        }
        const all = await listSales(scope);
        const old = all.filter(entry => entry.status === 'confirmed').slice(0, -50);
        for (const entry of old) await removeSale(entry);
        setQueue(all.filter(entry => !old.includes(entry)));
        setSyncState(failed ? 'error' : 'idle');
      };
      if (navigator.locks) await navigator.locks.request(outboxKey, transmit);
      else await transmit();
    } catch {
      setSyncState('error');
      setError(({uz:'Sinxronlash amalga oshmadi. Internetni tekshirib, shu savdoni qayta yuboring.',
        ru:'Не удалось синхронизировать продажу. Проверьте соединение и повторите отправку.',
        en:'Sale synchronization failed. Check the connection and retry the same sale.'})[lang]);
    }
    finally { sending.current = false; setBusy(false); }
  }, [client, outboxKey, scope, user, lang,readConfirmedReceipt]);

  useEffect(() => {
    const connected = () => { setOnline(true); void synchronize(); };
    const disconnected = () => setOnline(false);
    window.addEventListener('online', connected);
    window.addEventListener('offline', disconnected);
    void synchronize();
    const timer = window.setInterval(() => void synchronize(), 15000);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', connected);
      window.removeEventListener('offline', disconnected);
    };
  }, [synchronize]);

  const operationsText = {
    uz: ['Sanash', 'Haqiqiy qoldiq', 'Filiallarga kirish', 'Barcha filiallar'],
    ru: ['Инвентаризация', 'Фактический остаток', 'Доступ к филиалам', 'Все филиалы'],
    en: ['Stocktake', 'Counted quantity', 'Branch access', 'All branches'],
  }[lang];
  const cashText = {
    uz: ['Kutilgan naqd pul', 'Tafovut', 'Xarajatlar', 'Summa', 'Tavsif'],
    ru: ['Ожидаемые наличные', 'Расхождение', 'Расходы', 'Сумма', 'Описание'],
    en: ['Expected cash', 'Variance', 'Expenses', 'Amount', 'Description'],
  }[lang];
  const pending = queue.filter(entry => entry.status === 'pending');
  const history = queue.filter(entry => entry.status !== 'pending').slice(-50).reverse();
  const queueText = {
    uz: ['Sinxronlash tarixi', 'Tasdiqlandi', 'Tekshirish kerak', 'Tarmoqda', 'Tarmoq yo‘q', 'Server tasdig‘i kutilmoqda', 'Sinxronlanmoqda', 'Sinxronlashda xatolik', 'Omborda yetarli mahsulot yo‘q', 'Mahsulot narxi o‘zgargan'],
    ru: ['История синхронизации', 'Подтверждено', 'Требуется проверка', 'В сети', 'Нет связи', 'Ожидает подтверждения сервера', 'Синхронизация', 'Ошибка синхронизации', 'Недостаточный остаток', 'Цена товара изменилась'],
    en: ['Synchronization history', 'Confirmed', 'Needs review', 'Online', 'Offline', 'Awaiting server confirmation', 'Synchronizing', 'Sync error', 'Insufficient stock', 'Product price changed'],
  }[lang];

  const [correcting, setCorrecting] = useState<QueueEntry>();
  const corrections = {
    uz: ['Smenani ochish kerak', 'Mijoz qarz limiti oshgan', 'Savatni tiklash', 'Tuzatish bekor qilinsin'],
    ru: ['Нужна открытая смена', 'Превышен кредитный лимит', 'Восстановить корзину', 'Отменить исправление'],
    en: ['An open shift is required', 'Customer credit limit exceeded', 'Restore cart', 'Cancel correction'],
  }[lang];

  function correct(entry: QueueEntry) {
    if (!online || !canCorrectSale(entry) || lines.length || correcting) return;
    if (entry.request.p_lines.some(line => !snapshot.products.some(p => p.id === line.product_id))) return;
    const request = entry.request;
    setCorrecting(entry);
    setCart(Object.fromEntries(request.p_lines.map(line => [line.product_id, line.quantity])));
    policy.reset();setDiscount(request.p_lines.some(line=>line.expected_pricing)?0:request.p_discount); setCard(request.p_card);
    setOnAccount(Boolean(request.p_customer)); setDebtor(request.p_customer ?? ''); setDue(request.p_due ?? '');
    setLoyaltyCustomer(request.p_loyalty_customer ?? ''); setPoints(request.p_points ?? 0);
    setCreditTender(request.p_customer ? request.p_expected - request.p_cash - request.p_card : 0);
    change(1);
  }

  function clearCart() {
    markGeneration.current++;marks.current={};
    policy.reset();
    receive('');setCart({}); setDiscount(0); setCard(0); setOnAccount(false); setDebtor(''); setDue(''); setCreditTender(0);
    setLoyaltyCustomer(''); setPoints(0); setCorrecting(undefined);
  }

  function changeHeldCart(action: 'hold' | 'restore' | 'discard') {
    if (busy || correcting) return;
    setDraftError(false);
    try {
      if (action === 'discard') {
        if (!window.confirm(draftText[2] + '?')) return;
        localStorage.removeItem(heldKey);
        setHeldCart({});
      } else if (action === 'hold' && selected.length) {
        setHeldCart(holdCart(localStorage, heldKey, Object.fromEntries(selected.map(p => [p.id, cart[p.id]]))));
        clearCart();
      } else if (action === 'restore' && !selected.length) {
        const draft = takeHeldCart(localStorage, heldKey, (id, count) =>
          snapshot.products.some(p => p.id === id && (isWeighted(p) || Number.isInteger(count))) && quantity(id) >= count);
        if (!draft) { setDraftError(true); return; }
        clearCart();
        setCart(draft);
        setHeldCart({});
      }
    } catch { setDraftError(true); }
  }

  async function submit() {
    if (shortPaid || checkoutSubmitting.current || busy || !queueReady || !loyaltyReady || !lines.length || total === null || !Number.isSafeInteger(card) || card < 0 || card > total || (onAccount && (!debtor || !due || !total || !Number.isSafeInteger(creditTender) || creditTender<=0 || creditTender+card>total))) return;
    checkoutSubmitting.current = true;
    setBusy(true);
    setError('');
    try {
      const entry: QueueEntry = { scope, created: Date.now(), status: 'pending', request: {
        p_business: business, p_store: store, p_request: crypto.randomUUID(), p_lines: policy.items.map(line=>marks.current[line.product_id]?{...line,marks:marks.current[line.product_id]}:line),
        p_cash: onAccount ? total-card-creditTender : total-card, p_card: card, p_discount: discount+policy.saving, p_expected: total,
        ...(onAccount ? {p_customer:debtor,p_due:due} : spendingPoints ? {p_loyalty_customer:loyaltyCustomer,p_points:points} : {}),
      } };
      if(tender&&entry.request.p_cash>0&&Number.isSafeInteger(Number(tender))&&Number(tender)>=entry.request.p_cash)
        entry.change=Number(tender)-entry.request.p_cash;
      if (correcting) await replaceRejectedSale(correcting, entry);
      else await saveSale(entry);
      printNext.current=navigator.onLine&&!pending.length?entry.request.p_request:'';
      setReceiptIssue(undefined);
      clearCart(); setReceipt(null);
      setQueue(await listSales(scope));
      await synchronize(printNext.current);
    } catch (error) { setError(explain(error)); }
    finally { printNext.current='';checkoutSubmitting.current = false; setBusy(false); }
  }

  const d = dashboardCopy[lang];
  const pages = [...t.slice(0, 6), ...x.slice(0, 3), 'TOVARIX AI', ...management.slice(0, 4), t[28], debtTitle[lang]];
  const access=(id:number)=>toolAccess(id,owner,member?.permissions??[],Boolean(member?.scoped),features?.purchases,features?.suppliers);
  const maySettlePurchase=owner||Boolean(member&&!member.scoped&&['inventory','supplier','customer'].every(permission=>member.permissions.includes(permission)));
  const mayOrder=finance.cost&&(owner||Boolean(member&&['inventory','supplier'].every(permission=>member.permissions.includes(permission))));
  const planText={
    uz:{loading:'Tarif ruxsatlari tekshirilmoqda…',failed:'Tarif ruxsatlarini tekshirib bo‘lmadi. Qayta urinib ko‘ring.',retry:'Qayta urinish',supplier:'Yangi yetkazib beruvchi: START yoki yuqori tarif',staffPurchase:'Xaridni rasmiylashtirish uchun ombor, yetkazib beruvchi va mijoz ruxsatlari hamda barcha filiallar kerak. Do‘kon egasiga murojaat qiling.',staffExpense:'Xarajat kiritish faqat do‘kon egasiga ruxsat etilgan.',ordersDeferred:'Buyurtmalar bo‘limi hali yoqilmagan. Oddiy xaridni quyida rasmiylashtiring.'},
    ru:{loading:'Проверяем возможности тарифа…',failed:'Не удалось проверить тариф. Повторите попытку.',retry:'Повторить',supplier:'Новые поставщики доступны с тарифа START',staffPurchase:'Для оформления закупки нужны права на склад, поставщиков, клиентов и все филиалы. Обратитесь к владельцу.',staffExpense:'Добавлять расходы может только владелец магазина.',ordersDeferred:'Заказы поставщикам пока не включены. Обычную закупку можно оформить ниже.'},
    en:{loading:'Checking plan access…',failed:'Could not check plan access. Try again.',retry:'Retry',supplier:'New suppliers require START or higher',staffPurchase:'Recording purchases needs inventory, supplier and customer permissions and access to all branches. Contact the owner.',staffExpense:'Only the shop owner can add expenses.',ordersDeferred:'Purchase orders are not enabled yet. Record a normal purchase below.'},
  }[lang];
  const directoryText={
    uz:{locations:'Mavjud filiallar',current:'Joriy filial',switch:'Filialni tanlash',add:'Filial qo‘shish',branchName:'Filial nomi',branchHelp:'Bu yerda do‘kon filiallarini boshqarasiz.',team:'Xodimlar ro‘yxati',teamEmpty:'Hozircha xodimlar yo‘q.',teamHint:'Xodim qo‘shish bo‘limida login va ruxsatlar yarating.',supplierEmpty:'Hozircha yetkazib beruvchilar yo‘q.',supplierHint:'Xaridni rasmiylashtirishdan oldin yetkazib beruvchi qo‘shing.',loading:'Ro‘yxat yuklanmoqda…',error:'Ro‘yxatni yuklab bo‘lmadi.',retry:'Qayta urinish'},
    ru:{locations:'Доступные филиалы',current:'Текущий филиал',switch:'Выбрать филиал',add:'Добавить филиал',branchName:'Название филиала',branchHelp:'Здесь вы управляете филиалами магазина.',team:'Список сотрудников',teamEmpty:'Сотрудников пока нет.',teamHint:'Откройте «Добавить сотрудника», чтобы создать логин и назначить права.',supplierEmpty:'Поставщиков пока нет.',supplierHint:'Перед оформлением закупки добавьте поставщика.',loading:'Загрузка списка…',error:'Не удалось загрузить список.',retry:'Повторить'},
    en:{locations:'Available locations',current:'Current location',switch:'Choose location',add:'Add location',branchName:'Location name',branchHelp:'Manage your store locations here.',team:'Employee directory',teamEmpty:'No employees yet.',teamHint:'Open Add employee to create a login and assign permissions.',supplierEmpty:'No suppliers yet.',supplierHint:'Add a supplier before recording a purchase.',loading:'Loading list…',error:'Could not load the list.',retry:'Retry'},
  }[lang];
  const listStatus=(state:'loading'|'ready'|'error')=>state==='loading'?<p role="status">{directoryText.loading}</p>:state==='error'?<div className="workspace-access-notice" role="alert"><p>{directoryText.error}</p><button type="button" onClick={()=>reload(n=>n+1)}>{directoryText.retry}</button></div>:null;
  const planUnavailable=()=>featureError?<div className="workspace-access-notice" role="alert"><p>{planText.failed}</p><button type="button" onClick={()=>setFeatureRetry(n=>n+1)}>{planText.retry}</button></div>:<p className="workspace-access-notice" role="status">{planText.loading}</p>;
  function change(page: number, settingsSection=-1) {
    if(access(page)==='hidden'||!pages[page])return;
    if(page===5)setSettingsEntry(old=>({section:owner?settingsSection:-1,sequence:old.sequence+1}));
    printNext.current='';printJob.current='';
    openScan(undefined);
    setVisited(old=>old.includes(page)?old:[...old,page]);
    setScanInfo(undefined); setLabel(null); setModelProduct(null); setTab(page); if(page!==tab)setQuery(''); setCategory(''); setCatalogPage(0); setScanning(false); setError('');
    window.scrollTo(0, 0);
  }
  const unsafeUpdate=busy||!!receipt||!!selected.length||syncState==='syncing'||!!pending.length||!queueReady;
  const paidActive=Boolean(billing?.paid_until&&Date.parse(billing.paid_until)>Date.now());
  const trialActive=Boolean(billing?.trial_until&&Date.parse(billing.trial_until)>Date.now());
  const expiry=paidActive?billing?.paid_until:billing?.trial_until;
  const activeTab=access(tab)==='hidden'?0:tab;
  const hiddenTab=activeTab!==tab;
  useEffect(()=>{if(hiddenTab){setTab(0);setScanning(false);setModelProduct(null);openScan(undefined);setError('');}},[hiddenTab]);
  const posText = {
    uz: ['Sevimlilar', 'Sevimli mahsulot', 'Mahsulot topilmadi', 'Savdo serverda tasdiqlandi', 'Barcha toifalar', 'Mahsulotni tahrirlash', 'Mahsulot o‘zgargan. Yangilab, qayta urinib ko‘ring.'],
    ru: ['Избранные', 'Избранный товар', 'Товары не найдены', 'Продажа подтверждена сервером', 'Все категории', 'Редактировать товар', 'Товар изменился. Обновите данные и повторите попытку.'],
    en: ['Favorites', 'Favorite product', 'No matching products', 'Sale confirmed by the server', 'All categories', 'Edit product', 'This product changed. Refresh and try again.'],
  }[lang];
  async function exportRows(rows:(number|string|null)[][]) {
    try { await (await import('./spreadsheet')).exportReport(rows,'xlsx'); }
    catch (err) {setError(explain(err));}
  }
  function renderPage(tab:number) {
    return <>
    {tab===0&&activeTab===0&&!unsafeUpdate&&snapshot!==empty&&<ReleaseNews {...{lang,user}}/>}
    {tab===0&&smartPlanning&&owner&&online&&<SmartPlanning key={scope} {...{client,business,store,revision,lang,quantity,notify}} products={snapshot.products}
      draft={extendedRetail&&mayOrder&&access(10)==='open'&&features?.purchases?lines=>{suggest(lines);change(10)}:undefined}/>}
    {tab===0&&owner&&extendedRetail&&<OnboardingProgress {...{client,business,store,revision,lang}} go={change}/>}
    {tab === 0 && <Dashboard lang={lang} days={period} setDays={setPeriod} storeName={branchName} money={money} go={change}
      canSell={access(1) === 'open'} canReview={access(14) === 'open'} limited={true} profile={profile}
      shortcuts={{scan:access(1)==='open'?()=>{change(1);setScanning(true)}:undefined,product:canEdit?()=>{change(2);requestAnimationFrame(()=>Array.from(document.querySelectorAll<HTMLInputElement>('.create-product input')).find(el=>el.getClientRects().length)?.focus())}:undefined,customer:access(6)==='open'?()=>change(6):undefined,ai:access(9)==='open'?()=>change(9):undefined}} data={{
        revenue: periodSales.reduce((sum, s) => sum + s.total, 0),
        profit: finance.profit && periodSales.every(s => s.cost !== null && !s.partial_returns?.length)
          ? periodSales.reduce((sum, s) => sum + s.total - (s.cost ?? 0), 0) : null,
        count: periodSales.length,
        inventoryValue: finance.cost && snapshot.products.every(p => p.cost !== null) ? snapshot.products.reduce((sum, p) => sum + Number(p.cost) * quantity(p.id), 0) : null,
        openingCash: shift ? Number(shift.opening_cash) : null, expenses: cashOverview?.expenses ?? null, currentCash: cashOverview?.cash, critical, days: daily,
        recent: snapshot.sales.slice(0, 4).map(s => ({ id: s.id, date: s.created_at, total: s.total, title: s.sale_returns ? d[24] : d[17], returned: !!s.sale_returns })),
      }} />}
    {tab === 14 && <div className="page-enter">
      <ReceiptSearch active={receiptId} lang={lang} apply={id=>{setReceiptId(id);refreshSaleSearch(n=>n+1);setSaleLimit(50);setSaleResult(undefined);setSaleLookupIssue(undefined);setError('');}}/>
      <Filters kind="sales" lang={lang} value={saleFilters} apply={filters=>{setSaleLimit(50);setSaleFilters(filters);setSaleResult(undefined);setSaleLookupIssue(undefined);setError('');}}/>
      {salesActive&&!filteredSales&&!error&&!exactLookupFailed&&<div className="loading-skeleton"/>}
      {exactLookupFailed&&<p role="alert" className="receipt-search-error">{receiptSearchCopy[lang].failed}</p>}
      <button type="button" disabled={!!receiptId&&!filteredSales} onClick={async()=>{
        try {
          const rows=receiptId?await lookupExactReceipt<Sale>(client,business,store,receiptId,saleFilters,'export'):await collectByKey<Sale>(after=>{
            let request=client.from('sales_access').select('id,created_at,total,cash,card,credit,sale_returns(sale_id),partial_returns(total)')
              .eq('business_id',business).eq('store_id',store).order('id').limit(500);
            if(after) request=request.gt('id',after);
            return request.overrideTypes<Sale[],{merge:false}>();
          },row=>row.id);
          await exportRows([['ID','UTC','Gross UZS','Returns UZS','Net UZS'],...rows.filter(row=>saleMatch(row,saleFilters)).map(s=>{
            const full=Array.isArray(s.sale_returns)?s.sale_returns.length>0:!!s.sale_returns;
            const returns=full?s.total:(s.partial_returns??[]).reduce((sum,r)=>sum+Number(r.total),0);
            return [s.id,s.created_at,s.total,returns,s.total-returns];
          })]);
        } catch(err) {setError(receiptId?receiptSearchCopy[lang].failed:explain(err));}
      }}>XLSX · {t[28]}</button>
      {salesShown.map(s => <article key={s.id}><span>{new Date(s.created_at).toLocaleString(lang,{timeZone:'Asia/Tashkent'})} · {money(s.total)}
        {s.sale_returns && ' · ' + lifecycle[4]}</span>
        <ReceiptIdCopy value={s.id} lang={lang}/>
        <button onClick={() => void reprint(s)}>{t[21]}</button>
        {s.credit&&<CreditReturns {...{client,business,user,lang}} sale={s.id} items={s.items} returned={s.partial_returns??[]} completed={!!s.sale_returns} done={()=>reload(n=>n+1)}/>}
        {!s.credit && !s.sale_returns && s.items.some(item => item.partial_returnable === true) && <details>
          <summary>{lang === 'ru' ? 'Частичный возврат' : lang === 'uz' ? 'Qisman qaytarish' : 'Partial return'}</summary>
          {s.items.filter(item => item.partial_returnable === true).map(item => {
            const returned = (s.partial_returns ?? []).filter(r => r.product_id === item.product_id).reduce((sum, r) => sum + Number(r.quantity), 0);
            const maximum = Math.round((item.quantity - returned) * 1000) / 1000;
            const requestKey = 'tovarix.cash-return.'+scope+'.'+s.id+'.'+item.product_id;
            const draft=operationDraft<{quantity:number;reason:string}>(requestKey);
            return maximum > 0 && <form key={item.product_id+':'+maximum} onSubmit={e => {
              void mutate(e, async data => {
                const payload={quantity:Number(data.get('quantity')),reason:String(data.get('reason'))};
                const request=operationIntent(requestKey,payload);
                const result=await client.rpc('partial_return', {
                  p_business:business,p_sale:s.id,p_request:request,p_product:item.product_id,
                  p_quantity:payload.quantity,p_reason:payload.reason,
                });
                resolveIntent(requestKey,result.error);
                return result;
              });
            }}>
              <b>{item.name}</b>
              <input name="quantity" type="number" min={item.weighted ? '0.001' : '1'} step={item.weighted ? '0.001' : '1'}
                max={maximum} defaultValue={draft?.quantity} readOnly={!!draft} required aria-label={x[5]} />
              <input name="reason" defaultValue={draft?.reason} readOnly={!!draft} required maxLength={500} aria-label={t[33]} />
              <button formNoValidate={!!draft}>{draft?t[20]:t[12]}</button>
            </form>;

          })}
        </details>}
        {!s.credit && !s.sale_returns && !s.partial_returns?.length && <details><summary>{lifecycle[3]}</summary>
          <form onSubmit={e => void mutate(e, data => client.rpc('return_sale', {
            p_business: business, p_sale: s.id, p_reason: data.get('reason'),
          }))}>
            <input name="reason" required maxLength={500} placeholder={t[33]} aria-label={t[33]} /><button>{lifecycle[3]}</button>
          </form>
        </details>}
      </article>)}
      {salesActive&&filteredSales&&filteredSales.length>saleLimit&&<button onClick={()=>setSaleLimit(n=>n+50)}>{saleLimit} / {filteredSales.length} · +50</button>}
      {(salesActive?filteredSales?.length===0:!snapshot.sales.length)&&<p className="empty-state">{receiptId?receiptSearchCopy[lang].empty:({uz:'Savdo topilmadi',ru:'Продажи не найдены',en:'No sales found'}[lang])}</p>}
    </div>}
    {(tab === 1 || tab === 2 || tab === 3) && <>
      {tab === 1 && <form key={scope+':'+(shift?.id??'new-shift')} onSubmit={e => void mutate(e, data => {
        const raw=String(data.get('cash')??'').trim(),cash=Number(raw);
        if(!/^\d+$/.test(raw)||!Number.isSafeInteger(cash)||cash<0||pending.length>0)return Promise.resolve({error:new Error({uz:'Naqd summani va navbatni tekshiring.',ru:'Проверьте сумму наличных и очередь продаж.',en:'Check the cash amount and sale queue.'}[lang])});
        return client.rpc('change_shift',{p_business:business,p_store:store,p_cash:cash,p_close:!!shift});
      })}>
        <input ref={shiftCashInput} name="cash" type="number" min="0" max={Number.MAX_SAFE_INTEGER} step="1" required placeholder={lifecycle[2]} aria-label={lifecycle[2]} />
        <button disabled={pending.length > 0}>{shift ? lifecycle[1] : lifecycle[0]}</button>
        <ShiftCashCount lang={lang} disabled={busy} onApply={amount=>{if(shiftCashInput.current)shiftCashInput.current.value=String(amount)}}/>
      </form>}
      {tab === 1 && shiftSummary && <article>
        <strong>{{uz:'Oxirgi yopilgan smena',ru:'Последняя закрытая смена',en:'Last closed shift'}[lang]}</strong>
        <span>{cashText[0]} · {shiftSummary.expected_cash==null?'—':money(shiftSummary.expected_cash)}</span>
        <span>{lifecycle[2]} · {shiftSummary.closing_cash==null?'—':money(shiftSummary.closing_cash)}</span>
        <span>{cashText[1]} · {shiftSummary.cash_variance==null?'—':money(shiftSummary.cash_variance)}</span>
      </article>}
      {tab === 2 && <div className="controls">
        <Filters kind="products" lang={lang} categories={categories} value={productFilters} apply={f=>{setProductFilters(f);setCatalogPage(0);setQuery('');}}/>
        <button onClick={async () => {
          try {
            const products=await collectByKey<Product>(last=>{
              let request=client.from('catalog_access').select('id,name,barcode,price,cost,attributes')
                .eq('business_id',business).order('id').limit(500);
              if(last)request=request.gt('id',last);
              return request;
            },row=>row.id);
            const term=query.trim().toLocaleLowerCase();
            const stock=await collectByKey<Stock>(last=>{
              let request=client.from('stock').select('product_id,quantity').eq('business_id',business).eq('store_id',store).order('product_id').limit(500);
              if(last)request=request.gt('product_id',last);
              return request;
            },r=>r.product_id);
            const levels=new Map(stock.map(r=>[r.product_id,r.quantity]));
            await (await import('./spreadsheet')).exportCatalog(products.filter(product=>
              productMatch(product,levels.get(product.id)??0,productFilters)&&(!term||(product.name+' '+product.barcode).toLocaleLowerCase().includes(term)))
              .map(p=>({...p,stock:levels.get(p.id)??0,attributes:{...p.attributes,unit:unitName(p.attributes?.unit)}})));
          }
          catch (err) { setError(explain(err)); }
        }}>{lifecycle[7]}</button>
        {owner&&!policies&&<small className="notice">{{uz:'Aksiyalar va chegirmalar · Hozircha yoqilmagan',ru:'Акции и скидки · Функция пока не включена',en:'Promotions and discounts · Feature not enabled yet'}[lang]}</small>}
        {owner&&retail?.prices&&finance.cost&&<RetailPrices items={snapshot.products} {...{client,business,lang}} done={()=>reload(n=>n+1)}/>}
        {finance.cost && (owner || member?.permissions.includes('catalog')) && <CatalogImport existing={snapshot.products.map(p=>p.barcode)} write={retail105?!!retail?.import:extendedRetail} prices={retail105?!!retail?.prices:extendedRetail} {...{ client, business, user, store, lang }} done={()=>reload(n=>n+1)} />}
      </div>}
      {tab===1&&!query&&!activeCategory&&!favoritesOnly&&popular.length>0&&<details className="frequent-products">
        <summary>{{uz:'Ko‘p sotilganlar',ru:'Часто продаваемые',en:'Frequently sold'}[lang]} · {{uz:'Oxirgi cheklar',ru:'Последние чеки',en:'Recent receipts'}[lang]} ({snapshot.sales.length})</summary>
        <div className="controls">{popular.filter(([id])=>snapshot.products.some(p=>p.id===id)).slice(0,8).map(([id,n])=>{
          const p=snapshot.products.find(item=>item.id===id)!;
          return <button type="button" key={id} disabled={busy||(cart[id]||0)>=(isWeighted(p)?quantity(id):Math.floor(quantity(id)))} onClick={()=>add(id)}>{p.name} · {n}</button>
        })}</div>
      </details>}
      {smartAI&&tab===2&&activeTab===2&&canEdit&&!productDraft.name&&!barcode&&<ScanReview autoOpen={scanTarget===tab} key={scope} client={client} business={business} products={snapshot.products} lang={lang} onProduct={p=>{
        draftProduct({...productDraft,name:p.name,unit:p.unit});
        setBarcode(p.barcode);setFormat(detectedFormat(p.barcode));
        for(const k of ['brand','category'] as const){
          const field=productForm.current?.elements.namedItem(k);
          if(field instanceof HTMLInputElement)field.value=p[k];
        }
        const extra=productForm.current?.querySelector<HTMLDetailsElement>('details:not(.smart-price)');
        if(extra)extra.open=true;
        productForm.current?.scrollIntoView({block:'center'});
      }}/>}
      {tab === 2 && canEdit && <form ref={productForm} className="create-product" onSubmit={e => {
        const code=barcode.trim();
        const match=findCode(code);
        if(!validCode(code,format) || match.product || match.ambiguous) {
          e.preventDefault();setError(!validCode(code,format)?bc[10]:bc[9]); return;
        }
        void mutate(e, data => client.from('products').insert({
        business_id: business, name: String(data.get('name')).trim(), barcode: barcode.trim(),
        price: Number(data.get('price')), cost: Number(data.get('cost')),
        attributes: Object.fromEntries([...attributeKeys,'sku','minimum','description','brand'].map(key => [key, String(data.get(key) ?? '').trim()]).filter(([, value]) => value)),
      }).then(result => { if (!result.error) {draftProduct({name:'',unit:'dona',price:'',cost:''});setBarcode('');setFormat('code128');setScanInfo(undefined);} return result; }));}}>
        <input value={productDraft.name} onChange={e=>draftProduct({...productDraft,name:e.target.value})} name="name" required maxLength={200} placeholder={t[8]} aria-label={t[8]} />
        <input name="barcode" required maxLength={128} placeholder={t[9]} aria-label={t[9]} value={barcode} onChange={e => setBarcode(e.target.value)} />
        <select aria-label={bc[20]} value={format} onChange={e=>setFormat(e.target.value as Format)}>
          {formats.map(f=><option key={f} value={f}>{formatNames[f]}</option>)}
        </select>
        {format==='code128'?<button type="button" disabled={!!barcode.trim()} onClick={()=>{
          const code=internalBarcode();
          if(findCode(code).product) {setError(bc[9]);return;}
          setBarcode(code);setScanInfo({text:bc[4]+' · '+code,at:performance.now()});
        }}>{t[39]}</button>:<small>{bc[29]}</small>}
        <label>{attributeNames[lang][6]}<select name="unit" value={productDraft.unit} onChange={e=>draftProduct({...productDraft,unit:e.target.value})}>{unitChoices.map(u=><option key={u} value={u}>{unitLabel(u,lang)}</option>)}</select></label>
        {preset!=='other'&&<div className="controls">{presetUnits(preset).map(u=><button key={u} type="button" aria-pressed={u===productDraft.unit} onClick={()=>draftProduct({...productDraft,unit:u})}>{unitLabel(u,lang)}</button>)}</div>}
        {!fractionalUnits&&productDraft.unit!=='kg'&&units.some(u=>u.id===productDraft.unit&&u.digits)&&<small>{{uz:'Faqat butun miqdor',ru:'Пока только целое количество',en:'Whole quantities only'}[lang]}</small>}
        <label>{t[10]} / {unitLabel(productDraft.unit,lang)}<input value={productDraft.price} onChange={e=>draftProduct({...productDraft,price:e.target.value})} name="price" type="number" min="0" max="1000000000000" required placeholder={t[10]} aria-label={t[10]} /></label>
        <input value={productDraft.cost} onChange={e=>draftProduct({...productDraft,cost:e.target.value})} name="cost" type="number" min="0" max="1000000000000" required placeholder={t[11]} aria-label={t[11]} />
        <Markup unit={productDraft.unit} price={Number(productDraft.price)} cost={Number(productDraft.cost)} lang={lang} apply={price=>draftProduct({...productDraft,price:String(price)})}/>
        {productDraft.name&&<output>{productDraft.name} · {money(Number(productDraft.price))} / {unitLabel(productDraft.unit,lang)}</output>}
        <details><summary>{t[8]} · +</summary><div className="controls"><label>SKU<input name="sku" maxLength={64}/></label><label>{minimumLabel}<input name="minimum" type="number" min="0" max="999999999" step="0.001"/></label>
        <label>{{uz:'Brend',ru:'Бренд',en:'Brand'}[lang]}<input name="brand" maxLength={120}/></label>
        <label>{{uz:'Tavsif',ru:'Описание',en:'Description'}[lang]}<textarea name="description" maxLength={300}/></label>
        {attributeKeys.map((key, i) =>key==='unit'?null:
          <label key={key}>{attributeNames[lang][i]} <input name={key} maxLength={120} type={key === 'expiry' ? 'date' : 'text'} /></label>
        )}</div></details>
        <button>{t[12]}</button>
      </form>}
      {tab===3&&inventoryAccess&&<InventoryReplenishment key={scope} products={snapshot.products} stock={snapshot.stock}
        loaded={snapshot!==empty} {...{lang,online}} onOpen={id=>{
          const item=snapshot.products.find(p=>p.id===id);
          if(!item)return;
          const stockTerm=item.barcode||item.name;
          const needle=searchKey(stockTerm.trim());
          const targetIndex=snapshot.products.filter(p=>searchKey([p.name,p.barcode,p.alias,p.attributes?.category,p.attributes?.sku].join(' ')).includes(needle)).findIndex(p=>p.id===id);
          setLowOnly(false);setCategory('');setQuery(stockTerm);setCatalogPage(Math.max(0,Math.floor(targetIndex/30)));
          requestAnimationFrame(()=>requestAnimationFrame(()=>{
            const row=Array.from(document.querySelectorAll<HTMLElement>('[data-screen="3"]:not([hidden]) [data-stock-product]')).find(el=>el.dataset.stockProduct===id);
            if(row){row.focus({preventScroll:true});row.scrollIntoView({block:'start'});}
          }));
        }}/>}
      <div className="search-field"><Search size={18} /><input placeholder={t[8] + ' / ' + t[9]} aria-label={t[8] + ' / ' + t[9]} value={query}
        onChange={e => { setQuery(e.target.value); setScanInfo(undefined); setCatalogPage(0); }} onKeyDown={e => {
          if (e.key !== 'Enter' || e.repeat || e.nativeEvent.isComposing || tab === 3) return;
          e.preventDefault();scanProduct(e.currentTarget.value);e.currentTarget.select();
        }} />
        {(tab === 1 || (tab === 2 && (owner || member?.permissions.includes('catalog')))) && <button onClick={() => { setCamera(''); setCameras([]); setScanning(!scanning); }} aria-pressed={scanning}><Barcode size={19} />{t[31]}</button>}
      </div>
      {tab!==3&&<label className="scan-delay">{bc[5]} <select value={scanDelay} onChange={e=>setScanDelay(Number(e.target.value))}>
        {[0,250,500,1000,2000].map(ms=><option key={ms} value={ms}>{ms} ms</option>)}</select></label>}
      {tab!==3 && tab===activeTab && scanInfo && <div role="status" key={scanInfo.at} className="scan-feedback">
        {scanInfo.text}
        {scanInfo.missing&&canEdit&&access(2)!=='hidden'&&<button type="button" onClick={()=>{
          const code=scanInfo.missing!;
          if (barcode && barcode!==code && !window.confirm(bc[8]+' · '+code+'?')) return;
          change(2);setQuery('');setBarcode(code);setFormat(detectedFormat(code));
          requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.create-product input[name=name]')?.focus());
        }}>{bc[8]}</button>}
      </div>}
      {scanning && tab===activeTab && cameras.length>1 &&
        <button type="button" onClick={()=>setCamera(cameras[(cameras.indexOf(camera||cameras[0])+1)%cameras.length])}>
          {{uz:'Kamerani almashtirish',ru:'Сменить камеру',en:'Switch camera'}[lang]}
        </button>}
      {scanning && tab===activeTab && (tab===1 || tab===2) && <div className="scan-frame"><video ref={video} autoPlay muted playsInline /></div>}
      {tab===3&&smart?.expiry&&<Expiry key={scope} lots={smart.lots} history={smart.history} lang={lang} discard={owner?async l=>{await writeOff(client,business,store,scope,l);reload(n=>n+1)}:undefined}/>}
      {tab === 3 && categories.length>0 && <select aria-label={attributeNames[lang][7]} value={activeCategory}
        onChange={event=>{setCategory(event.target.value);setCatalogPage(0);}}>
        <option value="">{posText[4]}</option>{categories.map(name=><option key={name}>{name}</option>)}
      </select>}
      {tab===2&&batch.length>0&&<div className="code-batch">
        <b>{bc[28]} · {batch.length}/100</b>
        {barcodeRegistry && canEdit && <button disabled={generating||batch.every(p=>p.alias)} onClick={()=>void generate(batch)}>{generating?bc[30]:bc[3]}</button>}
        <button onClick={()=>makeLabel(batch)}>{bc[2]}</button>
        <button aria-label={bc[15]} onClick={()=>setPicked([])}>×</button>
      </div>}
      {tab === 3 && !extendedRetail && <p className="notice">
        {{uz:'Kirim uchun Xaridlar bo‘limidan foydalaning. Yangi tuzatish va ko‘chirish hozircha yoqilmagan.',
          ru:'Приход доступен через закупки. Новые корректировки и перемещения пока не включены.',
          en:'Receive goods through Purchases. New adjustments and transfers are not enabled yet.'}[lang]}
      </p>}
      {tab === 3 && <button onClick={()=>void exportRows([[t[8],t[9],attributeNames[lang][7],t[13],minimumLabel,t[10],...(finance.cost?[t[11]]:[])],
        ...matchingProducts.map(p=>[p.name,p.barcode,p.attributes?.category??'',quantity(p.id),stockFloor(p.attributes?.minimum),p.price,...(finance.cost?[p.cost]:[])])])}>XLSX · {t[3]}</button>}
      {tab === 3 && <button type="button" className="stock-filter" aria-pressed={lowOnly}
        onClick={() => { setLowOnly(!lowOnly); setCatalogPage(0); }}>{d[10]} · {critical.length}</button>}
      {tab === 1 && <div className="controls pos-shortcuts"><button type="button" aria-pressed={favoritesOnly}
        onClick={() => { setFavoritesOnly(!favoritesOnly); setCatalogPage(0); }}><Star size={16} />{posText[0]}</button>
        {categories.length > 0 && <select aria-label={attributeNames[lang][7]} value={activeCategory}
          onChange={e => { setCategory(e.target.value); setCatalogPage(0); }}>
          <option value="">{posText[4]}</option>{categories.map(value => <option key={value}>{value}</option>)}
        </select>}
      </div>}
      <div className={tab === 1 ? 'pos' : ''}><div>
        {matchingProducts.length === 0 && <p className="pos-empty">{posText[2]}</p>}
        {matchingProducts.slice(shownCatalogPage * 30, (shownCatalogPage + 1) * 30).map(p => <article className={tab === 1 ? 'product-row' : 'inventory-card'} key={p.id} data-stock-product={tab===3?p.id:undefined} tabIndex={tab===3?-1:undefined}>
          <span className="product-icon blue"><Package size={20} /></span>
          <div className="product-name">{tab===2&&productModels?<button type="button" className="product-detail-toggle" aria-expanded={modelProduct===p.id} onClick={()=>setModelProduct(v=>v===p.id?null:p.id)}><span className="product-detail-name">{p.name}</span><small>3D</small></button>:<b>{p.name}</b>}{tab === 2 && <small>{attributeKeys.map((key, i) => key !== 'unit' && p.attributes?.[key] ? attributeNames[lang][i] + ': ' + p.attributes[key] : '').filter(Boolean).join(' · ')}</small>}<small>{p.barcode} · <span className={quantity(p.id) <= stockFloor(p.attributes?.minimum) ? "stock-low" : "stock-ok"}>{t[13]} {quantity(p.id)}</span>{tab === 3 && quantity(p.id) <= stockFloor(p.attributes?.minimum) && ' · ' + lifecycle[5]}</small></div><strong>{money(p.price)}<small> / {unitLabel(p.attributes?.unit,lang)}</small></strong>
          {tab === 1 && <div className="pos-item-actions"><button type="button" className="icon-button" aria-label={posText[1] + ': ' + p.name}
            aria-pressed={favorites.includes(p.id)} onClick={() => toggleFavorite(p.id)}><Star size={17} /></button>
            <button type="button" className="icon-button add-product" aria-label={'+' + p.name} disabled={(cart[p.id] || 0) >= (isWeighted(p) ? quantity(p.id) : Math.floor(quantity(p.id)))} onClick={() => add(p.id)}><Plus size={17} /></button></div>}
          {tab===2&&productModels&&modelProduct===p.id&&<ScreenRecovery lang={lang} resetKey={scope+':model:'+p.id} onClose={()=>setModelProduct(null)}><Suspense fallback={<ScreenLoading lang={lang} section="model"/>}><ProductModelPanel key={scope+':'+p.id} {...{client,business,lang,online}} product={p.id} name={p.name} barcode={p.barcode}/></Suspense></ScreenRecovery>}
          {tab===2&&owner&&policies&&<PolicyEditor product={p} {...{client,business,store,lang}}/>}
          {tab===2&&<>
            <label className="code-select"><input type="checkbox" aria-label={bc[2]+' · '+p.name}
              checked={picked.includes(p.id)} disabled={batch.length>=100&&!picked.includes(p.id)}
              onChange={e=>setPicked(e.target.checked?[...picked,p.id]:picked.filter(id=>id!==p.id))}/></label>
            <button className="label-action" onClick={()=>makeLabel([p])}>{t[41]}</button>
            {p.alias&&<small>{bc[4]} · {p.alias}</small>}
            {barcodeRegistry&&canEdit&&<button disabled={generating} onClick={()=>void generate([p],p.alias??null)}>
              {generating?bc[30]:p.alias?bc[23]:t[39]+' · Code 128'}
            </button>}
          </>}
          {tab===2&&canEdit&&<button type="button" onClick={()=>{
            if((productDraft.name||barcode)&&!confirm({uz:'Qoralamani almashtirish?',ru:'Заменить черновик?',en:'Replace draft?'}[lang]))return;
            productForm.current?.reset();setBarcode('');setFormat('code128');
            const u=unitName(p.attributes?.unit);
            draftProduct({name:p.name,unit:u,price:String(p.price),cost:p.cost==null?'':String(p.cost)});
            for(const field of ['category','size','color','minimum','description']){
              const el=productForm.current?.elements.namedItem(field);
              if(el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement)el.value=p.attributes?.[field]??'';
            }
            productForm.current?.scrollIntoView({block:'center'});
          }}>{{uz:'Nusxa yaratish',ru:'Создать копию',en:'Duplicate'}[lang]}</button>}
          {tab === 2 && (owner || member?.permissions.includes('catalog')) && <details className="catalog-edit">
            <summary>{posText[5]}</summary>
            <form key={JSON.stringify([p.name, p.barcode, p.price, p.attributes?.category])} onSubmit={e => void mutate(e, async data => {
              const attributes = { ...p.attributes };
              const value = String(data.get('category')).trim();
              attributes.minimum=String(data.get('minimum'));
              const sku=String(data.get('sku')).trim();
              if(sku)attributes.sku=sku;else delete attributes.sku;
              if (value) attributes.category = value;
              else delete attributes.category;
              const nextCode=String(data.get('barcode')).trim();
              if(nextCode!==p.barcode) {
                const match=findCode(nextCode);
                if(match.product||match.ambiguous) return {error:new Error(bc[9])};
                if(!validCode(nextCode,'code128') || !window.confirm(p.barcode+' → '+nextCode+'?')) return {error:new Error(bc[26])};
              }
              const edited = await client.from('products').update({ name: String(data.get('name')).trim(),
                barcode: String(data.get('barcode')).trim(), price: Number(data.get('price')), attributes })
                .eq('business_id', business).eq('id', p.id).eq('name', p.name).eq('barcode', p.barcode).eq('price', p.price)
                .eq('attributes', JSON.stringify(p.attributes ?? {})).select('id').maybeSingle();
              return { error: edited.error ?? (edited.data ? null : new Error(posText[6])) };
            })}>
              <label>{t[8]}<input name="name" defaultValue={p.name} maxLength={200} required /></label>
              <label>{t[9]}<input name="barcode" defaultValue={p.barcode} maxLength={128} required /></label>
              <small>{attributeNames[lang][6]} · {unitLabel(p.attributes?.unit,lang)} · {{uz:"O‘zgarmaydi",ru:"Изменение заблокировано",en:"Locked"}[lang]}</small><EditPrice label={t[10]} lang={lang} price={p.price} unit={p.attributes?.unit} cost={finance.cost?p.cost:null}/>
              <label>{minimumLabel}<input name="minimum" type="number" min="0" max="999999999" step="0.001" required defaultValue={stockFloor(p.attributes?.minimum)} /></label>
              <label>SKU<input name="sku" defaultValue={p.attributes?.sku??""} maxLength={64}/></label>
              <label>{attributeNames[lang][7]}<input name="category" defaultValue={p.attributes?.category ?? ''} maxLength={120} /></label>
              <button>{t[12]}</button>
            </form>
          </details>}
          {tab === 3 && <div className="stock-detail"><small>{minimumLabel} · {stockFloor(p.attributes?.minimum)}</small>
            {finance.cost && p.cost!==null && <small>{t[11]} · {money(p.cost)}</small>}
            {canAudit && <Activity {...{client,business,lang,store}} product={p.id}/>}
          </div>}
          {tab === 3 && extendedRetail && <form onSubmit={e => void mutate(e, async data => {
            const key='tovarix.stock-adjust.'+scope+'.'+p.id;
            const args={p_business:business,p_store:store,p_product:p.id,p_delta:Number(data.get('delta')),p_reason:String(data.get('reason')).trim()};
            const result=await client.rpc('adjust_stock_once',{...args,p_request:operationIntent(key,args)});
            resolveIntent(key,result.error);
            return result;
          })}>
            <input name="delta" type="number" step="0.001" required placeholder={t[32]} aria-label={t[32]}
              defaultValue={operationDraft<{p_delta:number}>('tovarix.stock-adjust.'+scope+'.'+p.id)?.p_delta}/>
            <select aria-label={{uz:'Hisobdan chiqarish',ru:'Списание',en:'Write-off'}[lang]} defaultValue="" onChange={e=>{
              const reason=e.currentTarget.form?.elements.namedItem('reason');
              if(reason instanceof HTMLInputElement)reason.value=e.target.value;
            }}>
              <option value="">{t[33]}</option>
              {({uz:['Buzilish','Shikastlanish','Muddati o‘tgan','Nuqson','Yo‘qotish','Shaxsiy foydalanish','Boshqa'],ru:['Порча','Повреждение','Истечение срока','Брак','Потеря','Собственное использование','Другое'],en:['Spoilage','Damage','Expired','Defect','Loss','Own use','Other']}[lang]).map(v=><option key={v}>{v}</option>)}
            </select><input name="reason" maxLength={500} required placeholder={t[33]} aria-label={t[33]}
              defaultValue={operationDraft<{p_reason:string}>('tovarix.stock-adjust.'+scope+'.'+p.id)?.p_reason}/>
            <button>{t[12]}</button>
          </form>}
          {tab === 3 && inventoryAccess && (extendedRetail||smart?.expiry) && <InventoryLots key={scope+p.id} smart={smart?.expiry} {...{client,business,store,user,lang}} product={p.id} done={()=>reload(n=>n+1)}/>}
          {tab === 3 && inventoryAccess && extendedRetail && (() => {
            const key = 'tovarix.stock-count.' + scope + '.' + p.id;
            const draft = operationDraft<{ p_expected: number; p_count: number; p_reason: string }>(key);
            return <details className="count-stock"><summary>{operationsText[0]}</summary>
              <form key={draft?.p_expected ?? quantity(p.id)} onSubmit={e => void mutate(e, async data => {
                const count = draft ?? { p_expected: quantity(p.id), p_count: Number(data.get('count')), p_reason: String(data.get('reason')).trim() };
                const args = { p_business: business, p_store: store, p_product: p.id,
                  p_expected: count.p_expected, p_count: count.p_count, p_reason: count.p_reason };
                const result = await client.rpc('count_stock_once', { ...args, p_request: operationIntent(key, args) });
                resolveIntent(key, result.error);
                return result;
              })}>
                <input name="count" type="number" min="0" step="0.001" required aria-label={operationsText[1]} defaultValue={draft?.p_count} readOnly={!!draft} />
                <input name="reason" maxLength={400} required aria-label={t[33]} defaultValue={draft?.p_reason} readOnly={!!draft} />
                <button formNoValidate={!!draft}>{draft ? t[20] : t[12]}</button>
              </form>
            </details>;
          })()}
          {tab === 3 && extendedRetail && stores.some(s => s.id !== store) && <form onSubmit={e => void mutate(e, async data => {
            const key='tovarix.stock-transfer.'+scope+'.'+p.id;
            const args={p_business:business,p_from:store,p_to:data.get('to'),p_product:p.id,p_quantity:Number(data.get('quantity'))};
            const result=await client.rpc('transfer_stock_once',{...args,p_request:operationIntent(key,args)});
            resolveIntent(key,result.error);
            return result;
          })}>
            <select name="to" aria-label={x[4]}>{stores.filter(s => s.id !== store).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <input name="quantity" type="number" step="0.001" min="0.001" required placeholder={x[5]} aria-label={x[5]} />
            <button>{x[4]}</button>
          </form>}
        </article>)}
        {lastCatalogPage > 0 && <div className="controls">
          <button disabled={!shownCatalogPage} onClick={() => setCatalogPage(shownCatalogPage - 1)} aria-label={({uz:'Oldingi sahifa',ru:'Предыдущая страница',en:'Previous page'})[lang]}>‹</button>
          <span aria-live="polite">{shownCatalogPage + 1} / {lastCatalogPage + 1}</span>
          <button disabled={shownCatalogPage === lastCatalogPage} onClick={() => setCatalogPage(shownCatalogPage + 1)} aria-label={({uz:'Keyingi sahifa',ru:'Следующая страница',en:'Next page'})[lang]}>›</button>
        </div>}
      </div>
      {tab === 1 && <section className="cart-panel" ref={cartPanel} tabIndex={-1}><div className="panel-heading"><div><span className="panel-icon blue"><ShoppingCart size={17} /></span><h2>{t[14]}</h2></div></div>
        {!selected.length && <p className="empty-state">{{uz:'Savat bo‘sh',ru:'Корзина пуста',en:'Cart is empty'}[lang]}</p>}
        {selected.map(p => <div className="cart-line" key={p.id}><span key={cart[p.id]}>{p.name} · {money(p.price)} / {unitLabel(p.attributes?.unit,lang)}</span>
          <div className="count-controls"><button type="button" aria-label={'− '+p.name} onClick={()=>setCart(old=>({...old,[p.id]:isWeighted(p)?0:Math.max(0,old[p.id]-1)}))}>{isWeighted(p)?'×':'−'}</button>
          <input aria-label={p.name + ' · ' + x[5]} type="number" min="0" max={quantity(p.id)} step={isWeighted(p) ? '0.001' : '1'}
            value={cart[p.id]} onChange={e => {
              const requested = Number(e.target.value);
              const value = isWeighted(p) ? Math.round(requested * 1000) / 1000 : requested;
              if(!Number.isFinite(value)||(!isWeighted(p)&&!Number.isInteger(value)))return;
              setCart(old => ({ ...old, [p.id]: Math.max(0, Math.min(isWeighted(p) ? quantity(p.id) : Math.floor(quantity(p.id)), value)) }));
            }} /><button type="button" aria-label={'＋ '+p.name} disabled={cart[p.id]>=(isWeighted(p)?quantity(p.id):Math.floor(quantity(p.id)))} onClick={()=>add(p.id)}>+</button></div></div>)}
        <div className="controls">
          {Object.keys(heldCart).length ? <>
            <button type="button" disabled={busy || !!correcting || !!selected.length} onClick={() => changeHeldCart('restore')}>{draftText[1]}</button>
            <button type="button" disabled={busy || !!correcting} onClick={() => changeHeldCart('discard')}>{draftText[2]}</button>
          </> : <button type="button" disabled={busy || !!correcting || !selected.length} title={draftText[4]} onClick={() => changeHeldCart('hold')}>{draftText[0]}</button>}
        </div>
        {draftError && <p role="alert">{draftText[3]}</p>}
        <div className="payment-choice">
          <button type="button" aria-pressed={!onAccount&&card===0} onClick={() => {setCard(0);setOnAccount(false);}}><Wallet size={16} />{t[16]}</button>
          <button type="button" aria-pressed={!onAccount&&total !== null && total > 0 && card === total}
            disabled={!total} onClick={() => {setOnAccount(false);setCard(total??0);}}><CreditCard size={16} />{lang === 'ru' ? 'Карта' : lang === 'uz' ? 'Karta' : 'Card'}</button>
          {checkoutCustomers.length>0&&<button type="button" aria-pressed={onAccount} onClick={()=>{setOnAccount(true);setCard(0);setCreditTender(total??0);}}>{creditLabel}</button>}
        </div>
        {onAccount&&<div className="controls">
          <label>{({uz:'Qarz miqdori',ru:'Сумма в долг',en:'Credit amount'})[lang]}<input type="number" min="1" step="1" max={total??0}
            value={creditTender} onChange={e=>setCreditTender(Number(e.target.value))}/></label>
          <select value={debtor} onChange={e=>setDebtor(e.target.value)} aria-label={x[0]}>
            <option value="">—</option>{checkoutCustomers.map(contact=><option value={contact.id} key={contact.id}>{contact.name}</option>)}
          </select>
          <input type="date" value={due} onChange={e=>setDue(e.target.value)} aria-label={({uz:'To‘lov muddati',ru:'Срок оплаты',en:'Due date'})[lang]}/>
        </div>}
        {!onAccount && (loyalty?.enabled || loyaltyCustomer) && <div className="controls">
          <label>{loyaltyText[0]} <select value={loyaltyCustomer} onChange={e=>{setLoyaltyCustomer(e.target.value);setPoints(0);}}>
            <option value="">—</option>{checkoutCustomers.map(contact=><option key={contact.id} value={contact.id}>{contact.name}</option>)}
          </select></label>
          {spendingPoints&&<label>{loyaltyText[1]} <input type="number" min="0" step="1" value={points}
            onChange={e=>setPoints(Number(e.target.value))}/></label>}
          {rewardDiscount>0&&<span>{loyaltyText[3]} · {money(rewardDiscount)}</span>}
          {!online&&<small>{loyaltyText[2]}</small>}
        </div>}
        {policy.view}
        <label>{t[15]} <input type="number" min="0" value={discount} onChange={e => setDiscount(Number(e.target.value))} /></label>
        {<label>{t[17]} <input type="number" min="0" value={card} onChange={e => setCard(Number(e.target.value))} /></label>}
        {total !== null && card+(onAccount?creditTender:0)<=total && <p>{t[16]} · {money(total-card-(onAccount?creditTender:0))}</p>}
        {total!==null&&total>card+(onAccount?creditTender:0)&&<Tender lang={lang} value={tender} set={receive} due={total-card-(onAccount?creditTender:0)}/>}
        {total !== null && <h2 key={total}>{money(total)}</h2>}
        {correcting && <button type="button" onClick={clearCart}>{corrections[3]}</button>}
        <button disabled={shortPaid || busy || !queueReady || !loyaltyReady || !lines.length || total === null || !Number.isSafeInteger(card) || card < 0 || card > total || (onAccount&&(!debtor||!due||!total||!Number.isSafeInteger(creditTender)||creditTender<=0||creditTender+card>total))}
          className="primary-button block" onClick={() => void submit()}>{t[18]}</button>
      </section>}</div>
      {tab === 1 && selected.length > 0 &&
        <CartJump panel={cartPanel} label={t[14]} count={selected.length} amount={total === null ? '—' : money(total)} />}
    </>}
    {tab === 4 && <section className="workspace-directory">
      <header className="workspace-directory-heading"><h2>{directoryText.locations} · {stores.length}</h2><p>{directoryText.branchHelp}</p></header>
      <div className="workspace-branch-list">{stores.map(branch=><article key={branch.id}><strong>{branch.name}</strong>{branch.id===store&&<small className="status-chip positive">{directoryText.current}</small>}</article>)}</div>
      {stores.length>1&&<button type="button" onClick={showBusiness}>{directoryText.switch}</button>}
      <form className="workspace-branch-add" onSubmit={e => void mutate(e, async data => {
      const result = await client.from('stores').insert({ business_id: business, name: String(data.get('name')).trim() });
      if (!result.error) refresh(n => n + 1);
      return result;
    })}>
      <label>{directoryText.branchName}<input name="name" required maxLength={200} placeholder={t[7]} aria-label={directoryText.branchName} /></label><button>{directoryText.add}</button>
    </form></section>}
    {tab===5&&activeTab===5&&<SettingsHub key={settingsEntry.sequence} initialSection={settingsEntry.section} {...{lang,prefs,profile,role}} shop={businessName+' · '+branchName}
      plan={billing?.plan} unsynced={!queueReady||queue.some(q=>q.status!=='confirmed')}
      actions={{4:()=>window.dispatchEvent(new Event('tv-notice-settings')),
        ...(access(9)==='open'?{8:()=>change(9)}:{})}}
      sections={{
        1:<><ShopPreset lang={lang} value={preset} change={v=>{setPreset(v);rememberPreset(user,business,v)}}/><button onClick={showBusiness}>{businessLabel[lang]}</button>
          {[4,8].filter(n=>access(n)==='open').map(n=><button key={n} onClick={()=>change(n)}>{pages[n]}</button>)}</>,
        6:<><nav className="toolbar">
        <a href={`/settings/privacy?lang=${lang}`}>{lang === 'uz' ? 'Maxfiylik sozlamalari' : lang === 'ru' ? 'Настройки конфиденциальности' : 'Privacy settings'}</a>
        {' · '}
        <a href={`/legal#${lang}`}>{lang === 'uz' ? 'Huquqiy markaz' : lang === 'ru' ? 'Правовой центр' : 'Legal center'}</a>
      </nav></>,
        7:<ClientSyncPanel {...{lang,queue,queueReady,online,syncState,busy}}
          retry={()=>{if(queueReady&&online&&navigator.onLine&&pending.length&&!busy&&syncState!=='syncing'&&!sending.current)void synchronize()}}
          showHistory={()=>{const el=document.querySelector<HTMLDetailsElement>('#sale-queue');if(el){el.open=true;el.scrollIntoView({block:'start'});el.querySelector('summary')?.focus({preventScroll:true})}}}/>,

        12:<>{access(2)==='open'&&<button onClick={()=>change(2)}>{pages[2]}</button>}<ScaleSettings scope={scope} lang={lang}/></>,
        9:<UnitPreferences lang={lang} custom={extraUnits} save={v=>{
          try{localStorage.setItem(unitKey,JSON.stringify(v));setUnits(v)}catch{setError(t[33])}
        }}/>,
        10:<>{retail?.scale&&<SerialScale lang={lang} authorize={async()=>{const r=await client.rpc('retail_access',{p_business:business});return !r.error&&r.data?.scale===true}}/>}<PrinterSetup scope={scope} value={printer} usbPrinter={usbPrinter} onUsb={pairPrinter} lang={lang} update={p=>{setup(p);setWidth(p.width)}}/></>,
        11:owner&&(smart103?smart?.reports:extendedRetail)&&<TelegramSettings key={business} expiry={smart?.expiry} smart={smart?.reports} {...{client,lang,business}}/>,
        13:<><ReleaseNews history {...{lang,user}}/><button onClick={()=>change(13)}>{pages[13]}</button></>
      }}>
      {owner&&<>
      {walletEnabled&&<Balance key={'wallet'+business} client={client} lang={lang} business={business} refresh={()=>reload(n=>n+1)}/>}
      {billing&&<section className="balance-panel">
        <small>{{uz:'Joriy tarif',ru:'Текущий тариф',en:'Current plan'}[lang]}</small>
        <h2>{billing.plan}</h2>
        {billing.paid_until&&<p>{{uz:'To‘langan muddat',ru:'Оплачено до',en:'Paid until'}[lang]} · {new Date(billing.paid_until).toLocaleString(lang,{timeZone:'Asia/Tashkent'})}</p>}
        {trialActive&&billing.trial_until&&<p>Trial · {new Date(billing.trial_until).toLocaleString(lang,{timeZone:'Asia/Tashkent'})}</p>}
        {!walletEnabled&&<small>{{uz:'Balans hozircha mavjud emas. Tarif uchun ariza yuboring.',ru:'Баланс пока недоступен. Для подключения тарифа отправьте заявку.',en:'Balance is unavailable. Submit a plan request below.'}[lang]}</small>}
      </section>}
      <ManualSubscriptions key={business} {...{ client, lang, business }} showPlans={activeTab === 5} activePlan={billing?.plan} trial={trialActive&&!paidActive}/>
      {billing && <section>
        {trialActive && billing.trial_started_at && billing.trial_until && <p>
          {new Date(billing.trial_started_at).toLocaleDateString(lang)} → {new Date(billing.trial_until).toLocaleDateString(lang)}
          {' · '}{Math.max(0,Math.ceil((new Date(billing.trial_until).getTime()-Date.now())/86400000))}
          {' '}{lang === 'ru' ? 'дней trial осталось' : lang === 'uz' ? 'sinov kuni qoldi' : 'trial days remaining'}
        </p>}
        <h3>{lang === 'ru' ? 'История платежей' : lang === 'uz' ? 'To‘lovlar tarixi' : 'Payment history'}</h3>
        {billing.payments.map((payment,i) => <p key={payment.captured_at + i}>
          {new Date(payment.captured_at).toLocaleString(lang)} · {payment.plan} · {payment.provider} · {money(payment.amount_uzs)}
        </p>)}
      </section>}
{extendedRetail&&<LoyaltySettings {...{client,lang,business}}/>}
      </>}
    </SettingsHub>}
    {(tab === 6 || tab === 7) && <>
      {tab===7&&!features&&planUnavailable()}
      {tab===7&&features?.suppliers===false&&<div className="workspace-access-notice"><p>{planText.supplier}</p>{owner&&<button type="button" onClick={()=>change(5,5)}>{({uz:'Tariflar',ru:'Тарифы',en:'Plans'})[lang]}</button>}</div>}
      {(tab===6||features?.suppliers===true)&&<form className="contact-entry" onSubmit={e => void mutate(e, data => client.from('contacts').insert({
        business_id: business, kind: tab === 6 ? 'customer' : 'supplier',
        name: String(data.get('name')).trim(), phone: String(data.get('phone')).trim() || null,
      }))}>
        <input name="name" required maxLength={200} placeholder={t[8]} aria-label={t[8]} />
        <input name="phone" type="tel" maxLength={50} placeholder={x[3]} aria-label={x[3]} />
        <button>{t[12]}</button>
      </form>}
      {tab===6&&<div className="controls customer-actions"><Filters kind="customers" lang={lang} value={customerFilters} apply={f=>{setCustomerFilters(f);setCustomerLimit(50);}} balances={allowBalances&&!!balances}/>
      <button onClick={async()=>{
        try {
          const rows=await collectByKey<Contact>(after=>{
            let request=client.from('contacts').select('id,name,phone').eq('business_id',business).eq('kind','customer').order('id').limit(500);
            if(after) request=request.gt('id',after);
            return request;
          },row=>row.id);
          await exportRows([[x[0],x[3]],...rows.filter(customerMatches).map(row=>[row.name,row.phone])]);
        } catch(err) { setError(explain(err)); }
      }}>XLSX · {x[0]}</button></div>}
      {tab===7&&supplierLoad!=='ready'&&listStatus(supplierLoad)}
      {tab===7&&supplierLoad==='ready'&&!suppliers.length&&<div className="workspace-empty-records"><strong>{directoryText.supplierEmpty}</strong>{features?.suppliers===true&&<p>{directoryText.supplierHint}</p>}</div>}
      {tab===6&&loadingCustomers&&<div className="loading-skeleton"/>}
      {tab===6&&!loadingCustomers&&!visibleCustomers.length&&!error&&<p className="empty-state">{{uz:'Mijoz topilmadi',ru:'Клиенты не найдены',en:'No customers found'}[lang]}</p>}
      {(tab===6?visibleCustomers.slice(0,customerLimit):suppliers).map(c => <article key={c.id}><strong>{c.name}</strong>{c.phone && <small>{c.phone}</small>}{tab===6&&allowBalances&&balances&&<small>{{uz:'Qarz qoldig‘i',ru:'Остаток долга',en:'Debt balance'}[lang]} · {new Intl.NumberFormat(lang).format(BigInt(balances[c.id]??'0'))} UZS</small>}{tab===6&&extendedRetail&&<CustomerProfile {...{client,business,owner,lang}} customer={c.id}/>}</article>)}
      {tab===6&&visibleCustomers.length>customerLimit&&<button onClick={()=>setCustomerLimit(n=>n+50)}>{customerLimit} / {visibleCustomers.length} · +50</button>}
    </>}
    {tab === 8 && <>
      <header className="workspace-directory-heading"><h2>{directoryText.team}{staffLoad==='ready'?' · '+staff.length:''}</h2></header>
      {owner&&(staffAccounts?<StaffCreate {...{client,business,lang}} done={()=>reload(n=>n+1)}/>:<p>{staffCopy[lang].offline}</p>)}
      {canAudit && <Activity {...{client,business,lang}} staffNames={Object.fromEntries(staff.map(m=>[m.user_id,m.display_name||staffCopy[lang].person]))}/>}
      {staffLoad!=='ready'&&listStatus(staffLoad)}
      {staffLoad==='ready'&&!staff.length&&<div className="workspace-empty-records"><strong>{directoryText.teamEmpty}</strong>{owner&&staffAccounts&&<p>{directoryText.teamHint}</p>}</div>}
      {staff.map(member => <article className="staff-card" key={member.user_id}>
        <div className="staff-identity"><span className="staff-avatar blue">{(member.display_name?.split(/\s+/).slice(0, 2).map(part => part[0]).join('') || staffCopy[lang].person[0]).toUpperCase()}</span>
          <div><strong>{member.display_name || staffCopy[lang].person}</strong><small>{staffCopy[lang].roles[member.role]||staffCopy[lang].person}</small></div></div>
        {member.staff_login&&<small>{staffCopy[lang].login}: {member.staff_login}</small>}
        <div className="controls">{member.permissions.map(permission=><span className="status-chip neutral" key={permission}>{staffCopy[lang].permissions[permission]||staffCopy[lang].other}</span>)}</div>
        {owner && report && <div className="staff-metrics">
          <div><small>{t[28]}</small><strong>{report.operators.find(item => item.operator_id === member.user_id)?.sales ?? 0}</strong></div>
          <div><small>{t[29]}</small><strong>{money(report.operators.find(item => item.operator_id === member.user_id)?.revenue ?? 0)}</strong></div>
        </div>}
        {owner&&<details><summary>{staffCopy[lang].edit}</summary><form onSubmit={e=>void mutate(e,data=>client.rpc('set_staff',{p_business:business,p_user:member.user_id,p_role:data.get('role'),p_permissions:data.getAll('permissions')}))}>
          <StaffFields lang={lang} role={member.role} grants={member.permissions}/><button>{t[12]}</button></form>
          <form onSubmit={e=>{e.preventDefault();if(window.confirm(staffCopy[lang].confirm))void mutate(e,()=>client.rpc('set_staff',{p_business:business,p_user:member.user_id,p_role:null,p_permissions:[]}));}}><button>{staffCopy[lang].remove}</button></form></details>}
        {owner && <form onSubmit={e => void mutate(e, () => client.rpc('suspend_staff', {
          p_business: business, p_user: member.user_id, p_blocked: !member.blocked_at,
        }))}>
          <button>{member.blocked_at ? ({uz:'Blokdan chiqarish',ru:'Разблокировать',en:'Unblock'})[lang]
            : ({uz:'Bloklash',ru:'Заблокировать',en:'Block'})[lang]}</button>
        </form>}
        {owner && <details><summary>{lang === 'ru' ? 'Управление аккаунтом' : lang === 'uz' ? 'Hisob boshqaruvi' : 'Manage account'}</summary>
          <form onSubmit={e => void mutate(e, data => client.rpc('set_staff_display_name', {
            p_business: business, p_user: member.user_id, p_name: data.get('displayName'),
          }))}>
            <input name="displayName" defaultValue={member.display_name ?? ''} maxLength={100} aria-label={t[8]} />
            <button>{t[12]}</button>
          </form>
        </details>}
        {owner&&<details><summary>{operationsText[2]}</summary>
          <form key={JSON.stringify(member.store_scope)} onSubmit={e => void mutate(e, data => client.rpc('set_store_scope', {
            p_business: business, p_user: member.user_id, p_stores: data.has('all') ? null : data.getAll('branches'),
          }))}>
            <label className="permission"><input type="checkbox" name="all" defaultChecked={member.store_scope === null} />{operationsText[3]}</label>
            {stores.map(branch => <label className="permission" key={branch.id}>
              <input type="checkbox" name="branches" value={branch.id} defaultChecked={member.store_scope?.includes(branch.id)} />{branch.name}
            </label>)}
            <button>{t[12]}</button>
          </form>
        </details>}</article>)}
    </>}
    {tab === 9 && <ScreenRecovery lang={lang} resetKey={scope+':ai'} onClose={()=>change(0)}><Suspense fallback={<ScreenLoading lang={lang} section="ai"/>}>
      <AIChat plan={trialActive?'PREMIUM':paidActive?billing?.plan:billing?'FREE':undefined}
        analytics={owner||!!member?.permissions.includes('analytics')&&!member.scoped}
        scan={{
          product:canEdit&&access(2)==='open'&&!productDraft.name&&!barcode?()=>{change(2);openScan(2)}:undefined,
          invoice:access(10)==='open'&&maySettlePurchase&&finance.cost&&features?.purchases&&!purchaseDraft&&!invoice&&purchaseRows===1?()=>{change(10);openScan(10)}:undefined
        }} notify={aiNotify} canEdit={canEdit&&!member?.scoped} shop={businessName} updated={()=>reload(n=>n+1)} key={business+'-'+user} {...{client,business,user,lang}} />
    </Suspense></ScreenRecovery>}
    {tab === 10 && <>
      {!features&&planUnavailable()}
      {features?.purchases===true&&!maySettlePurchase&&<p className="workspace-access-notice">{planText.staffPurchase}</p>}
      {!extendedRetail&&maySettlePurchase&&features?.purchases===true&&<p className="workspace-access-notice">{planText.ordersDeferred}</p>}
      {maySettlePurchase&&features?.purchases===true&&supplierLoad!=='ready'&&listStatus(supplierLoad)}
      {maySettlePurchase&&features?.purchases===true&&supplierLoad==='ready'&&!suppliers.length&&<div className="workspace-access-notice"><p>{directoryText.supplierHint}</p>{access(7)!=='hidden'&&<button type="button" onClick={()=>change(7)}>{pages[7]}</button>}</div>}
      {extendedRetail && mayOrder && features?.purchases===true && <PurchaseOrders canReceive={maySettlePurchase} suggestion={suggestion} clear={()=>suggest(undefined)} {...{client,business,store,user,suppliers,lang}} products={snapshot.products} done={()=>reload(n=>n+1)} />}
      {features?.purchases===false&&<div className="workspace-access-notice">
        <p>{({uz:'Yangi xaridlar: START yoki yuqori tarif',ru:'Новые закупки доступны с тарифа START',en:'New purchases require START or higher'})[lang]}</p>
        {owner&&<button type="button" onClick={()=>change(5,5)}>{({uz:'Tariflar',ru:'Тарифы',en:'Plans'})[lang]}</button>}
      </div>}
      {smartAI&&activeTab===10&&maySettlePurchase&&finance.cost&&features?.purchases&&!purchaseDraft&&!invoice&&purchaseRows===1&&<ScanReview autoOpen={scanTarget===tab} key={scope} client={client} business={business} lang={lang} products={snapshot.products} onInvoice={rows=>{
       const form=document.querySelector<HTMLFormElement>('form.purchase-entry');
       if(form&&['quantity','product','total'].some(n=>(form.elements.namedItem(n) as HTMLInputElement)?.value))throw Error();
       setInvoice(rows);setPurchaseRows(rows.length);
      }}/>}
      {invoice&&<button type="button" onClick={()=>{setInvoice(undefined);setPurchaseRows(1)}}>{{uz:'Qoralamani bekor qilish',ru:'Отменить черновик',en:'Cancel draft'}[lang]}</button>}
      <form className="purchase-entry" hidden={features?.purchases!==true||!maySettlePurchase} onSubmit={e => void mutate(e, async data => {
        const rows = data.getAll('product').map((product_id, i) => ({
          product_id, quantity: Number(data.getAll('quantity')[i]), total: Number(data.getAll('total')[i]),
        }));
        const onAccount=data.get('account')==='on';
        if(purchaseSending.current)return {error:{message:({uz:'So‘rov bajarilmoqda.',ru:'Запрос выполняется.',en:'Request in progress.'})[lang]}};
        if(!navigator.onLine)return {error:{message:({uz:'Internetga ulaning.',ru:'Подключитесь к интернету.',en:'Connect to the internet.'})[lang]}};
        if(sessionStorage.getItem('tovarix.purchase-request.'+scope)) {
          return {error:{message:({uz:'Oldingi versiyadagi xarid natijasi tekshirilishi kerak. Xaridlar va qarzlar tarixini tekshirmasdan qayta yubormang.',ru:'Проверьте результат закупки из предыдущей версии в истории закупок и долгов перед повтором.',en:'Reconcile the previous-version purchase in purchase and debt history before retrying.'})[lang]}};
        }
        const storage='tovarix.purchase-request.beta.'+scope;
        const args={p_business:business,p_store:store,p_supplier:data.get('supplier')||null,
          p_reference:data.get('reference'),p_lines:rows,p_due:data.get('due') || new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Tashkent'}),
          p_paid:onAccount?0:rows.reduce((sum,row)=>sum+row.total,0),p_method:data.get('method')};
        purchaseSending.current=true;
        let result;
        try {
          const request=operationIntent(storage,args);
          result=await client.rpc('purchase_settled',{...args,p_request:request});
          resolveIntent(storage,result.error);
        } finally { purchaseSending.current=false; }

        if (!result.error){setInvoice(undefined);setPurchaseRows(1);}
        return result;
      })}>
        <select name="supplier" defaultValue={purchaseDraft?.p_supplier} required aria-label={x[1]}><option value="">{management[6]}</option>{suppliers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <label><input name="account" type="checkbox" defaultChecked={purchaseDraft?.p_paid===0}/>{({uz:'Yetkazib beruvchi qarziga',ru:'В долг поставщику',en:'Supplier payable'})[lang]}</label>
        <select name="method" defaultValue={purchaseDraft?.p_method} aria-label={({uz:'To‘lov usuli',ru:'Способ оплаты',en:'Payment method'})[lang]}>
          <option value="cash">{t[16]}</option><option value="card">{t[17]}</option>
          <option value="transfer">{({uz:'O‘tkazma',ru:'Перевод',en:'Transfer'})[lang]}</option>
        </select>
        <input name="due" type="date" defaultValue={purchaseDraft?.p_due ?? new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Tashkent'})} aria-label={({uz:'To‘lov muddati',ru:'Срок оплаты',en:'Payment due'})[lang]}/>
        <input name="reference" defaultValue={purchaseDraft?.p_reference} maxLength={120} required placeholder={management[4]} aria-label={management[4]} />
        {Array.from({ length: purchaseRows }, (_, i) => <fieldset className="controls" key={(invoice?"ocr":"manual")+i}>
          <select name="product" defaultValue={purchaseDraft?.p_lines[i]?.product_id??invoice?.[i]?.product_id} aria-label={t[2] + ' ' + (i + 1)} required><option value="">{t[2]}</option>
            {snapshot.products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input name="quantity" defaultValue={purchaseDraft?.p_lines[i]?.quantity??invoice?.[i]?.quantity} type="number" step="0.001" min="0.001" required placeholder={x[5]} aria-label={x[5] + ' ' + (i + 1)} />
          <input name="total" defaultValue={purchaseDraft?.p_lines[i]?.total??invoice?.[i]?.total} type="number" min="0" required placeholder={management[5]} aria-label={management[5] + ' ' + (i + 1)} />
        </fieldset>)}
        <button type="button" disabled={purchaseRows === 100} onClick={() => setPurchaseRows(n => n + 1)}>+ {t[2]}</button>
        {purchaseRows > 1 && <button type="button" onClick={() => setPurchaseRows(n => n - 1)}>− {t[2]}</button>}
        <button>{t[12]}</button>
      </form>
      {purchases.map(p => <article key={p.id}><b>{p.reference}</b><span>{snapshot.products.find(x => x.id === p.product_id)?.name} × {p.quantity}</span><span>{money(p.total_uzs)}</span></article>)}
    </>}
    {(tab===11||tab===12)&&<section className="controls">
      <label>{reportText[0]} <select value={reportPreset} onChange={e=>{setReport(null);setPreviousReport(null);setReportPreset(e.target.value as typeof reportPreset);}}>
        {(['today','yesterday','week','month','custom'] as const).map((key,i)=><option key={key} value={key}>{reportText[i+1]}</option>)}
      </select></label>
      {reportPreset==='custom'&&<>
        <label>{reportText[6]} <input type="date" value={reportStart} max={reportEnd} onChange={e=>{setReport(null);setPreviousReport(null);setReportStart(e.target.value);}}/></label>
        <label>{reportText[7]} <input type="date" value={reportEnd} min={reportStart} onChange={e=>{setReport(null);setPreviousReport(null);setReportEnd(e.target.value);}}/></label>
      </>}
      {!selectedReportPeriod&&<p role="alert">{reportText[8]}</p>}
      {selectedReportPeriod&&!report&&!error&&<p role="status">{reportText[9]}</p>}
      {report&&selectedReportPeriod&&(['csv','xlsx'] as const).map(format=><button type="button" key={format} onClick={()=>{
        const summary=report.totals;
        const rows=[[reportText[0],selectedReportPeriod.from,selectedReportPeriod.until],[t[29],summary.revenue],
          [t[30],summary.profit],[t[28],summary.sales],[t[16],summary.cash],[t[17],summary.card],
          [reportText[10],summary.sales?Math.round(summary.revenue/summary.sales):null],
          ...report.branches.map(branch=>[branch.name,branch.sales,branch.revenue])];
        void import('./spreadsheet').then(module=>module.exportReport(rows,format)).catch(err=>setError(explain(err)));
      }}>{format.toUpperCase()}</button>)}
    </section>}
    {tab === 11 && report && selectedReportPeriod && <AnalyticsReport {...{report,lang}} previous={previousReport} period={selectedReportPeriod} showCost={finance.cost} operatorNames={{...(canSeeStaffNames?operatorNames:{}),[user]:profile.includes('@')||profile===user?staffCopy[lang].person:profile}}/>}
    {tab === 12 && report && <>
      <h2>{management[9]}</h2>
      <div className="grid">
        <article>{t[29]}<strong>{money(report.totals.revenue)}</strong></article>
        <article>{reportText[10]}<strong>{money(report.totals.sales?Math.round(report.totals.revenue/report.totals.sales):null)}</strong></article>
        <article>{t[30]}<strong>{money(report.totals.profit)}</strong></article>
        <article>{management[8]}<strong>{report.totals.revenue && report.totals.profit !== null ? new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 1 }).format(report.totals.profit / report.totals.revenue) : '—'}</strong></article>
        <article>{t[16]}<strong>{money(report.totals.cash)}</strong></article>
        <article>{t[17]}<strong>{money(report.totals.card)}</strong></article>
      </div>
      {report.totals.revenue > 0 && <div role="img" className="tender-chart" aria-label={t[16] + ': ' + money(report.totals.cash) + ', ' + t[17] + ': ' + money(report.totals.card)}
        style={{ backgroundImage: 'conic-gradient(#508cf7 0 '+100*report.totals.cash/report.totals.revenue+'%, #28b594 0 '+100*(report.totals.cash+report.totals.card)/report.totals.revenue+'%, #9b7bf0 0)' }} />}
    </>}
    {tab === 12 && !features&&planUnavailable()}
    {tab === 12 && features?.expenses===false && <section className="workspace-access-notice">
      <p>{({uz:'Xarajatlar: START yoki yuqori tarif',ru:'Расходы доступны с тарифа START',en:'Expenses require START or higher'})[lang]}</p>
      {owner&&<button type="button" onClick={()=>change(5,5)}>{({uz:'Tariflar',ru:'Тарифы',en:'Plans'})[lang]}</button>}
    </section>}
    {tab === 12 && <section><h2>{cashText[2]}</h2>
      {!owner&&features?.expenses===true&&<p className="workspace-access-notice">{planText.staffExpense}</p>}
      {owner&&features?.expenses===true&&<form className="expense-entry" onSubmit={e => void mutate(e, async data => {
        if (!navigator.onLine) throw new Error('network unavailable');
        const key='tovarix.expense-request.'+scope;
        const args={p_business:business,p_store:store,p_amount:Number(data.get('amount')),p_description:data.get('description'),p_method:data.get('method')};
        const request=operationIntent(key,args);
        const result=await client.rpc('expense_paid',{...args,p_request:request});
        resolveIntent(key,result.error);
        return result;
      })}>
        <input name="amount" defaultValue={expenseDraft?.p_amount} type="number" min="1" required aria-label={cashText[3]} placeholder={cashText[3]} />
        <select name="method" defaultValue={expenseDraft?.p_method} aria-label={({uz:'To‘lov usuli',ru:'Способ оплаты',en:'Payment method'})[lang]}>
          <option value="cash">{t[16]}</option><option value="card">{t[17]}</option>
          <option value="transfer">{({uz:'O‘tkazma',ru:'Перевод',en:'Transfer'})[lang]}</option>
        </select>
        <input name="description" defaultValue={expenseDraft?.p_description} maxLength={300} required aria-label={cashText[4]} placeholder={cashText[4]} />
        <button>{t[12]}</button>
      </form>}
      {expenses.map(expense => <article key={expense.id}>{expense.description} · {money(expense.amount)}</article>)}
    </section>}
    {tab === 15 && <CustomerDebts notify={debtNotify} {...{ client, business, store, user, lang }} />}
    {tab === 13 && <SupportDesk {...{ client, lang, business }} />}
    </>;
  }
  return <>
    {weigh&&<QuantityDialog item={weigh} existing={cart[weigh.id]||0} initial={scaleInput?.raw} byAmount={scaleInput?.amount} available={Math.round((quantity(weigh.id)-(cart[weigh.id]||0))*1000)/1000} scope={scope} lang={lang} close={()=>measure(undefined)} save={q=>setCart(old=>({...old,[weigh.id]:Math.round(((old[weigh.id]||0)+q)*1000)/1000}))}/>}
    <span hidden data-update-blocked={unsafeUpdate||activeTab===1}/>
    <AppNavigation labels={snapshot.products.length>0} quick={[1,...extendedRetail&&inventoryAccess&&snapshot.products.length?[3]:[],...canEdit?[2]:[],6,...owner&&features?.expenses?[12]:[],15,...maySettlePurchase&&features?.purchases?[10]:[]]} scan={()=>{change(1);setScanning(true)}} showBusiness={showBusiness} desktop account={user} canUpgrade={owner} openPlans={()=>change(5,5)} access={access} tab={activeTab} {...{ pages, lang, profile, role, online }} go={change}
      noticeScope={scope} alerts={[
        ...expiryNotices(smart?.lots??[],lang,()=>{change(3);requestAnimationFrame(()=>document.querySelector<HTMLElement>('.expiry-panel')?.focus())}),
        ...(smartPlanning&&owner&&online?planNotices.map(n=>({...n,action:()=>{change(0);requestAnimationFrame(()=>n.action?.())}})):[]),
        ...(access(15)==='open'?dueNotices.map(n=>({...n,action:()=>{change(15);requestAnimationFrame(()=>n.action?.())}})):[]),
        ...(aiNotice&&access(9)==='open'?[{id:'ai:'+tashkentDate(),kind:4 as const,title:pages[9],body:aiNotice,label:pages[9],action:()=>change(9)}]:[]),
        ...announcements.map(n=>({...n,created:Date.parse(n.created_at),important:n.kind==='maintenance',id:'sys:'+n.id,body:n.message,kind:3 as const})),
        ...(syncState==='error'?[{id:'sync:'+pending.length,kind:3 as const,important:true,title:queueText[0],body:{uz:'Sinxronlash xatosi',ru:'Ошибка синхронизации',en:'Sync failed'}[lang],action:()=>{const el=document.querySelector<HTMLDetailsElement>('#sale-queue');if(el){el.open=true;el.scrollIntoView()}}}]:[]),
        ...(owner&&expiry&&Date.parse(expiry)>Date.now()&&Date.parse(expiry)-Date.now()<=7*86400000?[{id:'end:'+expiry,kind:5 as const,important:true,title:{uz:'Obuna tugash sanasi',ru:'Окончание подписки',en:'Subscription ends'}[lang],body:new Date(expiry).toLocaleDateString(lang,{timeZone:'Asia/Tashkent'}),action:()=>change(5,5),label:pages[5]}]:[]),
        ...critical.map(p=>stockNotice(lang,p,()=>{change(3);setLowOnly(false);setQuery(p.barcode||p.name)}))
      ]} />

    {error && <p role="alert">{error}</p>}
    <div className="sale-announcer no-print" role="status" aria-atomic="true">{confirmedSale &&
      <span key={confirmedSale.id} className="sale-toast"><CheckCircle2 size={19} aria-hidden="true" /><span>{posText[3]}</span><strong>{money(confirmedSale.amount)}</strong></span>}</div>
    {receiptIssue?.kind==='load'&&<div className="no-print" role="status">{receiptStatus[0]} <button type="button" disabled={retryingReceipt} onClick={async()=>{
      const entry=queue.find(e=>e.status==='confirmed'&&e.receiptId===receiptIssue.id);
      if(!entry)return;retryReceipt(true);
      try{await readConfirmedReceipt(receiptIssue.id,entry,false);requestAnimationFrame(()=>receiptNode.current?.scrollIntoView({block:'start'}))}
      finally{retryReceipt(false)}
    }}>{receiptStatus[1]}</button></div>}
    {pending.length > 0 && <p role="status">{t[19]} ({pending.length}) · {syncState === 'syncing' ? queueText[6] : syncState === 'error' ? queueText[7] : online ? queueText[3] : queueText[4]} <button disabled={busy || !online} onClick={() => void synchronize()}>{t[20]}</button></p>}
    {(pending.length > 0 || history.length > 0) && <details id="sale-queue"><summary>{queueText[0]}</summary>
      {[...pending,...history].map(entry => <article key={entry.request.p_request}>
        <strong>{queueText[entry.status === 'pending' ? 5 : entry.status === 'confirmed' ? 1 : 2]}</strong>
        <small>{entry.request.p_request} · {money(entry.request.p_expected)}</small>
        {entry.reason && <span>{entry.reason === 'shift' ? corrections[0] : entry.reason === 'credit' ? corrections[1] :
          queueText[entry.reason === 'stock' ? 8 : entry.reason === 'price' ? 9 : 2]}</span>}
        {canCorrectSale(entry) && <button type="button"
          disabled={!online || !!correcting || lines.length > 0 || entry.request.p_lines.some(line => !snapshot.products.some(p => p.id === line.product_id))}
          onClick={() => correct(entry)}>{corrections[2]}</button>}
      </article>)}
    </details>}
    {visited.filter(id=>access(id)!=='hidden').map(page=><div key={page} data-screen={page} hidden={page!==activeTab}>{renderPage(page)}</div>)}
    {label && <ScreenRecovery lang={lang} resetKey={scope+':label:'+label.map(p=>p.id).join()} onClose={()=>setLabel(null)}><Suspense fallback={<ScreenLoading lang={lang} section="labels"/>}>
      <LabelStudio key={label.map(p=>p.id).join()} items={label} shop={branchName} lang={lang} close={()=>setLabel(null)}/>
    </Suspense></ScreenRecovery>}
    {receipt && <section className="receipt" key={receipt.id} ref={receiptNode} tabIndex={-1} aria-label={t[21]} style={{ width: width + 'mm' }}>
      {printer.logo&&<img className="slip-logo" alt={businessName} src={printer.logo}/>}
      <small className="manual-receipt-copy">{{uz:'Nusxa',ru:'Копия',en:'Copy'}[lang]}</small>
      <h2>{t[21]}</h2>
      <small>{printer.address} {printer.phone}</small>
      <p>{businessName} · {branchName}</p>
      <small>{({uz:'Fiskal chek emas',ru:'Нефискальный чек',en:'Non-fiscal receipt'})[lang]}</small>
      <small>{({uz:'Kassir',ru:'Кассир',en:'Cashier'})[lang]} · {cashier}</small>
      {receipt.credit&&<p>{creditLabel}</p>}{receipt.sale_returns && <p>{lifecycle[4]}</p>}<small>{receipt.id}</small><small>{new Date(receipt.created_at).toLocaleString(lang,{timeZone:'Asia/Tashkent'})}</small>
      {receipt.items.map(i => <p key={i.product_id}>{i.name} · {i.quantity} {i.unit} × {money(i.price)} · {money(saleTotal([i], 0))}{i.pricing?.packs?<small> · {i.pricing.label} × {i.pricing.factor} · {i.pricing.packs} × {i.pricing.pack_price} UZS</small>:null}</p>)}
      {saleTotal(receipt.items,0)>receipt.total&&<p>{t[15]} · {money(saleTotal(receipt.items,0)-receipt.total)}</p>}
      <strong>{money(receipt.total)}</strong>
      {receipt.cash!==undefined&&<p>{t[16]} · {money(receipt.cash)} / {({uz:'Karta',ru:'Карта',en:'Card'})[lang]} · {money(receipt.card??0)}
        {receipt.credit&&' / '+creditLabel+' · '+money(receipt.total-receipt.cash-(receipt.card??0))}</p>}
      {paper.change!==undefined&&<p>{{uz:'Qaytim',ru:'Сдача',en:'Change'}[lang]} · {money(paper.change)}</p>}
      <div className="slip-foot">{thanks[lang]}{paper.brand&&<small>{signature}</small>}</div>
      <div className="controls no-print"><select aria-label="mm"  value={width} onChange={e => setWidth(Number(e.target.value))}>
        <option value={58}>58 mm</option><option value={80}>80 mm</option>
      </select><button onClick={() => {
        if(receiptNode.current)receiptNode.current.dataset.manualCopy='true';
        try{window.print()}catch{setReceiptIssue({id:receipt.id,kind:'print'})}
      }}>{receiptTools[1]}</button>
        <button onClick={async () => {
          setReceiptFeedback(undefined);
          try {
            const text = receiptText(receipt, businessName, branchName, lang,{...paper,cashier,address:printer.address,phone:printer.phone});
            if (typeof navigator.share === 'function') await navigator.share({ title: t[21], text });
            else { await navigator.clipboard.writeText(text); setReceiptFeedback({ id: receipt.id, copied: true }); }
          } catch (error) {
            if (!(error instanceof DOMException && error.name === 'AbortError')) setReceiptFeedback({ id: receipt.id, copied: false });
          }
        }}>{receiptTools[0]}</button>
        <button aria-label={receiptTools[4]} onClick={() => { setReceiptFeedback(undefined); setReceipt(null); }}>×</button>
      </div>
      {receiptIssue?.kind==='print'&&receiptIssue.id===receipt.id&&<p className="no-print" role="status">{receiptStatus[2]}</p>}
      {receiptFeedback?.id === receipt.id && <p className="no-print" role="status">{receiptTools[receiptFeedback.copied ? 2 : 3]}</p>}
    </section>}
  </>;
}

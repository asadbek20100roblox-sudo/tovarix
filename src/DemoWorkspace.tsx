import {PrinterSetup} from './PrinterSetup';
import {ScreenRecovery,ScreenLoading} from './ScreenRecovery';
import {options} from './retail105';
import {receiptText} from './receipt-text';
import {RetailPrices} from './RetailPrices';
import {CatalogImport} from './CatalogImport';
import {DemoCommerce} from './DemoCommerce';
import {Expiry,expiryNotices,type Lot} from './Expiry';
import {DemoReports} from './DemoReports';
import {tashkentDate} from './report-period';
import {PublicPresentation,signupUrl} from './PublicPresentation';
import {unitName,unitLabel,productCountLabel,units,milli,searchKey} from './units';
import {SettingsHub,useAppearance} from './SettingsHub';
import {useClientPalette} from './ClientPalette';
import {stockNotice} from './NoticeCenter';
import { CartJump } from './CartJump';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Barcode, ChevronRight, CircleAlert, CreditCard, Download, Package, Plus, ReceiptText, Search, ShoppingCart, Wallet } from 'lucide-react';
import { AppNavigation } from './AppNavigation';
import { Dashboard, dashboardCopy } from './Dashboard';
import { labels } from './labels';
import type { Language } from './labels';
import { internalBarcode,saleTotal } from './commerce';
import { PlanCarousel } from './PlanCarousel';

const productsSeed = [
  { id: '1', names: ['Sut, 1 l', 'Молоко, 1 л', 'Milk, 1 L'], code: 'TVX-DEMO-1', price: 14500, cost: 11000, stock: 42, tone: 'blue' },
  { id: '2', names: ['Bug‘doy noni', 'Пшеничный хлеб', 'Wheat bread'], code: 'TVX-DEMO-2', price: 6000, cost: 3700, stock: 28, tone: 'amber' },
  { id: '3', names: ['Qora choy, 100 g', 'Чёрный чай, 100 г', 'Black tea, 100 g'], code: 'TVX-DEMO-3', price: 24000, cost: 17500, stock: 3, tone: 'violet' },
  { id: '4', names: ['Mineral suv, 1,5 l', 'Минеральная вода, 1,5 л', 'Mineral water, 1.5 L'], code: 'TVX-DEMO-4', price: 8500, cost: 4800, stock: 64, tone: 'blue' },
  { id: '5', names: ['Shakar, 1 kg', 'Сахар, 1 кг', 'Sugar, 1 kg'], code: 'TVX-DEMO-5', price: 16000, cost: 12600, stock: 2, tone: 'green' },
  { id: '7', names: ['Samarqand olmasi', 'Самаркандские яблоки', 'Samarkand apples'], code: 'TVX-DEMO-7', price: 12500, cost: 8400, stock: 24.75, tone: 'green', unit:'kg' },
  { id: '6', names: ['Kofe, 95 g', 'Кофе, 95 г', 'Coffee, 95 g'], code: 'TVX-DEMO-6', price: 54000, cost: 39000, stock: 18, tone: 'amber' },
];
type Product = typeof productsSeed[number] & {category?:string};
type Sale = { id: string; date: string; total: number; cost: number; items?:{name:string;unit:string;quantity:number;price:number}[];payment?:string };
type DemoState = { discarded?:string; extraExpenses?:number[]; products: Product[]; sales: Sale[]; debts?:number[] };
const storageKey = 'tovarix-demo-market-v1';
const staff = [
  { name: 'Aziza Karimova', initials: 'AK', role: 0, sales: 24, total: 3465000, tone: 'blue' },
  { name: 'Jasur Rahimov', initials: 'JR', role: 1, sales: 19, total: 2784000, tone: 'green' },
  { name: 'Madina Aliyeva', initials: 'MA', role: 2, sales: 0, total: 0, tone: 'violet' },
];
const copy = {
  uz: ['Demo rejimi', 'Namuna ma’lumotlar', 'Markaziy filial', 'Katalog', 'Sozlamalar', 'Xodimlar', 'Hisobotlar', 'Sotuvlar', 'Qidirish yoki shtrix-kodni kiriting', 'Mahsulotlar', 'Savat bo‘sh', 'To‘lov turi', 'Naqd', 'Karta', 'Mahalliy demo savdosini saqlash', 'Demo savdosi saqlandi', 'Qoldiq', 'Xodimlar ro‘yxati', 'Faol', 'Boshqaruvchi', 'Kassir', 'Omborchi', 'Vakolatlar', 'Hisob boshqaruvi', 'Serverga ulanish kerak', 'Mavzu', 'HTML faylni yuklab olish', 'Tovar nomi', 'Shtrix-kod', 'Narx', 'Qoldiq soni', 'Mahsulot qo‘shish', 'Jami', 'Cheklar', 'TOVARIX hisobiga kirish', 'To‘langan', 'Narx yoki kodni tekshiring'],
  ru: ['Деморежим', 'Учебные данные', 'Центральный филиал', 'Каталог', 'Настройки', 'Сотрудники', 'Отчёты', 'Продажи', 'Поиск или ввод штрихкода', 'Товары', 'Корзина пуста', 'Способ оплаты', 'Наличные', 'Карта', 'Сохранить локальную демопродажу', 'Демопродажа сохранена', 'Остаток', 'Список сотрудников', 'Активен', 'Управляющий', 'Кассир', 'Кладовщик', 'Права доступа', 'Управление аккаунтом', 'Требуется подключение к серверу', 'Тема', 'Скачать HTML', 'Название товара', 'Штрихкод', 'Цена', 'Остаток', 'Добавить товар', 'Всего', 'Чеки', 'Войти в TOVARIX', 'Оплачено', 'Проверьте цену или штрихкод'],
  en: ['Demo mode', 'Sample data', 'Central branch', 'Catalog', 'Settings', 'Employees', 'Reports', 'Sales', 'Search or enter a barcode', 'Products', 'Your cart is empty', 'Payment method', 'Cash', 'Card', 'Save local demo sale', 'Demo sale saved', 'Stock', 'Employee directory', 'Active', 'Manager', 'Cashier', 'Warehouse', 'Permissions', 'Manage account', 'Server connection required', 'Theme', 'Download HTML', 'Product name', 'Barcode', 'Price', 'Opening stock', 'Add product', 'Total', 'Receipts', 'Sign in to TOVARIX', 'Paid', 'Check the price or barcode'],
} as const;

function initialDemo(): DemoState {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (Array.isArray(saved?.products) && Array.isArray(saved?.sales)) return saved;
  } catch { /* Storage may be unavailable in a file-only WebView. */ }
  const totals = [1275000, 2135000, 1710000, 2470000, 2185000, 2965000, 3465000];
  const sales = totals.flatMap((total, day) => Array.from({ length: day === 6 ? 24 : 5 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() + day - 6);
    date.setHours(9 + (i % 3), i % 60, 0, 0);
    const n = day === 6 ? 24 : 5;
    const share = i === n - 1 ? total - Math.floor(total / n) * (n - 1) : Math.floor(total / n);
    return { id: 'sample-' + day + '-' + i, date: date.toISOString(), total: share, cost: Math.round(share * .71) };
  }));
  return { products: productsSeed, sales };
}

function readPreference(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function DemoWorkspace({ standalone = false,Studio }: {
  standalone?:boolean;
  Studio?:React.LazyExoticComponent<typeof import('./LabelStudio').default>;
}) {
  const [label,setLabel]=useState<Product>();
  const [state, setState] = useState(initialDemo);
  const [tab, go] = useState(0);
  const [visited,setVisited]=useState([0]);
  const [period, setPeriod] = useState(1);
  const [lang, setLang] = useState<Language>(() => {
    const value = readPreference('tovarix.language');
    return value === 'en' || value === 'ru' ? value : 'uz';
  });
  const [dark, setDark] = useState(() => readPreference('tovarix.theme') === 'dark');
  useAppearance(setDark);
  const paletteControls=useClientPalette(dark,setDark);
  const [query, setQuery] = useState('');
  const cartPanel = useRef<HTMLElement>(null);
  const [printer,setup]=useState(()=>options('demo'));
  const [slip,showSlip]=useState<Sale>();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [payment, setPayment] = useState<'cash' | 'card' | 'credit'>('cash');
  const saleLock=useRef(false);
  const [buyer,setBuyer]=useState(0);
  const [answer,showAnswer]=useState(false);
  const customers=['Dilshod Mirzayev','Nodira Islomova','Kamola Abdullayeva'];
  const debts=state.debts??[67500,42000,0];
  const words={
    uz:['Navbahor market','O‘lchov birligi','Nasiya','Namuna savdoni boshlash','Qarz qoldig‘i','To‘lovni yozish','Qarz to‘lovi saqlandi','AI yordamchi ulangan do‘konda ishlaydi','Namuna savdoni hisoblash','Demo ma’lumotlaridan hisoblandi','Bu yerda jonli AI so‘rovi yuborilmaydi.','Haqiqiy to‘lov qilinmaydi'],
    ru:['Магазин Navbahor','Единица измерения','В долг','Начать демопродажу','Остаток долга','Записать оплату','Погашение сохранено','AI работает в подключённом магазине','Посчитать демопродажи','Посчитано по демоданным','Демо не отправляет запросы к AI.','Реальных платежей нет'],
    en:['Navbahor Market','Unit','On credit','Start a demo sale','Outstanding debt','Record payment','Repayment saved','AI is available in connected shops','Calculate demo sales','Calculated from sample data','The demo does not send AI requests.','No real payments']
  }[lang];
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const t = copy[lang];
  const l = labels[lang];
  const d = dashboardCopy[lang];
  const loc = lang === 'uz' ? 0 : lang === 'ru' ? 1 : 2;
  const money = (value: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(value) + (lang === 'uz' ? ' so‘m' : ' UZS');
  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('tovarix.language', lang);
      localStorage.setItem('tovarix.theme', dark ? 'dark' : 'light');
    } catch { /* Session remains usable without persistence. */ }
  }, [lang, dark]);

  function save(value: DemoState) {
    setState(value);
    try { localStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* Session remains usable. */ }
  }
  const pages = [l[0], l[1], t[3], l[3], {uz:"Qarzlar",ru:"Долги",en:"Debts"}[lang], t[4], lang === 'uz' ? 'Mijozlar' : lang === 'ru' ? 'Клиенты' : 'Customers',
    lang === 'uz' ? 'Yetkazib beruvchilar' : lang === 'ru' ? 'Поставщики' : 'Suppliers', t[5], 'TOVARIX AI',
    lang === 'uz' ? 'Xaridlar' : lang === 'ru' ? 'Закупки' : 'Purchases', t[6], lang === 'uz' ? 'Xarajatlar' : lang === 'ru' ? 'Расходы' : 'Expenses',
    lang === 'uz' ? 'Yordam' : lang === 'ru' ? 'Поддержка' : 'Support', t[7], lang==='uz'?'Moliya':lang==='ru'?'Финансы':'Finance'];

  const [anchor]=useState(()=>tashkentDate());
  const demoDay=(offset:number)=>new Date(Date.parse(anchor)+offset*86400000).toISOString().slice(0,10);
  const milk=state.products.find(p=>p.id==='1'),stock=milk?.stock??0;
  const lots:Lot[]=[
    ...[Math.max(0,stock-30),Math.min(stock,30)].map((quantity,i)=>({id:'milk'+i,name:milk?.names[loc]??'',quantity,label:'M-0'+(i+1),expires_on:demoDay(i?30:3),made:demoDay(-3),supplier:'DEMO Dairy'})),
    {id:'expired',label:'D-04',name:['Qatiq','Катык','Yogurt'][loc],quantity:state.discarded?0:2.5,unit:'litr',expires_on:demoDay(-1),supplier:'DEMO Dairy'}
  ].filter(l=>l.quantity>0);
  const receiving=['Tovar qabul qilish','Приёмка','Receive goods'][loc];
  const counting=['Inventarizatsiya','Инвентаризация','Stocktake'][loc];
  const measured=(u?:string)=>u==='kg'||u==='litr';
  const preview=<DemoReports lang={lang} sales={state.sales} debt={debts.reduce((a,b)=>a+b,0)} expenses={185000+(state.extraExpenses??[]).reduce((a,b)=>a+b,0)}/>;
  const critical = state.products.filter(p => p.stock <= 5).map(p => ({ id: p.id, name: p.names[loc], quantity: p.stock, unit:unitName(p.unit) }));
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - period + 1);
  const sales = state.sales.filter(s => new Date(s.date) >= start);
  const days = Array.from({ length: period === 1 ? 7 : period }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (period === 1 ? 7 : period) + 1 + index);
    const end = new Date(date);
    end.setDate(end.getDate() + 1);
    return { date, value: state.sales.filter(s => new Date(s.date) >= date && new Date(s.date) < end).reduce((sum, sale) => sum + sale.total, 0) };
  });
  const picked = state.products.filter(p => cart[p.id] > 0);
  let total: number | null;
  try { total = saleTotal(picked.map(p => ({ price: p.price, quantity: cart[p.id] })), 0); } catch { total = null; }
  const visible = state.products.filter(p => searchKey(p.names[loc] + ' ' + p.code).includes(searchKey(query.trim())));
  const change = (page: number) => { setQuery('');setLabel(undefined); go(page); setVisited(old=>old.includes(page)?old:[...old,page]); setError(''); setStatus(''); window.scrollTo(0, 0); };
  const add = (p: Product) => setCart(old => ({ ...old, [p.id]: Math.min(p.stock, (old[p.id] || 0) + 1) }));

  function submitSale() {
    if (saleLock.current || total === null || !picked.length || picked.some(p => cart[p.id] > p.stock)) return;
    saleLock.current=true;
    window.setTimeout(()=>{saleLock.current=false},300);
    const sale:Sale={id:'demo-'+Date.now()+'-'+(state.sales.length+1),date:new Date().toISOString(),total,payment,
      items:picked.map(p=>({name:p.names[loc],unit:unitName(p.unit),price:p.price,quantity:cart[p.id]})),
      cost:picked.reduce((sum,p)=>sum+saleTotal([{quantity:cart[p.id],price:p.cost}],0),0)};
    save({...state, debts:payment==='credit'?debts.map((debt,index)=>index===buyer?debt+total:debt):debts,products: state.products.map(p => ({ ...p, stock: Math.round((p.stock - (cart[p.id] || 0))*1000)/1000 })), sales: [...state.sales,sale]});
    showSlip(sale);
    if(printer.auto)requestAnimationFrame(()=>window.print());
    setCart({});
    setStatus(t[15]);
  }

  function renderPage(tab:number, pageVisible:boolean) {
    return <>
    {(tab === 0 || tab === 11 || tab === 15) && <Dashboard lang={lang} days={period} setDays={setPeriod} storeName={words[0]} money={money} go={change} profile="Aziza" shortcuts={{scan:()=>{change(1);requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('form.demo-scan input')?.focus())},product:()=>{change(2);requestAnimationFrame(()=>{const entry=Array.from(document.querySelectorAll<HTMLDetailsElement>('details.demo-add')).find(el=>el.getClientRects().length);if(entry){entry.open=true;entry.querySelector('input')?.focus()}})},customer:()=>change(6),ai:()=>change(9)}} data={{
      revenue: sales.reduce((sum, s) => sum + s.total, 0),
      profit: sales.reduce((sum, s) => sum + s.total - s.cost, 0), count: sales.length,
      inventoryValue: state.products.reduce((sum, p) => sum + p.cost * p.stock, 0),
      expenses: 185000, openingCash: 650000, critical, days,
      recent: [...sales].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4).map(s => ({ ...s, title: d[17] })),
    }} />}
    {(tab === 1 || tab === 2 || tab === 3) && <div className="page-enter">
      <div className="page-heading"><div><p className="section-caption">{t[2]}</p><h1>{pages[tab]}</h1></div><span className="status-chip neutral">{productCountLabel(state.products.length,lang)}</span></div>
      {tab===3&&<Expiry lots={lots} lang={lang} history={state.discarded?[{name:['Qatiq','Катык','Yogurt'][loc],label:'D-04',quantity:2.5,loss:'20000',created_at:state.discarded}]:[]} discard={async()=>save({...state,discarded:new Date().toISOString()})}/>}
      {tab===2&&<div className="retail-tools">
        <CatalogImport lang={lang} existing={state.products.map(p=>p.code)} write prices={false} done={()=>{}} applyDemo={rows=>save({...state,products:[...state.products,...rows.map(r=>({
         id:crypto.randomUUID(),names:[r.name,r.name,r.name],code:r.barcode,price:r.price,cost:r.cost,unit:r.unit??'dona',stock:r.stock??0,tone:'blue',category:r.category
        }))]})}/>
        <button onClick={()=>void import('./spreadsheet').then(m=>m.exportCatalog(state.products.map(p=>({name:p.names[loc],barcode:p.code,stock:p.stock,price:p.price,cost:p.cost,attributes:{unit:unitName(p.unit),category:p.category??''}})))).catch(()=>setError(t[36]))}>Excel ↓</button>
        <RetailPrices lang={lang} items={state.products.map(p=>({...p,name:p.names[loc]}))} done={rows=>save({...state,products:state.products.map(p=>({...p,price:rows.find(r=>r.id===p.id)?.proposed??p.price}))})}/>
      </div>}
      {tab === 2 && <details className="demo-add"><summary>{t[31]}</summary><form onSubmit={e => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const name = String(data.get('name')).trim();
        const code = String(data.get('barcode')).trim();
        const price = Number(data.get('price'));
        const stock = Number(data.get('stock'));
        const unit=String(data.get('unit'));
        if (!name || !code || !Number.isSafeInteger(price) || price < 0 || (milli(String(stock))===null || (!measured(unit)&&!Number.isInteger(stock))) || stock < 0 || state.products.some(p => p.code === code)) { setError(t[36]); return; }
        save({ ...state, products: [...state.products, { id: 'local-' + Date.now(), names: [name, name, name], code, price, stock, unit, cost: 0, tone: 'blue' }] });
        form.reset();
        setError('');
      }}>
        {[['name', t[27]], ['barcode', t[28]], ['price', t[29]], ['stock', t[30]]].map(([key, label]) =>
          <input key={key} name={key} required placeholder={label} aria-label={label} type={key === 'price' || key === 'stock' ? 'number' : 'text'} step={key==='stock'?'0.001':undefined} min={0} />)}
        <label>{words[1]}<select name="unit">{units.filter(u=>u.digits===0||measured(u.id)).map(u=><option key={u.id} value={u.id}>{unitLabel(u.id,lang)}</option>)}</select></label>
        <button type="button" onClick={e=>{
          const field=e.currentTarget.form?.elements.namedItem('barcode');
          if(field instanceof HTMLInputElement&&!field.value)field.value=internalBarcode();
        }}>{l[39]}</button>
        <button className="primary-button">{t[31]}</button>
      </form></details>}
      <form className={tab===1?'search-field demo-scan':'search-field'} onSubmit={e => {
        e.preventDefault();
        const result = state.products.find(p => p.code === query.trim());
        if (tab === 1 && result) { add(result); setQuery(''); }
      }}><Search size={19} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder={t[8]} aria-label={t[8]} /><Barcode size={21} /></form>
      <div className={tab === 1 ? 'pos' : ''}>
        <div className="catalog-list">{visible.map(p => <article className="product-row" key={p.id}>
          <span className={'product-icon ' + p.tone}><Package size={21} /></span>
          <div className="product-name"><strong>{p.names[loc]}</strong><small>{p.code}</small></div>
          <div className="product-number"><strong>{money(p.price)} / {unitLabel(p.unit,lang)}</strong><small className={p.stock <= 5 ? 'warning-text' : ''}>{t[16]} · {p.stock} {unitLabel(p.unit,lang)}</small></div>
          {tab===2&&Studio&&<button className="icon-button label-action" aria-label={l[41]+' · '+p.names[loc]} onClick={()=>setLabel(p)}><Barcode size={19}/></button>}
          {tab === 1 && <button aria-label={'+' + p.names[loc]} className="icon-button add-product" disabled={(cart[p.id] || 0) >= p.stock} onClick={() => add(p)}><Plus size={17} /></button>}
        </article>)}</div>
        {tab === 1 && <section className="cart-panel" ref={cartPanel} tabIndex={-1}><div className="panel-heading"><div><span className="panel-icon blue"><ShoppingCart size={17} /></span><h2>{l[14]}</h2></div><span className="status-chip neutral">{picked.length}</span></div>
          {picked.length === 0 && <p className="empty-state">{t[10]}</p>}
          {picked.map(p => <div className="cart-line" key={p.id}><strong>{p.names[loc]}</strong><input aria-label={p.names[loc]} type="number" min="0" max={p.stock} step={measured(p.unit)?.001:1}
            value={cart[p.id]} onChange={e => setCart(old => ({ ...old, [p.id]: Math.max(0, Math.min(p.stock, (measured(p.unit)?Number(milli(e.target.value)??0n)/1000:Math.trunc(Number(e.target.value)||0)))) }))} /></div>)}
          <span className="section-caption">{t[11]}</span><div className="payment-choice">
            <button aria-pressed={payment === 'cash'} onClick={() => setPayment('cash')}><Wallet size={16} />{t[12]}</button>
            <button aria-pressed={payment === 'card'} onClick={() => setPayment('card')}><CreditCard size={16} />{t[13]}</button>
            <button aria-pressed={payment==='credit'} onClick={()=>setPayment('credit')}><Wallet size={16}/>{words[2]}</button>
          </div>
          {payment==='credit'&&<select aria-label={pages[6]} value={buyer} onChange={e=>setBuyer(Number(e.target.value))}>
            {customers.map((customer,index)=><option key={customer} value={index}>{customer}</option>)}
          </select>}
          <div className="cart-total"><span>{t[32]}</span><strong>{total === null ? '—' : money(total)}</strong></div>
          <button className="primary-button block" disabled={!picked.length || total === null} onClick={submitSale}>{t[14]}</button>
        </section>}
      </div>
      {tab === 1 && picked.length > 0 &&
        <CartJump panel={cartPanel} label={l[14]} count={picked.length} amount={total === null ? '—' : money(total)} />}
    </div>}
    {tab === 8 && <div className="page-enter"><div className="page-heading"><div><p className="section-caption">{t[2]}</p><h1>{t[17]}</h1></div></div>
      <div className="staff-grid">{staff.map(person => <article className="staff-card" key={person.name}>
        <div className="staff-identity"><span className={'staff-avatar ' + person.tone}>{person.initials}</span><div><strong>{person.name}</strong><small>{t[19 + person.role]}</small></div><span className="status-chip positive">{t[18]}</span></div>
        <div className="staff-metrics"><div><small>{t[7]}</small><strong>{person.sales}</strong></div><div><small>{d[1]}</small><strong>{money(person.total)}</strong></div></div>
        <details><summary>{t[22]}<ChevronRight size={16} /></summary><p>{person.role === 2 ? l[3] : l[1]}</p></details>
        <details><summary>{t[23]}<ChevronRight size={16} /></summary><p>{t[24]}</p></details>
      </article>)}</div>
    </div>}
    {tab===5&&pageVisible&&<SettingsHub sections={{10:<PrinterSetup scope="demo" lang={lang} value={printer} update={setup}/>,11:preview}} lang={lang} prefs={{dark,theme:setDark,language:setLang,...paletteControls}} shop={words[0]} profile="Aziza" role={t[19]} actions={{4:()=>window.dispatchEvent(new Event('tv-notice-settings'))}}>
      {!standalone && <a className="download-link" href="/downloads/TOVARIX.html" download><Download size={17} />{t[26]}</a>}
      <PlanCarousel lang={lang}/>
    </SettingsHub>}
    {tab === 14 && <div className="page-enter"><h1>{t[7]}</h1>{[...state.sales].reverse().slice(0, 24).map(s => <article className="activity-row" key={s.id}><span className="panel-icon green"><ReceiptText size={17} /></span><div><strong>{t[33]}</strong><small>{new Date(s.date).toLocaleString(lang)}</small></div><strong>{money(s.total)}</strong>{s.items&&<button onClick={()=>showSlip(s)}>PDF</button>}</article>)}</div>}
    {(tab===4||tab===6)&&<section className="demo-ledger">
      <h1>{pages[tab]}</h1>
      <p>{words[4]} · <strong>{money(debts.reduce((sum,debt)=>sum+debt,0))}</strong></p>
      {customers.map((customer,index)=><article className="activity-row" key={customer}>
        <div><strong>{customer}</strong><small>{money(debts[index])}</small></div>
        {debts[index]>0&&<form onSubmit={e=>{
          e.preventDefault();
          const amount=Number(new FormData(e.currentTarget).get('amount'));
          if(!Number.isSafeInteger(amount)||amount<=0||amount>debts[index])return;
          save({...state,debts:debts.map((debt,i)=>i===index?debt-amount:debt)});
          e.currentTarget.reset();setStatus(words[6]);
        }}>
          <input name="amount" type="number" min={1} max={debts[index]} required aria-label={words[5]}/>
          <button>{words[5]}</button>
        </form>}
      </article>)}
    </section>}
    {tab===9&&<section className="demo-ledger"><h1>TOVARIX AI</h1><p>{words[7]}</p><small>{words[10]}</small>
      <DemoCommerce lang={lang} items={state.products.map(p=>({id:p.id,name:p.names[loc],stock:p.stock,attributes:{unit:unitName(p.unit)}}))}/>
      <p><button onClick={()=>showAnswer(true)}>{words[8]}</button></p>
      {answer&&<article className="activity-row"><div><strong>{d[1]} · {money(sales.reduce((sum,s)=>sum+s.total,0))}</strong><small>{words[9]}</small></div></article>}
    </section>}
    {tab===11&&preview}
    {tab===12&&<form className="expense-entry" onSubmit={e=>{
      e.preventDefault();
      const amount=Number(new FormData(e.currentTarget).get('amount'));
      if(Number.isSafeInteger(amount)&&amount>0&&amount<=1000000000){
       save({...state,extraExpenses:[...state.extraExpenses??[],amount]});e.currentTarget.reset();
      }
    }}><input type="number" name="amount" aria-label="UZS" placeholder="UZS" required min="1" max="1000000000"/><button>+ {pages[12]}</button></form>}
    {tab===12&&state.extraExpenses?.map((v,i)=><p key={i}>{money(v)}</p>)}
    {tab===12&&<section className="demo-ledger"><h1>{pages[12]}</h1>{[['Ijara / Аренда / Rent',125000],['Yetkazish / Доставка / Delivery',60000]].map(([title,amount])=>
      <article className="activity-row" key={title}><strong>{String(title).split(' / ')[loc]}</strong><span>{money(Number(amount))}</span></article>)}
    </section>}
    {(tab===10||tab===3)&&<details className="count-stock" open={tab===10}>
      <summary>{tab===10?receiving:counting}</summary>
      <form className="purchase-entry" onSubmit={e=>{
       e.preventDefault();
       const form=e.currentTarget,data=new FormData(form);
       const p=state.products.find(item=>item.id===data.get('id'));
       const qty=milli(String(data.get('amount')));
       if(!p||qty===null||(!measured(p.unit)&&qty%1000n!==0n)){setError(t[36]);return}
       const stock=(Number(qty)+(tab===10?Math.round(p.stock*1000):0))/1000;
       if(stock>1000000||stock<(cart[p.id]||0)){setError(t[36]);return}
       save({...state,products:state.products.map(item=>item.id===p.id?{...p,stock}:item)});
       setError('');setStatus(p.names[loc]+' · '+stock+' '+unitLabel(p.unit,lang));form.reset();
      }}>
       <select required name="id" aria-label={pages[2]}>{state.products.map(p=><option key={p.id} value={p.id}>{p.names[loc]} · {p.stock} {unitLabel(p.unit,lang)}</option>)}</select>
       <input required name="amount" type="number" step=".001" min={tab===10?.001:0} max="1000000" placeholder={t[30]} aria-label={t[30]}/>
       <button>{tab===10?receiving:counting}</button>
      </form>
    </details>}
    {[7,13].includes(tab) && <div className="page-enter"><h1>{pages[tab]}</h1><p className="empty-state">{t[24]}</p></div>}
    </>;
  }
  return <main className={'workspace demo-workspace ' + (dark ? 'dark' : 'light')} data-palette={paletteControls.palette}>
    <AppNavigation labels={!!Studio} quick={[1,2,3,10,12,15]} scan={()=>{change(1);requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('form.demo-scan input')?.focus())}} desktop account="demo" pages={pages} tab={tab} go={change} lang={lang} online={false} profile="Aziza" role={t[19]} noticeScope="demo" access={id=>[7,13].includes(id)?'hidden':'open'} alerts={[...expiryNotices(lots,lang,()=>change(3)),...critical.map(p=>stockNotice(lang,p,()=>{change(3);setQuery(p.name)}))]} />
    <div className="demo-banner"><CircleAlert size={16} /><strong>{t[0]}</strong><span>{t[1]} · {words[11]}</span></div>
    {!standalone&&tab===0&&<><PublicPresentation demo={()=>change(1)}/><div className="demo-actions"><button className="primary-button" onClick={()=>change(1)}>{words[3]}</button><a href={signupUrl}>{t[34]}</a></div></>}
    {status && <p className="success-note" role="status">{status}</p>}
    {error && <p role="alert">{error}</p>}
    {visited.map(page=><div key={page} data-screen={page} hidden={page!==tab}>{renderPage(page,page===tab)}</div>)}
    {slip?.items&&!label&&<section className="receipt" style={{width:printer.width+'mm'}}>
      {printer.logo&&<img className="slip-logo" alt="DEMO" src={printer.logo}/>}
      <pre style={{whiteSpace:'pre-wrap',font:'inherit'}}>{receiptText({id:slip.id,created_at:slip.date,items:slip.items,total:slip.total,cash:slip.payment==='cash'?slip.total:0,card:slip.payment==='card'?slip.total:0,credit:slip.payment==='credit'},words[0]+' · DEMO',t[2],lang,{...printer,cashier:'Aziza',brand:true})}</pre>
      <div className="no-print controls"><button onClick={()=>window.print()}>PDF · {printer.width} mm</button><button aria-label={l[0]} onClick={()=>showSlip(undefined)}>×</button></div>
    </section>}
    {Studio&&label&&<ScreenRecovery lang={lang} resetKey={label.id} onClose={()=>setLabel(undefined)}><Suspense fallback={<ScreenLoading lang={lang} section="labels"/>}>
      <Studio key={label.id} items={[{...label,barcode:label.code,name:label.names[loc],attributes:{unit:unitName(label.unit)}}]} shop={t[2]} lang={lang} close={()=>setLabel(undefined)}/>
    </Suspense></ScreenRecovery>}
  </main>;
}

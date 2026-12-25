import {useState} from 'react';
import {dailyChart} from './analytics-stats';
import './business-night.css';
import { Counter } from './Counter';
import { ShoppingBag, Activity, ArrowDownLeft, ArrowUpRight, Boxes, CircleAlert, Clock3, Landmark, ReceiptText, Wallet, ScanLine, Plus, Users, Sparkles } from 'lucide-react';
import type { Language } from './labels';

export const dashboardCopy = {
  uz: ['Savdo ko‘rsatkichlari', 'Tushum', 'Yalpi foyda', 'Savdolar', 'Ombor qiymati', 'Savdo dinamikasi', 'So‘nggi operatsiyalar', 'Bugun', '7 kun', '30 kun', 'Kritik qoldiq', 'Kassa smenasi', 'Ochiq', 'Yopiq', 'Kassadagi boshlang‘ich naqd', 'Xarajatlar', 'Hali operatsiyalar yo‘q', 'Sotuv', 'Filial', 'Davr', 'Sotuvlar ro‘yxati', 'Omborni ochish', 'Tanlangan davr', 'Joriy qoldiq', 'Qaytarilgan'],
  ru: ['Показатели магазина', 'Выручка', 'Валовая прибыль', 'Продажи', 'Стоимость запасов', 'Динамика продаж', 'Последние операции', 'Сегодня', '7 дней', '30 дней', 'Критические остатки', 'Кассовая смена', 'Открыта', 'Закрыта', 'Наличные при открытии', 'Расходы', 'Операций пока нет', 'Продажа', 'Филиал', 'Период', 'Список продаж', 'Открыть склад', 'За выбранный период', 'Текущие остатки', 'Возврат'],
  en: ['Store overview', 'Revenue', 'Gross profit', 'Sales', 'Inventory value', 'Sales activity', 'Recent activity', 'Today', '7 days', '30 days', 'Critical stock', 'Register shift', 'Open', 'Closed', 'Opening cash', 'Expenses', 'No activity yet', 'Sale', 'Branch', 'Period', 'View sales', 'Open inventory', 'Selected period', 'Current inventory', 'Returned'],
} as const;

export type DashboardData = {
  revenue: number; profit: number | null; count: number; inventoryValue: number | null;
  expenses: number | null;
  openingCash: number | null;
  currentCash?: number | null;
  critical: { id: string; name: string; quantity: number }[];
  days: { date: Date; value: number }[];
  recent: { id: string; date: string; total: number; title: string; returned?: boolean }[];
};

export function Dashboard({ data, lang, days, setDays, storeName, money, go, canSell = true, canReview = true, limited = false, profile, shortcuts }: {
  data: DashboardData; lang: Language; days: number; setDays: (days: number) => void; storeName: string;
  money: (value: number) => string; go: (page: number) => void; limited?: boolean; canSell?: boolean; canReview?: boolean; profile?:string;shortcuts?:Partial<Record<'scan'|'product'|'customer'|'ai',()=>void>>;
}) {
  const t = dashboardCopy[lang];
  const greeting = { uz: 'Assalomu alaykum', ru: 'Здравствуйте', en: 'Welcome' }[lang];
  const newSale = { uz: 'Yangi savdo', ru: 'Новая продажа', en: 'New sale' }[lang];
  const shortLabels={uz:['Skaner','Tovar qo‘shish','Mijozlar','TOVARIX AI','Sotishni boshlash','Bugungi natija'],ru:['Сканер','Добавить товар','Клиенты','TOVARIX AI','Начать продажу','Результаты'],en:['Scanner','Add product','Customers','TOVARIX AI','Start selling','Results']}[lang];
  const firstName=profile&&!profile.includes('@')?profile.trim().split(/\s+/)[0]:undefined;
  const actions=[{id:'scan',label:shortLabels[0],icon:ScanLine},{id:'product',label:shortLabels[1],icon:Plus},{id:'customer',label:shortLabels[2],icon:Users}] as const;
  const chartCopy={
    uz:{selected:'Tanlangan kun',best:'Ko‘rinadigan davrdagi eng yuqori tushum',hint:'Tafsilot uchun kunni bosing. Barcha kunlarni ko‘rish uchun yon tomonga suring.',empty:'Bu davrda tushum qayd etilmagan.'},
    ru:{selected:'Выбранный день',best:'Максимальная выручка среди показанных дней',hint:'Нажмите на день для подробностей. Листайте вбок, чтобы увидеть все дни.',empty:'За этот период выручка не зафиксирована.'},
    en:{selected:'Selected day',best:'Highest revenue among displayed days',hint:'Tap a day for details. Swipe sideways to see every day.',empty:'No revenue recorded for this period.'},
  }[lang];
  const [daySelection,chooseDay]=useState<string>();
  const chart=dailyChart(data.days);
  const selectedDay=chart.points.find(point=>point.date.toISOString()===daySelection)??chart.points.at(-1);
  const chartDate=(date:Date)=>date.toLocaleDateString(lang,{timeZone:'Asia/Tashkent',day:'numeric',month:'short',year:'numeric'});
  const countFormat = new Intl.NumberFormat(lang).format;
  const metrics = [
    { icon: Wallet, label: t[1], value: data.revenue, tone: 'blue', note: t[22] },
    { icon: ArrowUpRight, label: t[2], value: data.profit, tone: 'green', note: t[22] },
    { icon: ReceiptText, label: t[3], value: data.count, format: countFormat, tone: 'violet', note: t[22] },
    { icon: ReceiptText, label: ({uz:'O‘rtacha chek',ru:'Средний чек',en:'Average receipt'})[lang],
      value: data.count ? Math.round(data.revenue / data.count) : null, tone: 'blue', note: t[22] },
    { icon: Boxes, label: t[4], value: data.inventoryValue, tone: 'amber', note: t[23] },
  ];
  return <div className="dashboard page-enter">
    <div className="page-heading"><div><p className="section-caption">{greeting}{firstName ? ', '+firstName : ''} · <strong className="branch-caption">{storeName}</strong></p><h1>{t[0]}</h1></div>
      <div className="dashboard-actions"><label className="period-filter"><Clock3 size={16} /><select aria-label={t[19]} value={days} onChange={e => setDays(Number(e.target.value))}>
        <option value={1}>{t[7]}</option><option value={7}>{t[8]}</option><option value={30}>{t[9]}</option>
      </select></label></div>
    </div>
    {canSell&&<button type="button" className="retail-organic-sale" aria-label={newSale} onClick={()=>go(1)}>
      <span className="retail-organic-sale-copy"><span className="retail-organic-shift">{t[11]} · {data.openingCash===null?t[13]:t[12]}</span><strong>{newSale}</strong><span>{shortLabels[4]}</span></span>
      <span className="retail-organic-sale-icon"><ShoppingBag size={30}/></span>
    </button>}
    {shortcuts&&actions.some(a=>shortcuts[a.id])&&<div className="retail-organic-shortcuts">{actions.map(({id,label,icon:Icon})=>shortcuts[id]&&<button type="button" key={id} onClick={shortcuts[id]}><span><Icon size={20}/></span>{label}</button>)}</div>}
    <div className="retail-organic-title"><h2>{shortLabels[5]}</h2></div>
    {limited && <small className="data-note">{lang === 'ru' ? 'По последним 250 доступным продажам филиала' : lang === 'uz' ? 'Filialning oxirgi 250 ta mavjud savdosi' : 'Based on the latest 250 visible sales for this branch'}</small>}
    <div className="metrics-grid">{metrics.map(({ icon: Icon, label, value, tone, note, format }) => <article className="metric-card" key={label}>
      <span className={'metric-icon ' + tone}><Icon size={19} /></span><span className="metric-label">{label}</span>
      <strong>{value===null?'—':<Counter amount={value} format={format??money}/>}</strong><small>{note === t[22] ? (days === 1 ? t[7] : days === 7 ? t[8] : t[9]) : note}</small>
    </article>)}</div>
    {shortcuts?.ai&&<button type="button" className="retail-organic-ai" onClick={shortcuts.ai}><span><Sparkles size={22}/></span><strong>{shortLabels[3]}</strong></button>}
    <div className="dashboard-columns">
      <section className="dash-panel sales-chart">
        <div className="panel-heading"><div><span className="panel-icon blue"><Activity size={17} /></span><h2>{t[5]}</h2></div><span className="chart-key"><i />{data.days.length === 7 ? t[8] : t[9]}</span></div>
        {chart.points.every(point=>point.value===0)?<p className="empty-state">{chartCopy.empty}</p>:<>
          <div className="tvx-chart-summary" aria-live="polite">{selectedDay&&<div className="tvx-chart-pick"><span>{chartCopy.selected} · {chartDate(selectedDay.date)}</span><strong>{money(selectedDay.value)}</strong></div>}
            {chart.best&&<div className="tvx-chart-best"><span>{chartCopy.best}</span><strong>{money(chart.best.value)}</strong><small>{chartDate(chart.best.date)}</small></div>}</div>
          <p className="tvx-chart-help">{chartCopy.hint}</p>
          <div className="tvx-daily-chart" aria-label={t[5]}>
            {chart.points.map(point=>{
              const key=point.date.toISOString(),active=selectedDay?.date.toISOString()===key;
              return <button type="button" key={key} className="tvx-day-column" aria-label={chartDate(point.date)+' · '+money(point.value)} aria-pressed={active} onClick={()=>chooseDay(key)}>
                <span className="tvx-day-track" aria-hidden="true"><i className="tvx-day-zero" style={{top:chart.baseline+'%'}}/><i className={'tvx-day-bar '+(point.value<0?'tvx-day-negative':'')} style={{top:point.top+'%',height:point.height+'%'}}/></span>
                <small>{point.date.toLocaleDateString(lang,{timeZone:'Asia/Tashkent',day:'numeric',month:'short'})}</small>
              </button>
            })}
          </div>
        </>}
      </section>
      <section className="dash-panel shift-card">
        <div className="panel-heading"><div><span className="panel-icon blue"><Landmark size={17} /></span><h2>{t[11]}</h2></div></div>
        <span className={'status-chip ' + (data.openingCash === null ? 'neutral' : 'positive')}><i />{data.openingCash === null ? t[13] : t[12]}</span>
        {data.openingCash !== null && <div className="shift-line"><span>{t[14]}</span><strong>{money(data.openingCash)}</strong></div>}
        {data.currentCash != null && <div className="shift-line"><span>{lang === 'ru' ? 'Расчётные наличные' : lang === 'uz' ? 'Hisoblangan naqd pul' : 'Expected cash'}</span><strong>{money(data.currentCash)}</strong></div>}
        {data.expenses !== null && <div className="shift-line"><span>{t[15]}</span><strong>{money(data.expenses)}</strong></div>}
      </section>
      <section className="dash-panel">
        <div className="panel-heading"><div><span className="panel-icon blue"><ReceiptText size={17} /></span><h2>{t[6]}</h2></div>
          {canReview && <button className="text-button" onClick={() => go(14)}>{t[20]}</button>}</div>
        {data.recent.length ? data.recent.map(sale => <div className="activity-row" key={sale.id}>
          <span className={'panel-icon ' + (sale.returned ? 'amber' : 'green')}><ArrowDownLeft size={17} /></span>
          <div><strong>{sale.title}</strong><small>{new Date(sale.date).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' })}</small></div>
          <strong>{money(sale.total)}</strong>
        </div>) : <p className="empty-state">{t[16]}</p>}
      </section>
      <section className="dash-panel">
        <div className="panel-heading"><div><span className="panel-icon amber"><CircleAlert size={17} /></span><h2>{t[10]}</h2></div><span className="status-chip warning">{data.critical.length}</span></div>
        {data.critical.slice(0, 4).map(product => <div className="stock-alert-row" key={product.id}><span>{product.name}</span><span className="status-chip warning">{product.quantity}</span></div>)}
        <button className="text-button" onClick={() => go(3)}>{t[21]}</button>
      </section>
    </div>
  </div>;
}

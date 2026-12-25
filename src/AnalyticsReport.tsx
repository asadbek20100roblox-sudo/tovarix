import {useState} from 'react';
import { ArrowDownRight, ArrowUpRight, Banknote, ChartPie, ChevronDown, Coins, CreditCard, Equal, ReceiptText, Store, Users, Wallet, type LucideIcon } from 'lucide-react';
import {staffCopy} from './staff-login';
import { paymentMix, revenueChange, reportRangeText, filterReportRows, type ReportOrder } from './analytics-stats';
import { previousReportPeriod } from './report-period';
import { labels, type Language } from './labels';
import './analytics-report.css';

export type SalesReport = {
  totals:{sales:number;revenue:number;profit:number|null;cash:number;card:number};
  branches:{id:string;name:string;sales:number;revenue:number}[];
  operators:{operator_id:string;sales:number;revenue:number}[];
  popular:{id:string;name:string;units:number}[];
  slow:{id:string;name:string;units:number}[];
};
const words={
  uz:{mix:'Savdo tarkibi',cash:'Naqd',card:'Karta',balance:'Boshqa / nasiyaga',receipts:'Cheklar',average:'O‘rtacha chek',margin:'Marja',otherPeriod:'Oldingi davr',basis:'Oldingi davrga nisbatan',noSales:'Bu davrda savdo yo‘q.',noMix:'Bu davr uchun savdo ulushlarini ko‘rsatib bo‘lmaydi.',detail:'Batafsil',top:'Ommabop mahsulotlar',slow:'Sekin sotiladigan mahsulotlar',operators:'Xodimlar',quantity:'Miqdor',noRows:'Bu davr uchun ma’lumot yo‘q.',overview:'Savdo ko‘rsatkichlari',desc:'To‘lov turlarining jami savdodagi ulushi',cost:'Tannarx'},
  ru:{mix:'Структура продаж',cash:'Наличные',card:'Карта',balance:'Прочее / в долг',receipts:'Чеки',average:'Средний чек',margin:'Маржа',otherPeriod:'Предыдущий период',basis:'К предыдущему периоду',noSales:'За этот период продаж нет.',noMix:'За этот период доли продаж недоступны.',detail:'Подробнее',top:'Популярные товары',slow:'Медленно продаваемые товары',operators:'Сотрудники',quantity:'Количество',noRows:'За этот период нет данных.',overview:'Показатели продаж',desc:'Доли способов оплаты в выручке',cost:'Себестоимость'},
  en:{mix:'Sales mix',cash:'Cash',card:'Card',balance:'Other / on account',receipts:'Receipts',average:'Average receipt',margin:'Margin',otherPeriod:'Previous period',basis:'Compared with previous period',noSales:'No sales in this period.',noMix:'Sales shares are unavailable for this period.',detail:'Details',top:'Top products',slow:'Slow-moving products',operators:'Staff',quantity:'Quantity',noRows:'No data for this period.',overview:'Sales at a glance',desc:'Each payment type as a share of revenue',cost:'Cost of goods sold'}
} as const;
function Metric({label,value,Icon}:{label:string;value:string;Icon:LucideIcon}) {
  return <div className="ta-metric"><span><Icon size={18} aria-hidden="true"/>{label}</span><strong>{value}</strong></div>;
}
export function AnalyticsReport({report,previous,period,lang,showCost,operatorNames={}}:{operatorNames?:Readonly<Record<string,string>>;report:SalesReport;previous:SalesReport|null;period:{from:string;until:string};lang:Language;showCost:boolean}) {
  const w=words[lang], t=labels[lang], totals=report.totals;
  const number=new Intl.NumberFormat(lang), currency=new Intl.NumberFormat(lang,{style:'currency',currency:'UZS',maximumFractionDigits:0});
  const money=(v:number|null)=>v===null?'—':currency.format(v);
  const perc=(v:number)=>new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:1}).format(v);
  const delta=revenueChange(totals.revenue,previous?.totals.revenue??null);
  const Change=delta===null||delta===0?Equal:delta>0?ArrowUpRight:ArrowDownRight;
  const parts=paymentMix(totals);
  const ring=parts.map((part,i)=>({...part,start:parts.slice(0,i).reduce((s,p)=>s+p.share*100,0)}));
  const tenderIcons={cash:Banknote,card:CreditCard,balance:Wallet};
  const lists=[
    {title:w.top,items:report.popular.filter(p=>p.units>0).map(p=>({id:p.id,label:p.name,rank:p.units,value:w.quantity+': '+number.format(p.units)}))},
    {title:w.slow,items:report.slow.map(p=>({id:p.id,label:p.name,rank:p.units,value:w.quantity+': '+number.format(p.units)}))},
    {title:t[4],items:report.branches.map(b=>({id:b.id,label:b.name,rank:b.revenue,value:w.receipts+': '+number.format(b.sales)+' · '+money(b.revenue)}))},
    {title:w.operators,items:report.operators.map((o,i)=>({id:o.operator_id,label:operatorNames[o.operator_id] || `${staffCopy[lang].person} ${number.format(i+1)}`,rank:o.revenue,value:w.receipts+': '+number.format(o.sales)+' · '+money(o.revenue)}))},
  ];
  return <div className="ta-report">
    <header className="ta-head"><div className="ta-kicker"><Store size={17} aria-hidden="true"/>{w.overview}</div><p className="ta-range">{reportRangeText(period,lang)}</p>
      <h2>{t[29]}</h2><strong className="ta-revenue">{money(totals.revenue)}</strong>
      {previous&&<div className="ta-compare">
        {delta!==null&&<span className={'ta-delta '+(delta>0?'ta-up':delta<0?'ta-down':'')}><Change size={16} aria-hidden="true"/>{delta>0?'+':''}{perc(delta)}</span>}
        <div><span>{delta===null?w.otherPeriod:w.basis}</span><small>{reportRangeText(previousReportPeriod(period),lang)} · {money(previous.totals.revenue)}</small></div>
      </div>}
    </header>
    <div className="ta-top">
      <section className="ta-card ta-mix"><div className="ta-section-head"><ChartPie size={21} aria-hidden="true"/><h2>{w.mix}</h2></div><p>{w.desc}</p>
        {ring.length>0?<div className="ta-mix-grid"><div className="ta-donut" aria-hidden="true">
          <svg viewBox="0 0 112 112" focusable="false">{ring.map(p=><circle key={p.kind} cx="56" cy="56" r="46" pathLength="100" fill="none" strokeWidth="13" className={'ta-sector ta-pay-'+p.kind} transform="rotate(-90 56 56)" strokeDasharray={p.share<1?(p.share*100)+' '+(100-p.share*100):undefined} strokeDashoffset={-p.start}/>)}</svg>
          <div><ReceiptText size={17}/><strong>{number.format(totals.sales)}</strong><span>{w.receipts}</span></div>
        </div><dl className="ta-legend">{ring.map(p=>{const Icon=tenderIcons[p.kind];return <div key={p.kind}><dt><i className={'ta-swatch ta-pay-'+p.kind}/><Icon size={16} aria-hidden="true"/>{w[p.kind]}</dt><dd><strong>{perc(p.share)}</strong><span>{money(p.amount)}</span></dd></div>;})}</dl></div>:
        <div className="ta-empty" role="status">{totals.sales===0?w.noSales:w.noMix}</div>}
      </section>
      <div className="ta-kpis">
        <Metric Icon={ReceiptText} label={w.receipts} value={number.format(totals.sales)}/>
        <Metric Icon={CreditCard} label={w.average} value={money(totals.sales?Math.round(totals.revenue/totals.sales):null)}/>
        <Metric Icon={Coins} label={t[30]} value={money(totals.profit)}/>
        <Metric Icon={ChartPie} label={w.margin} value={totals.revenue&&totals.profit!==null?perc(totals.profit/totals.revenue):'—'}/>
        {showCost&&totals.profit!==null&&<Metric Icon={Wallet} label={w.cost} value={money(totals.revenue-totals.profit)}/>}
      </div>
    </div>
    <div className="ta-lists"><h2>{w.detail}</h2>{lists.map((list,i)=><ReportList key={i} {...{list,lang}} icon={i<2?ChartPie:i===2?Store:Users} metric={i<2?'quantity':'revenue'}/>)}</div>
  </div>;
}

const browseCopy={
 uz:{search:'Nomi bo‘yicha qidirish',order:'Saralash',original:'Hisobot tartibi',highQuantity:'Miqdori ko‘p',lowQuantity:'Miqdori kam',highRevenue:'Tushumi ko‘p',lowRevenue:'Tushumi kam',result:'Topildi',noMatch:'Qidiruv bo‘yicha natija yo‘q.',clear:'Tozalash'},
 ru:{search:'Поиск по названию',order:'Сортировка',original:'Как в отчёте',highQuantity:'Сначала больше продаж',lowQuantity:'Сначала меньше продаж',highRevenue:'Сначала высокая выручка',lowRevenue:'Сначала низкая выручка',result:'Найдено',noMatch:'По запросу ничего не найдено.',clear:'Сбросить'},
 en:{search:'Search by name',order:'Sort',original:'Report order',highQuantity:'Highest quantity',lowQuantity:'Lowest quantity',highRevenue:'Highest revenue',lowRevenue:'Lowest revenue',result:'Matches',noMatch:'No search matches.',clear:'Reset'},
} as const;
function ReportList({list,lang,icon:Icon,metric}:{list:{title:string;items:{id:string;label:string;value:string;rank:number}[]};lang:Language;icon:LucideIcon;metric:'quantity'|'revenue'}){
 const copy=browseCopy[lang], w=words[lang];
 const [query,setQuery]=useState(''),[order,setOrder]=useState<ReportOrder>('original');
 const found=filterReportRows(list.items,query,order,lang);
 const options={original:copy.original,high:metric==='quantity'?copy.highQuantity:copy.highRevenue,low:metric==='quantity'?copy.lowQuantity:copy.lowRevenue};
 return <details className="ta-list"><summary><Icon size={18} aria-hidden="true"/><span>{list.title}</span><small className="ta-list-count">{new Intl.NumberFormat(lang).format(list.items.length)}</small><ChevronDown size={17} aria-hidden="true"/></summary>
   {list.items.length? <>
     <div className="ta-browse-controls">
       <label><span>{copy.search}</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label={list.title+': '+copy.search}/></label>
       <label><span>{copy.order}</span><select value={order} onChange={e=>setOrder(e.target.value as ReportOrder)} aria-label={list.title+': '+copy.order}>{(['original','high','low'] as const).map(id=><option key={id} value={id}>{options[id]}</option>)}</select></label>
     </div>
     {(query||order!=='original')&&<div className="ta-browse-state"><small role="status">{copy.result}: {found.length}/{list.items.length}</small><button type="button" onClick={()=>{setQuery('');setOrder('original')}}>{copy.clear}</button></div>}
     {found.length?<ul>{found.map(row=><li key={row.id}><b>{row.label}</b><span>{row.value}</span></li>)}</ul>:<p>{copy.noMatch}</p>}
   </>:<p>{w.noRows}</p>}
 </details>;
}

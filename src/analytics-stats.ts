/** Presentation only: use the server's period and refund-adjusted report totals. */
type TenderTotals = {revenue:number;cash:number;card:number};
type Part = {kind:'cash'|'card'|'balance';amount:number;share:number};
export function paymentMix({revenue,cash,card}:TenderTotals):Part[] {
  if (![revenue,cash,card].every(v=>Number.isSafeInteger(v)&&v>=0) || revenue<=0 || cash>revenue-card) return [];
  return ([['cash',cash],['card',card],['balance',revenue-cash-card]] as const)
    .filter(([,amount])=>amount>0).map(([kind,amount])=>({kind,amount,share:amount/revenue}));
}
export function revenueChange(current:number,previous:number|null) {
  if(previous===null||!Number.isFinite(previous)||previous<=0||!Number.isFinite(current))return null;
  return (current-previous)/previous;
}
export function reportRangeText(period:{from:string;until:string},locale:string) {
  const fmt=new Intl.DateTimeFormat(locale,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  const first=Date.parse(period.from+'T00:00:00Z'),last=Date.parse(period.until+'T00:00:00Z')-86400000;
  return first===last?fmt.format(first):fmt.format(first)+' – '+fmt.format(last);
}

// These starters are local, editable drafts. Never execute a question automatically.
export type PromptPeriod='today'|'yesterday'|'week'|'month'|'custom';
export const promptStarters = [
  {id:'today-sales',group:'sales',period:'today',text:{uz:'Bugungi savdolarni tahlil qil.',ru:'Проанализируй сегодняшние продажи.',en:'Analyze today’s sales.'}},
  {id:'week-report',group:'sales',period:'week',text:{uz:'Oxirgi 7 kunlik savdolar va foyda bo‘yicha qisqa hisobot tuz.',ru:'Подготовь краткий отчёт о продажах и прибыли за 7 дней.',en:'Prepare a concise seven-day sales and profit report.'}},
  {id:'month-revenue',group:'sales',period:'custom',text:{uz:'Shu oy boshidan beri tushumni tahlil qil.',ru:'Проанализируй выручку с начала календарного месяца.',en:'Analyze revenue since the start of this calendar month.'}},
  {id:'profit',group:'finance',period:'week',text:{uz:'Oxirgi 7 kunlik yalpi foydani tushuntir. Ma’lumot yetarli bo‘lmasa, ayt.',ru:'Объясни валовую прибыль за 7 дней. Отметь недостающие данные.',en:'Explain gross profit over seven days. Point out missing data.'}},
  {id:'expenses',group:'finance',period:'week',text:{uz:'Oxirgi 7 kunlik qayd etilgan xarajatlarni tahlil qil.',ru:'Разбери зарегистрированные расходы за 7 дней.',en:'Analyze recorded expenses over seven days.'}},
  {id:'debts',group:'finance',period:'week',text:{uz:'Mavjud qarzdorlikning umumiy holatini ko‘rsat.',ru:'Покажи общую картину текущей задолженности.',en:'Summarize current outstanding debts.'}},
  {id:'top-products',group:'stock',period:'week',text:{uz:'Oxirgi 7 kun ichida eng ko‘p sotilgan mahsulotlar qaysilar?',ru:'Какие товары чаще всего покупали за 7 дней?',en:'Which products sold most over seven days?'}},
  {id:'low-stock',group:'stock',period:'week',text:{uz:'Qoldig‘i kamaygan mahsulotlarni aniqlashga yordam ber.',ru:'Помоги определить товары с низким остатком.',en:'Help identify low-stock products.'}},
  {id:'forecast',group:'stock',period:'week',text:{uz:'7 kunlik ma’lumot asosida xaridlarni qanday rejalash mumkin? Taxminlarni alohida ko‘rsat.',ru:'Как спланировать закупки по данным 7 дней? Отдели оценки от фактов.',en:'How should I plan purchases from seven-day data? Separate estimates from facts.'}},
] as const;
export type PromptStarterId=typeof promptStarters[number]['id'];
export function promptSelection(id:PromptStarterId,lang:'uz'|'ru'|'en',today:string){
  const item=promptStarters.find(entry=>entry.id===id)!;
  return {prompt:item.text[lang],period:item.period,...(item.period==='custom'?{from:today.slice(0,8)+'01',through:today}:{})};
}
export function insertPrompt(draft:string,prompt:string,mode:'append'|'replace'){
 return mode==='append'&&draft.trim()?draft+'\n\n'+prompt:prompt;
}

const safeAmount=(value:unknown):number|null=>typeof value==='number'&&Number.isSafeInteger(value)?value:null;
export function aiContextRows(data:unknown){
 const value=data as {current_7_days?:{revenue?:unknown;profit?:unknown};previous_7_days?:{revenue?:unknown;profit?:unknown};recorded_expenses_7_days?:unknown}|null;
 const current=value?.current_7_days;
 if(!current||typeof current!=='object')return [];
 const previous=value?.previous_7_days;
 const row=(key:'revenue'|'profit'|'expenses',a:unknown,b:unknown)=>{
   const current=safeAmount(a),previous=safeAmount(b);
   return {key,current,previous,delta:current===null?null:revenueChange(current,previous)};
 };
 return [row('revenue',current.revenue,previous?.revenue),...(safeAmount(current.profit)!==null?[row('profit',current.profit,previous?.profit)]:[]),row('expenses',value?.recorded_expenses_7_days,null)];
}

export type ReportOrder='original'|'high'|'low';
export function filterReportRows<T extends {label:string;rank:number}>(rows:readonly T[],query:string,order:ReportOrder,locale?:string):T[]{
 const needle=query.trim().toLocaleLowerCase(locale);
 const result=rows.filter(row=>row.label.toLocaleLowerCase(locale).includes(needle));
 if(order!=='original')result.sort((a,b)=>order==='high'?b.rank-a.rank:a.rank-b.rank);
 return result;
}

export function dailyChart<T extends {date:Date;value:number}>(data:readonly T[]){
 const values=data.filter(point=>Number.isFinite(point.value)&&Number.isFinite(point.date.getTime()));
 const maximum=Math.max(0,...values.map(point=>point.value)),min=Math.min(0,...values.map(point=>point.value));
 const scale=maximum-min||1, baseline=maximum*100/scale;
 const points=values.map(point=>({...point,top:point.value>=0?baseline-point.value*100/scale:baseline,height:Math.abs(point.value)*100/scale}));
 const best=values.reduce<T|undefined>((current,point)=>!current||point.value>current.value?point:current,undefined);
 return {baseline,points,best};
}

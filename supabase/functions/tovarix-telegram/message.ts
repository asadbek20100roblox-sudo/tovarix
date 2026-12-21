const words={
 uz:['Kunlik hisobot','Haftalik hisobot','Oylik hisobot','Sinov hisoboti','Savdolar','Tushum','Foyda (xarajatlardan so‘ng)','Xarajat','Joriy mijoz qarzi','O‘rtacha chek','Yaroqlilik muddati','Kam qoldiq','Smena yopildi','Chegirma','Qaytarish','Qarz'],
 ru:['Отчёт за день','Отчёт за неделю','Отчёт за месяц','Тестовый отчёт','Продажи','Выручка','Прибыль после расходов','Расходы','Текущий долг клиентов','Средний чек','Годен до','Мало на складе','Смена закрыта','Скидка','Возврат','Долг'],
 en:['Daily report','Weekly report','Monthly report','Test report','Sales','Revenue','Profit after expenses','Expenses','Outstanding customer debt','Average ticket','Expires on','Low stock','Shift closed','Discount','Refund','Debt']
};
export function message({event,detail:d}:{event:string;detail:Record<string,unknown>}){
 const lang=d.locale==='ru'||d.locale==='en'?d.locale:'uz';
 const t=words[lang];
 const n=['daily','weekly','monthly','test'].indexOf(event);
 const format=(v:unknown)=>typeof v==='string'&&/^-?\d+$/.test(v)?BigInt(v).toLocaleString(lang):
   typeof v==='number'&&Number.isFinite(v)?v.toLocaleString(lang):'—';
 const clean=(v:unknown)=>String(v??'').replace(/[\u0000-\u001f\u202a-\u202e]/g,' ').slice(0,200);
 const shop='TOVARIX · '+clean(d.shop)+'\n';
 if(n>=0){
  const fields=d.from?['count','revenue','profit','expenses','debt','average']:['count','revenue'];
  return shop+t[n]+' · '+(d.from&&d.from!==d.day?d.from+' – ':'')+d.day+'\n'+fields.map((key,i)=>t[i+4]+': '+format(d[key])+(i&&d[key]!=null?' UZS':'')).join('\n');
 }
 if(event==='expiry'||event==='low_stock')return shop+[clean(d.store),clean(d.name),format(d.quantity)+' '+clean(d.unit||'dona'),event==='expiry'?t[10]+' '+d.day:t[11]].filter(Boolean).join(' · ');
 const title=t[12+['shift','discount','refund','debt'].indexOf(event)];
 return shop+title+(d.closing!=null||d.amount!=null?' · '+format(d.closing??d.amount)+' UZS':'');
}

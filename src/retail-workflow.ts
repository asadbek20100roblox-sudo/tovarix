// Pure presentation helpers. Server-authorized price and sale calculations stay unchanged.
const cashDigits = /^\d{0,15}$/;
export function addCashNotes(raw:string, note:number):string|null {
  if(!cashDigits.test(raw)||!Number.isSafeInteger(note)||note<=0)return null;
  const result=(BigInt(raw||'0')+BigInt(note)).toString();
  return result.length<=15?result:null;
}
export function remainingInput(available:number):string|null {
  const scaled=available*1000,units=Math.round(scaled);
  if(!Number.isFinite(available)||units<1||units>1_000_000_000||Math.abs(units-scaled)>0.000001)return null;
  return String(units/1000);
}
export function mergeVisibleSelection(prior:string[],visible:string[]):string[]{
  return [...new Set([...prior,...visible])].slice(0,500);
}
export const lotFilters=['all','week','expired'] as const;
export type LotFilter=typeof lotFilters[number];
const day=86400000;
function dateStamp(value:string){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const stamp=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value?stamp:null;
}
export function expiryDays(value:string,today:string):number|null{
  const expires=dateStamp(value),current=dateStamp(today);
  return expires===null||current===null?null:(expires-current)/day;
}
export function visibleLots<T extends {expires_on:string}>(lots:T[],filter:LotFilter,today:string):T[]{
  return lots.map(lot=>({lot,days:expiryDays(lot.expires_on,today)}))
    .filter(({days})=>filter==='all'||days!==null&&(filter==='week'?days>=0&&days<=7:days<0))
    .sort((a,b)=>(a.days??Number.MAX_SAFE_INTEGER)-(b.days??Number.MAX_SAFE_INTEGER)).map(({lot})=>lot);
}

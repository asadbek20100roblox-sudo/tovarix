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

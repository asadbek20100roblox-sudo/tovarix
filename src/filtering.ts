export type Criteria = Partial<Record<'sort'|'name'|'code'|'category'|'min'|'max'|'stockMin'|'stockMax'|'availability'|'debt'|'from'|'to'|'method'|'status',string>>;
export function range(value:number,min?:string,max?:string) {
  return (!min||value>=Number(min))&&(!max||value<=Number(max));
}
export function contains(text:string,part?:string) {
  return !part||text.toLowerCase().includes(part.trim().toLowerCase());
}
export function productMatch(p:{name:string;price:number;barcode:string;alias?:string;attributes?:Record<string,string>},qty:number,f:Criteria) {
  return contains(p.name,f.name)&&contains(p.barcode+' '+(p.alias??''),f.code)
    &&(!f.category||p.attributes?.category===f.category)
    &&range(p.price,f.min,f.max)&&range(qty,f.stockMin,f.stockMax)
    &&(!f.availability||(qty>0)===(f.availability==='yes'));
}
export function customerMatch(name:string,balance:string|undefined,f:Criteria) {
  if(!contains(name,f.name))return false;
  if(!f.debt&&!f.min&&!f.max)return true;
  if(balance===undefined)return false;
  const amount=BigInt(balance);
  return (!f.debt||(amount>0n)===(f.debt==='yes'))&&(!f.min||amount>=BigInt(f.min))&&(!f.max||amount<=BigInt(f.max));
}
export function saleMatch(s:{created_at:string;total:number;cash?:number;card?:number;credit?:boolean;sale_returns?:unknown;partial_returns?:{total:number}[]},f:Criteria) {
  const full=Array.isArray(s.sale_returns)?s.sale_returns.length>0:!!s.sale_returns;
  const returned=(s.partial_returns??[]).reduce((sum,r)=>sum+Number(r.total),0);
  const status=full||returned>0&&returned>=s.total?'returned':s.partial_returns?.length?'partial':'sold';
  const cash=Number(s.cash)>0,card=Number(s.card)>0;
  const method=Number(cash)+Number(card)+Number(!!s.credit)>1?'mixed':s.credit?'credit':cash?'cash':card?'card':'';
  const stamp=Date.parse(s.created_at);
  return range(s.total,f.min,f.max)&&(!f.method||f.method===method)&&(!f.status||f.status===status)
    &&(!f.from||stamp>=Date.parse(f.from+'T00:00:00+05:00'))
    &&(!f.to||stamp<Date.parse(f.to+'T00:00:00+05:00')+86400000);
}

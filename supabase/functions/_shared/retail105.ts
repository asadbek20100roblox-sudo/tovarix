// Server boundary. Construct orders from locked database rows, never callback bodies.
// No provider is enabled until its adapter and official sandbox credentials are provisioned.
type Provider='click'|'payme'|'uzum'|'uzqr';
type Order={provider:Provider;merchant:string;business:string;sale:string;event:string;kind:'capture'|'refund';amount:bigint};
type Gateway={
  verifySignedEvent:(raw:Uint8Array,headers:Headers)=>Promise<Order>;
  lookup:(event:string)=>Promise<Order & {final:boolean;currency:string}>;
};
function positive(n:bigint){if(typeof n!=='bigint'||n<1n||n>9223372036854775807n)throw Error('amount');return n}
export async function reconcile(order:Order,raw:Uint8Array,headers:Headers,provider:Gateway,
 commit:(params:Record<string,string>)=>Promise<boolean>){
 if(!order.event||!order.merchant||raw.length>65536)throw Error('invalid event');
 positive(order.amount);
 function match(r:Order){
  for(const key of ['provider','merchant','business','sale','kind','amount','event'] as const)
   if(order[key]!==r[key])throw Error('order mismatch');
 }
 match(await provider.verifySignedEvent(raw,headers));
 const status=await provider.lookup(order.event);
 if(!status.final||status.currency!=='UZS')throw Error('unconfirmed');
 match(status);
 return commit({p_business:order.business,p_sale:order.sale,p_provider:order.provider,
  p_event:order.event,p_kind:order.kind,p_amount:order.amount.toString()});
}
type FiscalLine={ikpu:string;pack:string;quantityMilli:bigint;unitTiyin:bigint;discountTiyin:bigint;vatBasisPoints:number;marks:string[]};
type Fiscal={request:string;registration:string;tin:string;kind:'sale'|'return';original?:string;lines:FiscalLine[];cash:bigint;card:bigint};
function secure(url:string,origin:string){
 const u=new URL(url);
 if(u.protocol!=='https:'||u.origin!==origin||u.username||u.password)throw Error('untrusted QR');
 return u.href;
}
export async function fiscalize(doc:Fiscal,adapter:{
 origin:string;issueOnce:(doc:Fiscal)=>Promise<{request:string;officialId:string;signature:string;total:bigint;url:string}>;
}){
 if(!doc.request||!doc.registration||!/^\d{9}(?:\d{5})?$/.test(doc.tin)||!doc.lines.length||
 !['sale','return'].includes(doc.kind)||(doc.kind==='return'&&!doc.original)||doc.cash<0n||doc.card<0n)throw Error('invalid receipt');
 let total=0n;
 for(const line of doc.lines){
  if(!/^\d{17}$/.test(line.ikpu)||!line.pack||!Number.isInteger(line.vatBasisPoints)||line.vatBasisPoints<0||line.vatBasisPoints>10000||line.discountTiyin<0n)throw Error('invalid fiscal item');
  const amount=(positive(line.quantityMilli)*positive(line.unitTiyin)+500n)/1000n;
  if(amount<line.discountTiyin)throw Error('discount');
  total+=amount-line.discountTiyin;
 }
 if(positive(total)!==doc.cash+doc.card)throw Error('tender mismatch');
 const r=await adapter.issueOnce(doc);
 if(!r.signature||!r.officialId||r.total!==total||r.request!==doc.request)throw Error('unconfirmed fiscal receipt');
 return {...r,url:secure(r.url,adapter.origin)};
}
export async function paymentLink(order:Order,adapter:{origin:string;createOnce:(o:Order)=>Promise<{order:Order;url:string;expires:number}>}){
 if(order.kind!=='capture'||!order.merchant||!order.event)throw Error('invalid intent');
 positive(order.amount);
 const r=await adapter.createOnce({...order});
 if(!Number.isFinite(r.expires)||r.expires<=Date.now()||Object.keys(order).some(k=>r.order[k as keyof Order]!==order[k as keyof Order]))throw Error('invalid QR');
 return secure(r.url,adapter.origin);
}

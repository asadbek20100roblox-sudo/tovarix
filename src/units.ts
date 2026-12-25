import type {Language} from './labels';
export const units=[
 ...['dona','juft','o‘nlik','to‘plam','qadoq','quti','qop','rulon','blok','butilka','banka'].map(id=>({id,base:id,category:'count',factor:1,digits:0,active:true})),
 ...[['kg','g',1000,'mass'],['g','g',1,'mass'],['t','g',1000000,'mass'],['litr','ml',1000,'volume'],['ml','ml',1,'volume'],['m','mm',1000,'length'],['cm','mm',10,'length'],['mm','mm',1,'length'],['m²','m²',1,'area'],['m³','ml',1000000,'volume']].map(([id,base,factor,category])=>({id:String(id),base:String(base),category:String(category),factor:Number(factor),digits:3,active:true}))
];
export function unitName(value?:string){
 const v=value?.trim().toLowerCase();
 return !v||v==='piece'?'dona':v==='l'?'litr':v;
}
// Presentation only: never use a localized label as a saved unit id.
const translatedUnits:Record<string,readonly [string,string]>={
 dona:['шт.','pcs'],juft:['пара','pair'],'o‘nlik':['10 шт.','10 pcs'],'to‘plam':['набор','set'],
 qadoq:['упак.','pack'],quti:['кор.','box'],qop:['меш.','bag'],rulon:['рул.','roll'],
 blok:['блок','block'],butilka:['бут.','bottle'],banka:['банка','jar'],
 kg:['кг','kg'],g:['г','g'],t:['т','t'],litr:['л','L'],ml:['мл','mL'],
 m:['м','m'],cm:['см','cm'],mm:['мм','mm'],'m²':['м²','m²'],'m³':['м³','m³']
};
export function unitLabel(value:string|undefined,lang:Language){
 const id=unitName(value);
 return lang==='uz'||!Object.hasOwn(translatedUnits,id)?id:translatedUnits[id][lang==='ru'?0:1];
}
export function productCountLabel(count:number,lang:Language){
 const n=count.toLocaleString(lang);
 return lang==='ru'?'Товаров: '+n:lang==='en'?'Products: '+n:n+' ta mahsulot';
}
export function milli(text:string){
 const m=/^(\d{1,7})(?:[.,](\d{1,3}))?$/.exec(text.trim());
 if(!m)return null;
 const q=BigInt(m[1])*1000n+BigInt((m[2]??'').padEnd(3,'0'));
 return q<=1000000000n?q:null;
}
export function quote(price:number,raw:string,tare:string,byMoney:boolean,fractional:boolean,existing=0){
 if(!Number.isSafeInteger(price)||price<=0)return null;
 const p=BigInt(price);
 const amount=byMoney&&/^\d{1,16}$/.test(raw)?BigInt(raw):null;
 if(byMoney&&!amount)return null;
 const step=fractional?1n:1000n;
 const gross=amount!==null?((amount*1000n+p*step/2n)/(p*step))*step:milli(raw);
 const box=milli(tare||'0');
 if(gross===null||box===null||gross<=box||gross>1000000000n||gross%step||box%step)return null;
 const prior=milli(String(existing));
 if(prior===null||prior+gross-box>1000000000n)return null;
 // Server rounds the merged product line once. Preview only its increase.
 const q=gross-box,total=((prior+q)*p+500n)/1000n-(prior*p+500n)/1000n;
 if(total>BigInt(Number.MAX_SAFE_INTEGER)||!total)return null;
 return {quantity:Number(q)/1000,total:Number(total),difference:amount===null?0:Number(total-amount)};
}
export function margin(price:number,cost:number){
 if(!Number.isSafeInteger(price)||!Number.isSafeInteger(cost)||price<0||cost<0)return null;
 const gain=BigInt(price)-BigInt(cost);
 const ratio=(base:number)=>base?Number(gain*10000n/BigInt(base))/100:null;
 return {gain:Number(gain),markup:ratio(cost),margin:ratio(price)};
}
const letters:Record<string,string>={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'j',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'x',ц:'ts',ч:'ch',ш:'sh',щ:'sh',ъ:'',э:'e',ю:'yu',я:'ya',ў:'o',ғ:'g',қ:'q',ҳ:'h'};
export function searchKey(s:string){return s.toLowerCase().replace(/['’‘ʻʼ`]/g,'').replace(/[а-яёғўҳқ]/g,c=>letters[c]??c)}

export function customUnit(raw:string){
 const id=raw.trim().normalize('NFKC').toLowerCase();
 return /^[\p{L}][\p{L}\p{N}‘’ʼ'-]{0,15}$/u.test(id)&&
  !['l','piece','m2','m3'].includes(id)&&!units.some(u=>u.id===id)?id:null;
}

type SaleSample={items:{product_id:string;quantity:number}[];sale_returns?:unknown;partial_returns?:{product_id:string;quantity:number}[]};
export function frequentProducts(rows:SaleSample[]){
 const counts=new Map<string,number>();
 for(const row of rows){
  if(row.sale_returns)continue;
  const sold=new Map<string,number>();
  for(const item of row.items)sold.set(item.product_id,(sold.get(item.product_id)??0)+Math.round(item.quantity*1000));
  for(const item of row.partial_returns??[])sold.set(item.product_id,(sold.get(item.product_id)??0)-Math.round(item.quantity*1000));
  for(const [id,q] of sold)if(q>0)counts.set(id,(counts.get(id)??0)+1);
 }
 return [...counts].sort((a,b)=>b[1]-a[1]);
}

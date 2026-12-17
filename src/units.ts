export const units=[
 ...['dona','juft','o‘nlik','to‘plam','qadoq','quti','qop','rulon','blok','butilka','banka'].map(id=>({id,base:id,category:'count',factor:1,digits:0,active:true})),
 ...[['kg','g',1000,'mass'],['g','g',1,'mass'],['t','g',1000000,'mass'],['litr','ml',1000,'volume'],['ml','ml',1,'volume'],['m','mm',1000,'length'],['cm','mm',10,'length'],['mm','mm',1,'length'],['m²','m²',1,'area'],['m³','ml',1000000,'volume']].map(([id,base,factor,category])=>({id:String(id),base:String(base),category:String(category),factor:Number(factor),digits:3,active:true}))
];
export function unitName(value?:string){
 const v=value?.trim().toLowerCase();
 return !v||v==='piece'?'dona':v==='l'?'litr':v;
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

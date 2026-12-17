export const formats = ['code128','ean13','ean8','upca'] as const;
export type Format = typeof formats[number];
export const formatNames = {code128:'Code 128',ean13:'EAN-13',ean8:'EAN-8',upca:'UPC-A'};

export function validCode(code:string, format:Format) {
  if (format==='code128') return /^[ -~]{1,128}$/.test(code) && Boolean(code.trim());
  if (!/^\d+$/.test(code) || code.length!==({ean13:13,ean8:8,upca:12})[format]) return false;
  return [...code].reverse().reduce((sum,n,i)=>sum+Number(n)*(i%2?3:1),0)%10===0;
}

export function detectedFormat(code:string):Format {
  return formats.slice(1).find(format=>validCode(code,format)) ?? 'code128';
}

export function codeKey(input:string) {
  const code=input.trim();
  return code.startsWith('0') && validCode(code,'ean13') ? code.slice(1) : code;
}

export function barcodeIndex<T extends {barcode:string;alias?:string}>(products:T[]) {
  const index=new Map<string,T|null>();
  for (const p of products) {
    for (const value of [p.barcode,p.alias]) {
      if (!value) continue;
      const key=codeKey(value);
      index.set(key,index.has(key) && index.get(key)!==p ? null : p);
    }
  }
  return (input:string)=>{
    const found=index.get(codeKey(input));
    return {product:found??undefined,ambiguous:found===null};
  };
}

export function matchBarcode<T extends {barcode:string}>(products:T[],input:string) {
  return barcodeIndex(products)(input);
}

export function repeatScan(last:{key:string;at:number}|null,key:string,now:number,delay:number) {
  return last?.key===key && now-last.at<delay;
}

export type ScaleProfile={mask:string;digits:number;unit:'kg'|'UZS'};
export function validScale(p:ScaleProfile){
 return typeof p?.mask==='string'&&p.mask.length===12&&/^2\d+(?:P+V+|V+P+)$/.test(p.mask)
  &&Number.isInteger(p.digits)&&p.digits>=0&&p.digits<=(p.unit==='kg'?3:0)&&['kg','UZS'].includes(p.unit);
}
export function decodeScale(code:string,p:ScaleProfile){
 if(!validScale(p)||code.length!==13||!code.startsWith(p.mask.match(/^\d+/)![0]))return null;
 if(!validCode(code,'ean13'))return false;
 const read=(symbol:string)=>code.slice(p.mask.indexOf(symbol),p.mask.lastIndexOf(symbol)+1);
 const value=Number(read('V'))/10**p.digits;
 if(!value||(p.unit==='kg'&&value>1000000))return false;
 return {sku:read('P'),raw:String(value),amount:p.unit==='UZS'};
}

export const signature='TOVARIX BY PIXELFORGE UZ';
export const thanks={uz:'Xaridingiz uchun rahmat!',ru:'Спасибо за покупку!',en:'Thank you for shopping with us!'};
export type PrintOptions={width:58|80;auto:boolean;address:string;phone:string;logo:string};
export const defaults:PrintOptions={width:80,auto:false,address:'',phone:'',logo:''};
export function options(scope:string):PrintOptions{
 try{
  const o=JSON.parse(localStorage.getItem('tvx.print.'+scope)??'null');
  if(o&&[58,80].includes(o.width)&&typeof o.auto==='boolean'&&[o.phone,o.address,o.logo].every(x=>typeof x==='string')&&(!o.logo||o.logo.startsWith('data:image/png;base64,')))return o;
 }catch{/* optional local settings */}
 return defaults;
}
export function brandedAt(row:{plan:string;trial_started_at?:string;trial_until?:string;paid_until?:string}|null,created:string){
 const at=Date.parse(created);
 if(!row||!Number.isFinite(at))return true;
 if(row.trial_started_at&&Date.parse(row.trial_started_at)<=at&&Date.parse(row.trial_until??'')>at)return false;
 return !(Date.parse(row.paid_until??'')>at&&['STANDARD','PLUS','PRO','PREMIUM'].includes(row.plan));
}
export function slip(scope:string,id:string,next?:{brand:boolean;change?:number}){
 const key='tvx.slip.'+scope+'.'+id;
 try{
  const r=JSON.parse(localStorage.getItem(key)??'null');
  if(r&&typeof r.brand==='boolean')return {brand:r.brand,change:Number.isSafeInteger(r.change)?Number(r.change):undefined};
  if(next)localStorage.setItem(key,JSON.stringify(next));
 }catch{/* print even without storage */}
 return next??{brand:true,change:undefined};
}
// Only GS1 01 + 21 profiles. The verification suffix is never displayed or logged.
export function markIdentity(input:string){
 const s=input.replace(/^\]d2/,'').replace(/^\(01\)(\d{14})\(21\)/,(_,gtin)=>'01'+gtin+'21');
 const [head,...tail]=s.split(String.fromCharCode(29));
 if(tail.some(x=>!/^[!-~]+$/.test(x)))return null;
 const m=/^01(\d{14})21([!-~]{1,20})$/.exec(head);
 if(!m||[...m[1]].reverse().reduce((a,c,i)=>a+Number(c)*(i%2?3:1),0)%10)return null;
 return {gtin:m[1],serial:m[2]};
}
export async function markHash(mark:{gtin:string;serial:string}){
 const bytes=new TextEncoder().encode('01'+mark.gtin+'21'+mark.serial);
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
}
export function scaleKg(line:string){
 const v=/^ST,GS,\s*\+?\s*(\d{1,6}(?:\.\d{1,3})?)\s*kg$/i.exec(line.trim());
 return v&&Number(v[1])>0?v[1]:null;
}

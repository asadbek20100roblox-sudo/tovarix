import {useEffect,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';

const smart=import.meta.env.VITE_COMMERCE_104==='1';
export const enabled=smart||import.meta.env.VITE_RETAIL_POLICY_75==='1';
type Scope={client:SupabaseClient;business:string;store:string;lang:'uz'|'ru'|'en'};
type Line={product_id:string;expected_price:number;quantity:number};
type Package={size?:number;label?:string;packPrice?:number};
type Rule=Package & {offer?:string;reduction?:number;minimum:number;price:number;version:number;start?:string;end?:string;
 tiers:{threshold:number;price:number}[];
 history:{id:number;created_at:string;actor_id:string;detail:{settings?:{reason:string};before?:number;after?:number}}[]};
type Quote=Package & {pricing:null|{method:string;tier?:number};next?:number;saving:number;canDiscount:boolean};
const copy={
 uz:['Aksiyalar va chegirmalar','Eng past narx','Qadoq','Soni','Narxi','Ulgurji narx','Sabab','Saqlash','O‘chirish','Ma’lumotlarni tekshiring va qayta urining','Jami miqdor ichidagi qadoqlar','Tejaldi','Keyingi chegirma','Chegirmali mahsulotni alohida soting. Boshqa chegirma yoki ball qo‘shmang.','Qayta urinish'],
 ru:['Акции и скидки','Минимальная цена','Упаковка','Количество','Цена','Оптовая цена','Причина','Сохранить','Отключить','Проверьте данные и повторите попытку','Упаковок в общем количестве','Экономия','Следующая скидка','Проведите акционный товар отдельно, без других скидок и баллов.','Повторить'],
 en:['Promotions and discounts','Minimum price','Pack','Quantity','Price','Wholesale price','Reason','Save','Disable','Check details and try again','Packs included in total quantity','Saved','Next discount','Sell the promotional item separately without other discounts or points.','Retry']
};
async function rpc({client,business,store}:Scope,id:string,data:object){
 const response=await client.rpc('retail_policy',{p_business:business,p_store:store,p_product:id,p_data:data});
 if(response.error||!response.data)throw Error();
 return response.data;
}
export function PolicyEditor(props:Scope & {product:{id:string;name:string}}){
 const [rule,set]=useState<Rule>(),[busy,lock]=useState(false),[error,fail]=useState(false);
 const [count,rows]=useState(0);
 const t=copy[props.lang];
 const [offer,choose]=useState('2+1');
 const promo={uz:['Chegirma','Boshlanish','Oxirgi kun','birlik uchun'],ru:['Скидка','Начало','Последний день','за единицу'],en:['Discount','Start','Last day','per unit']}[props.lang];
 async function send(data:object){
  if(busy)return;
  lock(true);fail(false);
  try{const current:Rule=await rpc(props,props.product.id,data);choose(current.offer||"2+1");set(current);rows(current.tiers.length)}
  catch{fail(true);set(undefined)}finally{lock(false)}
 }
 return <details onToggle={e=>{if(e.currentTarget.open&&!rule)void send({})}}>
 <summary>{t[0]}</summary>
 {busy&&<progress/>}
 {error&&<button onClick={()=>void send({})}>{t[9]}</button>}
 {rule&&<form key={rule.version} onSubmit={e=>{
  e.preventDefault();
  const f=new FormData(e.currentTarget),disable=(e.nativeEvent as SubmitEvent).submitter?.id==='disable-'+props.product.id;
  const tiers=f.getAll('threshold').map((threshold,i)=>({threshold,price:f.getAll('price')[i]}));
  if(confirm(props.product.name+' · '+t[disable?8:7]+'?'))void send({version:rule.version,price:rule.price,disable,tiers:disable?[]:tiers,reason:f.get('reason'),
   ...(smart?{offer,reduction:f.get('reduction')}:{}),...Object.fromEntries(['minimum','size','packPrice','label','start','end'].map(k=>[k,f.get(k)||null]))});
 }}>
 <fieldset disabled={busy} className="controls">
 <legend>{rule.price} UZS</legend>
 <label>{t[1]}<input type="number" min="0" max={rule.price} name="minimum" defaultValue={rule.minimum??0}/></label>
 <label>{t[2]}<input name="label" maxLength={64} defaultValue={rule.label??''}/></label>
 <label>{t[3]}<input type="number" min="2" name="size" defaultValue={rule.size??''}/></label>
 <label>{t[4]} · {t[2]}<input type="number" min="1" name="packPrice" defaultValue={rule.packPrice??''}/></label>
 {smart&&<><label>{promo[0]}<select value={offer} onChange={e=>choose(e.target.value)}>
 <option>2+1</option><option value="percent">%</option><option value="fixed">UZS · {promo[3]}</option></select></label>
 {offer!=='2+1'&&<label>{promo[0]} · {offer==='percent'?'%':'UZS'}<input key={offer} name="reduction" type="number" required min="1" max={offer==='percent'?100:rule.price} defaultValue={rule.offer===offer?rule.reduction:undefined}/></label>}</>}
 <label>{smart?promo[1]:'2+1 · ▶'}<input required={offer!=='2+1'} type="date" name="start" defaultValue={rule.start??''}/></label>
 <label>{smart?promo[2]:'2+1 · ■'}<input required={offer!=='2+1'} type="date" name="end" defaultValue={rule.end??''}/></label>
 {Array.from({length:count},(_,i)=><div key={i}>
 <label>{t[3]} ≥<input required type="number" min=".001" step=".001" name="threshold" defaultValue={rule.tiers[i]?.threshold}/></label>
 <label>{t[5]}<input required type="number" min="1" max={rule.price} name="price" defaultValue={rule.tiers[i]?.price}/></label></div>)}
 <button type="button" disabled={count>=20} onClick={()=>rows(count+1)}>+ {t[5]}</button>
 {count>0&&<button type="button" onClick={()=>rows(count-1)}>− {t[5]}</button>}
 <label>{t[6]}<input name="reason" required minLength={4} maxLength={120}/></label>
 <button>{t[7]}</button>{!!rule.version&&<button formNoValidate id={'disable-'+props.product.id}>{t[8]}</button>}
 </fieldset>
 {rule.history.map(h=><p key={h.id}>{new Date(h.created_at).toLocaleString(props.lang)} · {h.detail.settings?.reason??(h.detail.before+' → '+h.detail.after)} · {h.actor_id}</p>)}
 </form>}
 </details>
}

function useActivePolicy(scope:Scope,lines:Line[],discount:number,loyalty:boolean){
 const {client,business,store,lang}=scope,t=copy[lang];
 const [selection,select]=useState({id:'',raw:''});
 const id=lines.length===1?lines[0].product_id:'';
 const raw=selection.id===id?selection.raw:'';
 const packs=Number(raw||'0');
 const change=(value:string)=>select({id,raw:value});
 const [revision,retry]=useState(0);
 const [response,set]=useState<{key:string;displayKey?:string;quotes?:Quote[]}>();
 const payload=enabled?JSON.stringify(lines):'[]';
 const displayKey=JSON.stringify([business,store,payload]);
 const key=JSON.stringify([displayKey,packs,revision]);
 useEffect(()=>{
  if(payload==='[]')return;
  let active=true;
  const timer=setTimeout(async()=>{
   try{
    const quotes:Quote[]=[];
    for(const line of JSON.parse(payload) as Line[]){
     if(!active)return;
     quotes.push(await rpc({client,business,store,lang},line.product_id,{price:line.expected_price,quantity:line.quantity,packs}));
    }
    if(active)set({key,displayKey,quotes});
   }catch{if(active)set({key})}
  },160);
  return ()=>{active=false;clearTimeout(timer)};
 },[client,business,store,lang,payload,key,displayKey,packs]);
 const reset=()=>change('');
 if(selection.raw&&selection.id!==id)reset();
 if(!enabled||!lines.length)return {ready:true,saving:0,view:null,reset,items:lines};
 const quotes=response?.key===key?response.quotes:undefined;
 const q=quotes?.[0];
 // The old quote is never authoritative for checkout. Retain the same product's
 // pack-field metadata only while its new quote is loading, to keep cursor and focus.
 const displayQuote=q??(response?.displayKey===displayKey?response.quotes?.[0]:undefined);
 const blocked=!!quotes?.some(v=>v.pricing&&(discount!==0||loyalty||(lines.length>1&&v.pricing.method!=='base')||(v.saving>0&&!v.canDiscount)));
 const saving=q?.saving??0;
 return {ready:!!q&&!blocked&&Number.isSafeInteger(saving),saving,reset,
 items:lines.map((line,i)=>({...line,packs,expected_pricing:quotes?.[i].pricing})),
 view:<div aria-live="polite">
 {!quotes&&(response?.key===key?<button type="button" onClick={()=>retry(revision+1)}>{t[9]} · {t[14]}</button>:<progress/>)}
 {!!packs&&<button type="button" onClick={reset}>{t[2]} × {packs} · ×</button>}
 {lines.length===1&&displayQuote?.size&&<label>{t[10]} · {displayQuote.label} × {displayQuote.size} · {displayQuote.packPrice} UZS
 <input type="number" min="0" max={Math.floor(lines[0].quantity/displayQuote.size)} placeholder="0" value={raw} onChange={e=>{if(e.target.validity.valid)change(e.target.value)}}/></label>}
 {blocked?<p role="alert">{t[13]}</p>:q?.pricing&&<p>{q.pricing.method==='tier'?t[5]+' · '+q.pricing.tier:q.pricing.method==='pack'?q.label:q.pricing.method==='base'?t[4]:q.pricing.method} · {t[11]} {saving} UZS {q.next&&' · '+t[12]+' ≥ '+q.next}</p>}
 </div>};
}

// Build-time choice. Legacy deployments never contact the policy endpoint.
export const usePolicy:typeof useActivePolicy=enabled?useActivePolicy:(_scope,items)=>({
 ready:true,saving:0,view:null,reset:()=>undefined,items
});

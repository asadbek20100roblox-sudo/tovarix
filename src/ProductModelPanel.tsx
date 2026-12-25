import {createElement,useEffect,useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {Box, RotateCcw, Upload, Trash2} from 'lucide-react';
import type {Language} from './labels';
import {MAX_MODEL_BYTES,validateProductGlb} from '../supabase/functions/_shared/product-model';
type Access={view:boolean;manage:boolean;present:boolean;reserved:boolean};
const strings={
 uz:{title:'Mahsulotning 3D ko‘rinishi',load:'3D model yuklanmoqda…',empty:'3D model hali biriktirilmagan',locked:'3D ko‘rinish PRO va PREMIUM tariflarida mavjud.',error:'Modelni ochib bo‘lmadi. Tarmoqni tekshiring va qayta urinib ko‘ring.',invalid:'GLB faylni tanlang (5 MB gacha, tashqi resurslarsiz).',choose:'GLB tanlash',upload:'Modelni saqlash',replace:'Modelni almashtirish',remove:'Modelni o‘chirish',ask:'Shu mahsulotning 3D modeli o‘chirilsinmi?',limit:'Bir model 5 MB gacha. Sinov bosqichida: do‘konda 20 ta model.',retry:'Qayta urinish',reset:'Ko‘rinishni tiklash',hint:'Aylantirish uchun suring, yaqinlashtirish uchun ikki barmoqdan foydalaning.',offline:'3D model uchun internet kerak.',saved:'Model saqlandi',removed:'Model o‘chirildi',capacity:'Sinov xotirasi chegarasiga yetildi.',busy:'Model bilan boshqa amal bajarilmoqda.',unsupported:'Ushbu qurilma 3D ko‘rinishni ocholmayapti.'},
 ru:{title:'3D-модель товара',load:'Загрузка 3D-модели…',empty:'Модель ещё не прикреплена',locked:'3D-просмотр доступен на тарифах PRO и PREMIUM.',error:'Не удалось открыть модель. Проверьте интернет и повторите.',invalid:'Выберите GLB до 5 МБ без внешних ресурсов.',choose:'Выбрать GLB',upload:'Сохранить модель',replace:'Заменить модель',remove:'Удалить модель',ask:'Удалить 3D-модель этого товара?',limit:'До 5 МБ на модель. В пилоте: 20 моделей на магазин.',retry:'Повторить',reset:'Сбросить вид',hint:'Проведите пальцем для вращения, двумя пальцами для увеличения.',offline:'Для 3D требуется интернет.',saved:'Модель сохранена',removed:'Модель удалена',capacity:'Достигнут лимит пилотного хранилища.',busy:'Модель сейчас изменяется.',unsupported:'На этом устройстве 3D-просмотр недоступен.'},
 en:{title:'Product 3D model',load:'Loading 3D model…',empty:'No model attached yet',locked:'3D viewing is available on PRO and PREMIUM.',error:'Could not open the model. Check your connection and retry.',invalid:'Choose a GLB file up to 5 MB without external resources.',choose:'Choose GLB',upload:'Save model',replace:'Replace model',remove:'Remove model',ask:'Remove this product’s 3D model?',limit:'Up to 5 MB per model. Pilot: 20 models per shop.',retry:'Retry',reset:'Reset view',hint:'Drag to rotate, pinch to zoom.',offline:'3D models need an internet connection.',saved:'Model saved',removed:'Model removed',capacity:'Pilot storage capacity reached.',busy:'Another action is modifying the model.',unsupported:'3D viewing is not supported on this device.'}
};
function Viewer({url,name,lang}:{url:string;name:string;lang:Language}){
 const t=strings[lang];const ref=useRef<HTMLElement|null>(null),[ready,setReady]=useState(false),[failure,setFailure]=useState(false),[reset,setReset]=useState(0);
 useEffect(()=>{let alive=true;void import('@google/model-viewer').then(()=>{if(alive)setReady(true)}).catch(()=>{if(alive)setFailure(true)});return()=>{alive=false}},[]);
 useEffect(()=>{const el=ref.current;if(!el)return;const onError=()=>setFailure(true);el.addEventListener('error',onError);return()=>el.removeEventListener('error',onError)},[ready,reset,url]);
 if(failure)return <p role="alert" className="product-model-fallback"><Box aria-hidden="true"/>{t.unsupported}</p>;
 if(!ready)return <p role="status" className="product-model-fallback">{t.load}</p>;
 return <div className="product-model-viewer-wrap">{createElement('model-viewer',{key:reset,ref,src:url,alt:name,'camera-controls':'','touch-action':'pan-y','shadow-intensity':'0.7',loading:'eager',reveal:'auto','interaction-prompt':'none','environment-image':'neutral',className:'product-model-viewer'})}<p className="muted">{t.hint}</p><button type="button" onClick={()=>setReset(v=>v+1)}><RotateCcw size={17} aria-hidden="true"/>{t.reset}</button></div>;
}
export default function ProductModelPanel({client,business,product,name,barcode,lang,online}:{client:SupabaseClient;business:string;product:string;name:string;barcode:string;lang:Language;online:boolean}){
 const t=strings[lang],urlRef=useRef<string|null>(null),live=useRef(true),panelRef=useRef<HTMLElement|null>(null);const [access,setAccess]=useState<Access|null>(null),[url,setUrl]=useState<string|null>(null),[pending,setPending]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[revision,reload]=useState(0),[file,setFile]=useState<File|null>(null);const inFlight=useRef(false);
 const endpoint='product-model?business='+encodeURIComponent(business)+'&product='+encodeURIComponent(product);
 useEffect(()=>{live.current=true;const frame=requestAnimationFrame(()=>panelRef.current?.scrollIntoView({block:'start',behavior:'auto'}));return()=>{cancelAnimationFrame(frame);live.current=false}},[]);
 useEffect(()=>{const controller=new AbortController();let active=true;const revoke=()=>{if(urlRef.current){URL.revokeObjectURL(urlRef.current);urlRef.current=null}};
  setUrl(null);revoke();setPending(true);setError('');setAccess(null);
  void (async()=>{try{if(!online)return;const r=await client.rpc('product_model_access',{p_business:business,p_product:product}).abortSignal(controller.signal);if(r.error||!r.data)throw new Error('access');if(!active)return;const a=r.data as Access;setAccess(a);if(!a.present||!a.view)return;
    const result=await client.functions.invoke<Blob>(endpoint,{method:'GET',signal:controller.signal});if(result.error||!(result.data instanceof Blob)||result.data.size>MAX_MODEL_BYTES)throw new Error('model');
    const check=validateProductGlb(new Uint8Array(await result.data.arrayBuffer()));if(!check.ok)throw new Error('model');if(!active)return;const objectUrl=URL.createObjectURL(result.data);urlRef.current=objectUrl;setUrl(objectUrl);
  }catch{if(active&&!controller.signal.aborted)setError(t.error)}finally{if(active)setPending(false)}})();return()=>{active=false;controller.abort();revoke()};
 },[client,business,product,online,revision,endpoint,t.error]);
 async function save(remove=false){if(inFlight.current||!access?.manage||(!remove&&(!file||!access.view))||!online)return;
   if(remove&&!window.confirm(t.ask))return;inFlight.current=true;setBusy(true);setError('');setNotice('');
   try{if(!remove&&file){if(file.size>MAX_MODEL_BYTES||!file.name.toLowerCase().endsWith('.glb')||!validateProductGlb(new Uint8Array(await file.arrayBuffer())).ok){setError(t.invalid);return}}
    const result=await client.functions.invoke<{code:string}>(endpoint,remove?{method:'DELETE'}:{method:'PUT',body:file??undefined,headers:{'Content-Type':'model/gltf-binary'}});
    if(result.error){let code='';try{const context=(result.error as {context?:Response}).context;code=(await context?.json())?.code??'';}catch{/* hidden raw error */}throw new Error(code)}
    if(live.current){setNotice(remove?t.removed:t.saved);setFile(null);reload(x=>x+1);}
   }catch(err){if(live.current)setError(err instanceof Error&&err.message==='capacity'?t.capacity:err instanceof Error&&err.message==='busy'?t.busy:t.error)}finally{inFlight.current=false;if(live.current)setBusy(false)}
 }
 return <section ref={panelRef} className="product-model-panel" aria-label={`${t.title} · ${name}`}><h3>{t.title}</h3><p className="product-model-identity"><b>{name}</b><small>{barcode}</small></p>
  {!online?<p role="status" className="product-model-fallback"><Box aria-hidden="true"/>{t.offline}</p>:pending?<p role="status" className="product-model-fallback"><Box aria-hidden="true"/>{t.load}</p>:url?<Viewer url={url} name={name} lang={lang}/>:<p className="product-model-fallback"><Box aria-hidden="true"/>{access?.view?t.empty:access?t.locked:t.error}</p>}
  {error&&<div role="alert" className="product-model-error">{error} <button type="button" disabled={busy} onClick={()=>reload(x=>x+1)}>{t.retry}</button></div>}{notice&&<p role="status">{notice}</p>}
  {access?.manage&&online&&<div className="product-model-actions">{access.view&&<><p className="muted">{t.limit}</p><label className="product-model-file"><Upload size={18} aria-hidden="true"/>{t.choose}<input type="file" aria-label={t.choose} accept=".glb,model/gltf-binary" disabled={busy} onChange={e=>{setFile(e.target.files?.[0]??null);setError('')}}/></label>{file&&<button type="button" disabled={busy} onClick={()=>void save()}>{access.present?t.replace:t.upload}</button>}</>}
  {(access.present||access.reserved)&&<button type="button" disabled={busy} className="product-model-remove" onClick={()=>void save(true)}><Trash2 size={17} aria-hidden="true"/>{t.remove}</button>}</div>}
 </section>;
}

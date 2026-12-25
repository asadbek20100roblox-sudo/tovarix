import {createElement,useEffect,useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {Box, RotateCcw, Upload, Trash2, X, ShieldCheck} from 'lucide-react';
import type {Language} from './labels';
import {MAX_MODEL_BYTES,validateProductGlb} from '../supabase/functions/_shared/product-model';
import {modelFailure,modelFilePreflight,modelWriteConfirmed,readModelAccess,type ModelAccess,type ModelIssue} from './product-model-ui';

const strings={
 uz:{
  title:'Mahsulotning 3D ko‘rinishi',load:'3D model yuklanmoqda…',empty:'3D model hali biriktirilmagan',locked:'3D ko‘rinish PRO va PREMIUM tariflarida mavjud.',lockedPlus:'3D ko‘rinish PLUS, PRO va PREMIUM tariflarida mavjud.',
  error:'Modelni ochib bo‘lmadi. Tarmoqni tekshiring va qayta urinib ko‘ring.',invalid:'GLB faylni tanlang (5 MiB gacha, tashqi resurslarsiz).',choose:'GLB tanlash',upload:'Modelni saqlash',replace:'Modelni almashtirish',remove:'Modelni o‘chirish',
  ask:'Shu mahsulotning 3D modeli o‘chirilsinmi?',askReplace:'Shu mahsulotning mavjud modeli almashtirilsinmi?',
  limit:'PRO / PREMIUM: biznes bo‘yicha 20 ta slot, model 5 MiB gacha. Sinov bo‘yicha jami 100 ta slot.',
  limitPlus:'PLUS: 5 ta, PRO / PREMIUM: 20 ta slot (har bir biznes uchun, filiallar bilan birga). Model 5 MiB gacha; sinov bo‘yicha jami 100 ta slot.',
  cap:'Sizning tarifingiz uchun slot chegarasi',perProduct:'Har mahsulotga bitta GLB. Qolgan slotlar soni bu yerda tekshirilmaydi.',grandfathered:'Tarif pasayganda mavjud slotlar saqlanadi. Mos tarifda almashtirish mumkin; egasi istalgan tarifda o‘chirishi mumkin. Yangi slot uchun limitdan past bo‘lish kerak.',
  retry:'Qayta urinish',reset:'Ko‘rinishni tiklash',hint:'Aylantirish uchun suring, yaqinlashtirish uchun ikki barmoqdan foydalaning.',offline:'3D model uchun internet kerak.',saved:'Model saqlandi',removed:'Model o‘chirildi',
  capacity:'Slotlar chegarasiga yetildi. Egasi kerak bo‘lmagan modelni olib tashlashi mumkin. Bu xabar biznes yoki umumiy sinov limitiga tegishli bo‘lishi mumkin.',
  busy:'Model bilan boshqa amal bajarilmoqda. Biroz kutib, holatni tekshiring.',unsupported:'3D ko‘rinishi ochilmadi. Boshqa qurilma yoki mos GLB bilan urinib ko‘ring.',
  size:'Fayl 5 MiB dan katta.',unsupportedFile:'GLB tarkibi qo‘llanmaydi. Statik model, ichki teksturalar va siqilmagan geometriya kerak.',access:'Ruxsat tasdiqlanmadi. Tarif va kirishni qayta tekshiring.',
  unconfirmed:'Amal natijasi tasdiqlanmadi. Takrorlashdan oldin model holatini yangilang va tekshiring.',
  checking:'Fayl tekshirilmoqda…',ready:'Fayl tayyor',clear:'Fayl tanlovini bekor qilish',saving:'Model saqlanmoqda…',removing:'Model o‘chirilmoqda…',rendering:'3D ko‘rinishi tayyorlanmoqda…',
  staff:'Faqat ko‘rish. Modelni faqat biznes egasi o‘zgartiradi.',owner:'Modelni egasi boshqaradi. Xodimlarga faqat ko‘rish mumkin.',
 },
 ru:{
  title:'3D-модель товара',load:'Загрузка 3D-модели…',empty:'Модель ещё не прикреплена',locked:'3D-просмотр доступен на тарифах PRO и PREMIUM.',lockedPlus:'3D-просмотр доступен на тарифах PLUS, PRO и PREMIUM.',
  error:'Не удалось открыть модель. Проверьте интернет и повторите.',invalid:'Выберите GLB до 5 MiB без внешних ресурсов.',choose:'Выбрать GLB',upload:'Сохранить модель',replace:'Заменить модель',remove:'Удалить модель',
  ask:'Удалить 3D-модель этого товара?',askReplace:'Заменить существующую 3D-модель этого товара?',
  limit:'PRO / PREMIUM: 20 слотов на бизнес, модель до 5 MiB. Общий лимит пилота — 100 слотов.',
  limitPlus:'PLUS: 5 слотов, PRO / PREMIUM: 20 на бизнес вместе с филиалами. Модель до 5 MiB, общий лимит пилота — 100 слотов.',
  cap:'Лимит слотов вашего тарифа',perProduct:'Один GLB на товар. Фактический остаток слотов здесь не проверяется.',grandfathered:'При снижении тарифа существующие слоты сохраняются. На подходящем тарифе их можно заменить; удалить владелец может на любом тарифе. Для нового слота нужно быть ниже лимита.',
  retry:'Повторить',reset:'Сбросить вид',hint:'Проведите пальцем для вращения, двумя пальцами для увеличения.',offline:'Для 3D требуется интернет.',saved:'Модель сохранена',removed:'Модель удалена',
  capacity:'Достигнут лимит слотов. Владелец может убрать ненужную модель. Возможно, достигнут лимит бизнеса или всего пилота.',
  busy:'Модель сейчас изменяется. Подождите и проверьте её состояние.',unsupported:'3D-просмотр не открылся. Попробуйте другое устройство или совместимый GLB.',
  size:'Файл превышает 5 MiB.',unsupportedFile:'Содержимое GLB не поддерживается. Нужна статичная модель со встроенными текстурами и несжатой геометрией.',access:'Доступ не подтверждён. Проверьте тариф и права.',
  unconfirmed:'Результат операции не подтверждён. Перед повтором обновите и проверьте состояние модели.',
  checking:'Проверяем файл…',ready:'Файл готов',clear:'Отменить выбор файла',saving:'Сохраняем модель…',removing:'Удаляем модель…',rendering:'Подготавливаем 3D-просмотр…',
  staff:'Только просмотр. Изменять модель может только владелец бизнеса.',owner:'Управление моделями — только владельцу. Сотрудникам доступен просмотр.',
 },
 en:{
  title:'Product 3D model',load:'Loading 3D model…',empty:'No model attached yet',locked:'3D viewing is available on PRO and PREMIUM.',lockedPlus:'3D viewing is available on PLUS, PRO and PREMIUM.',
  error:'Could not open the model. Check your connection and retry.',invalid:'Choose a GLB file up to 5 MiB without external resources.',choose:'Choose GLB',upload:'Save model',replace:'Replace model',remove:'Remove model',
  ask:'Remove this product’s 3D model?',askReplace:'Replace this product’s existing 3D model?',
  limit:'PRO / PREMIUM: 20 slots per business, up to 5 MiB per model. Shared pilot limit: 100 slots.',
  limitPlus:'PLUS: 5 slots; PRO / PREMIUM: 20 slots per business across its branches. Up to 5 MiB per model; shared pilot limit: 100 slots.',
  cap:'Your plan’s slot limit',perProduct:'One GLB per product. Remaining slots are not checked here.',grandfathered:'Existing slots remain after a downgrade. Replacement requires an eligible plan; the owner can remove on any plan. New slots require being below the limit.',
  retry:'Retry',reset:'Reset view',hint:'Drag to rotate, pinch to zoom.',offline:'3D models need an internet connection.',saved:'Model saved',removed:'Model removed',
  capacity:'Slot limit reached. The owner can remove an unused model. Either the business or shared pilot limit may be full.',
  busy:'Another action is modifying the model. Wait and check its status.',unsupported:'The 3D view could not open. Try another device or a compatible GLB.',
  size:'The file exceeds 5 MiB.',unsupportedFile:'Unsupported GLB content. Use a static model with embedded textures and uncompressed geometry.',access:'Access was not confirmed. Check your plan and permissions.',
  unconfirmed:'The operation was not confirmed. Refresh and check the model before trying again.',
  checking:'Checking file…',ready:'File ready',clear:'Clear file selection',saving:'Saving model…',removing:'Removing model…',rendering:'Preparing 3D view…',
  staff:'View only. Only the business owner can change the model.',owner:'Only the owner manages models. Staff can view them.',
 }
} as const;
function Viewer({url,name,lang}:{url:string;name:string;lang:Language}){
 const t=strings[lang];
 const ref=useRef<HTMLElement|null>(null),[ready,setReady]=useState(false),[failure,setFailure]=useState(false),[loaded,setLoaded]=useState(false),[reset,setReset]=useState(0),[importAttempt,tryImport]=useState(0);
 useEffect(()=>{let alive=true;void import('@google/model-viewer').then(()=>{if(alive)setReady(true)}).catch(()=>{if(alive)setFailure(true)});return()=>{alive=false}},[importAttempt]);
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  const onError=()=>setFailure(true),onLoad=()=>setLoaded(true);
  el.addEventListener('error',onError);el.addEventListener('load',onLoad);
  if((el as HTMLElement&{loaded?:boolean}).loaded)setLoaded(true);
  return()=>{el.removeEventListener('error',onError);el.removeEventListener('load',onLoad)};
 },[ready,reset,url]);
 if(failure)return <div className="product-model-fallback"><p role="alert"><Box aria-hidden="true"/>{t.unsupported}</p><button type="button" onClick={()=>{setFailure(false);setLoaded(false);setReady(false);setReset(v=>v+1);tryImport(v=>v+1)}}>{t.retry}</button></div>;
 if(!ready)return <p role="status" className="product-model-fallback">{t.load}</p>;
 return <div className="product-model-viewer-wrap">
  {!loaded&&<p role="status">{t.rendering}</p>}
  {createElement('model-viewer',{key:reset,ref,src:url,alt:name,'camera-controls':'','touch-action':'pan-y','shadow-intensity':'0.7',loading:'eager',reveal:'auto','interaction-prompt':'none','environment-image':'neutral',className:'product-model-viewer'})}
  <p className="muted">{t.hint}</p><button type="button" disabled={!loaded} onClick={()=>{setLoaded(false);setReset(v=>v+1)}}><RotateCcw size={17} aria-hidden="true"/>{t.reset}</button>
 </div>;
}

type Selection={file:File;state:'checking'|'ready'|'invalid';issue?:'size'|'format'|'unsupported'};
async function responseCode(error:unknown):Promise<unknown>{
 try{const context=(error as {context?:Response})?.context;return (await context?.json())?.code}catch{return undefined}
}
export default function ProductModelPanel({client,business,product,name,barcode,lang,online}:{client:SupabaseClient;business:string;product:string;name:string;barcode:string;lang:Language;online:boolean}){
 const t=strings[lang],urlRef=useRef<string|null>(null),live=useRef(true),panelRef=useRef<HTMLElement|null>(null),fileInput=useRef<HTMLInputElement>(null);
 const [access,setAccess]=useState<ModelAccess|null>(null),[url,setUrl]=useState<string|null>(null),[pending,setPending]=useState(true),[operation,setOperation]=useState<'upload'|'remove'>();
 const [readIssue,setReadIssue]=useState<ModelIssue>(),[writeIssue,setWriteIssue]=useState<ModelIssue>(),[requiresRefresh,setRequiresRefresh]=useState(false),[notice,setNotice]=useState<'saved'|'removed'>(),[revision,reload]=useState(0);
 const [selection,setSelection]=useState<Selection|null>(null),selectionEpoch=useRef(0),inFlight=useRef(false);
 const endpoint='product-model?business='+encodeURIComponent(business)+'&product='+encodeURIComponent(product);
 const busy=!!operation;
 useEffect(()=>{
  live.current=true;
  const frame=requestAnimationFrame(()=>panelRef.current?.scrollIntoView({block:'start',behavior:'auto'}));
  return()=>{cancelAnimationFrame(frame);live.current=false;selectionEpoch.current++}
 },[]);
 useEffect(()=>{
  const controller=new AbortController();let active=true;
  const revoke=()=>{if(urlRef.current){URL.revokeObjectURL(urlRef.current);urlRef.current=null}};
  setUrl(null);revoke();setPending(true);setReadIssue(undefined);setAccess(null);
  void (async()=>{
   try{
    if(!online)return;
    const r=await client.rpc('product_model_access',{p_business:business,p_product:product}).abortSignal(controller.signal);
    if(!active)return;
    const a=readModelAccess(r.data);
    if(r.error||!a){setReadIssue(r.error?.code==='42501'?'access':'read');return}
    setAccess(a);
    if(!a.present||!a.view){setRequiresRefresh(false);return}
    const result=await client.functions.invoke<Blob>(endpoint,{method:'GET',signal:controller.signal});
    if(!active)return;
    if(result.error){const issue=modelFailure(await responseCode(result.error),false);if(active){setReadIssue(issue);if(issue==='access'){setAccess(null);setRequiresRefresh(true)}}return}
    if(!(result.data instanceof Blob)||result.data.size>MAX_MODEL_BYTES){setReadIssue('read');return}
    const check=validateProductGlb(new Uint8Array(await result.data.arrayBuffer()));
    if(!active)return;
    if(!check.ok){setReadIssue('read');return}
    const objectUrl=URL.createObjectURL(result.data);urlRef.current=objectUrl;setUrl(objectUrl);setRequiresRefresh(false);
   }catch{if(active&&!controller.signal.aborted)setReadIssue('read')}
   finally{if(active)setPending(false)}
  })();
  return()=>{active=false;controller.abort();revoke()};
 },[client,business,product,online,revision,endpoint]);

 function clearFile(){
  selectionEpoch.current++;setSelection(null);if(fileInput.current)fileInput.current.value='';
 }
 async function choose(file:File|null){
  const epoch=++selectionEpoch.current;
  setWriteIssue(undefined);setNotice(undefined);
  if(!file){setSelection(null);return}
  const invalid=modelFilePreflight(file.name,file.size,MAX_MODEL_BYTES);
  if(invalid){setSelection({file,state:'invalid',issue:invalid});return}
  setSelection({file,state:'checking'});
  try{
   const valid=validateProductGlb(new Uint8Array(await file.arrayBuffer()));
   if(live.current&&epoch===selectionEpoch.current)setSelection(valid.ok?{file,state:'ready'}:{file,state:'invalid',issue:valid.reason});
  }catch{if(live.current&&epoch===selectionEpoch.current)setSelection({file,state:'invalid',issue:'format'})}
 }
 const writeAllowed=!!access?.manage&&online&&!pending&&!busy&&!requiresRefresh;
 async function save(remove=false){
  if(inFlight.current||!writeAllowed||(!remove&&(!access?.view||selection?.state!=='ready'))||(remove&&!access?.present&&!access?.reserved))return;
  if((remove||access?.present)&&!window.confirm(remove?t.ask:t.askReplace))return;
  inFlight.current=true;setOperation(remove?'remove':'upload');setWriteIssue(undefined);setNotice(undefined);
  try{
   const result=await client.functions.invoke<{code:string}>(endpoint,remove?{method:'DELETE'}:{method:'PUT',body:selection?.file,headers:{'Content-Type':'model/gltf-binary'}});
   const issue=result.error?modelFailure(await responseCode(result.error),true):!modelWriteConfirmed(result.data,remove)?'unconfirmed':undefined;
   if(!live.current)return;
   if(issue){setWriteIssue(issue);if(issue==='unconfirmed'||issue==='access')setRequiresRefresh(true);return}
   setNotice(remove?'removed':'saved');clearFile();setPending(true);reload(v=>v+1);
  }catch{if(live.current){setWriteIssue('unconfirmed');setRequiresRefresh(true)}}
  finally{inFlight.current=false;if(live.current)setOperation(undefined)}
 }
 function retryRead(){setWriteIssue(issue=>issue==='unconfirmed'?issue:undefined);setPending(true);reload(v=>v+1)}
 const issueText=(issue:ModelIssue)=>issue==='read'?t.error:issue==='format'?t.invalid:issue==='unsupported'?t.unsupportedFile:t[issue];
 return <section ref={panelRef} className="product-model-panel" data-update-blocked={busy} aria-label={`${t.title} · ${name}`}>
  <h3>{t.title}</h3><p className="product-model-identity"><b>{name}</b><small>{barcode}</small></p>
  {!online?<p role="status" className="product-model-fallback"><Box aria-hidden="true"/>{t.offline}</p>:
    pending?<p role="status" className="product-model-fallback"><Box aria-hidden="true"/>{t.load}</p>:
    url?<Viewer key={url} url={url} name={name} lang={lang}/>:
    readIssue?null:<p className="product-model-fallback"><Box aria-hidden="true"/>{access?.view?(access.present?t.error:t.empty):access?(access.policy===2?t.lockedPlus:t.locked):t.error}</p>}
  {access&&<div className="product-model-limit-card">
    {access.view&&<p className="product-model-cap"><span>{t.cap}</span><strong>{access.cap}</strong></p>}
    <p>{access.policy===2?t.limitPlus:t.limit}</p><small>{t.perProduct}</small>
    {access.policy===2&&access.manage&&<small>{t.grandfathered}</small>}
    {(access.view||access.manage)&&<p className="product-model-role"><ShieldCheck size={17} aria-hidden="true"/>{access.manage?t.owner:t.staff}</p>}
  </div>}
  {readIssue&&online&&<div role="alert" className="product-model-error">{issueText(readIssue)} <button type="button" disabled={busy||pending} onClick={retryRead}>{t.retry}</button></div>}
  {writeIssue&&<div role="alert" className="product-model-error">{issueText(writeIssue)} <button type="button" disabled={busy||pending||!online} onClick={retryRead}>{t.retry}</button></div>}
  {operation&&<div className="product-model-operation" role="status"><progress aria-label={operation==='remove'?t.removing:t.saving}/>{operation==='remove'?t.removing:t.saving}</div>}
  {notice&&<p role="status">{t[notice]}</p>}
  {access?.manage&&online&&<div className="product-model-actions">
   {access.view&&<>
     <label className="product-model-file"><Upload size={18} aria-hidden="true"/>{t.choose}<input ref={fileInput} type="file" aria-label={t.choose} accept=".glb,model/gltf-binary" disabled={!writeAllowed} onChange={e=>void choose(e.target.files?.[0]??null)}/></label>
     {selection&&<div className="product-model-file-selection">
       <strong>{selection.file.name}</strong><small>{new Intl.NumberFormat(lang,{maximumFractionDigits:2}).format(selection.file.size/1048576)} MiB</small>
       <p className="product-model-validation" role={selection.state==='invalid'?'alert':'status'}>{selection.state==='checking'?t.checking:selection.state==='ready'?t.ready:issueText(selection.issue??'format')}</p>
       <button type="button" disabled={busy} onClick={clearFile}><X size={17} aria-hidden="true"/>{t.clear}</button>
     </div>}
     {selection&&<button type="button" className="primary-button" disabled={!writeAllowed||selection.state!=='ready'} onClick={()=>void save()}>{access.present?t.replace:t.upload}</button>}
   </>}
   {(access.present||access.reserved)&&<button type="button" disabled={!writeAllowed} className="product-model-remove" onClick={()=>void save(true)}><Trash2 size={17} aria-hidden="true"/>{t.remove}</button>}
  </div>}
 </section>;
}

import {unitName,quote} from './units';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Download, Printer, X } from 'lucide-react';
import { renderBarcode } from './barcode-label';
import { detectedFormat, formats, formatNames, type Format } from './barcode-lookup';
import { barcodeCopy } from './barcode-copy';
import type { Language } from './labels';

type Item={id:string;name:string;price:number;barcode:string;alias?:string;attributes?:Record<string,string>};
const sizes={'30 × 20 mm':[30,20],'40 × 30 mm':[40,30],'50 × 30 mm':[50,30],A4:[50,30]};
export default function LabelStudio({items,shop,lang,close}:{
  items:Item[];shop:string;lang:Language;close:()=>void;
}) {
  const t=barcodeCopy[lang];
  const [size,setSize]=useState<keyof typeof sizes>('50 × 30 mm');
  const [mode,choose]=useState('basic');
  const [value,enter]=useState('');
  const [packed,stamp]=useState('');
  const [expires,expiry]=useState('');
  const labels={
    uz:['Shablon','Oddiy','Aksiya','Vazn','Qadoq','Eski narx','Miqdor','Qadoqlangan','Yaroqlilik','Kod faqat mahsulotni bildiradi. Kassada miqdorni tasdiqlang.'],
    ru:['Шаблон','Обычный','Акция','Весовой','Упаковка','Прежняя цена','Количество','Упаковано','Годен до','Код определяет только товар. Подтвердите количество на кассе.'],
    en:['Template','Regular','Sale','Weight','Pack','Former price','Quantity','Packed','Use by','Product code only. Confirm quantity at checkout.']
  }[lang];
  const [copies,setCopies]=useState(1);
  const [padding,setPadding]=useState(1);
  const [scale,setScale]=useState(100);
  const [alias,setAlias]=useState(false);
  const [format,setFormat]=useState<Format|'auto'>('auto');
  const [sku,setSku]=useState('');
  const [exporting,setExporting]=useState(false);
  const [message,setMessage]=useState('');
  const panel=useRef<HTMLElement>(null);
  const single=items.length===1;
  const [w,h]=sizes[size];
  const a4=size==='A4';
  const max=Math.floor(100/items.length);
  const rows=useMemo(()=>items.map(item=>{
    const code=(alias && item.alias)||item.barcode;
    const type=format==='auto'?detectedFormat(code):format;
    try {return {item,code,type,image:renderBarcode(code,type)};}
    catch {return {item,code,type,image:null};}
  }),[items,alias,format]);
  const width=(w-padding*2)*scale/100;
  const product=items[0];
  const weighed=unitName(product.attributes?.unit)==='kg';
  const measured=mode==='weight'||mode==='pack';
  const estimate=measured?quote(product.price,value,'',false,mode==='weight'):null;
  const former=/^[1-9][0-9]{0,12}$/.test(value)?Number(value):0;
  const discount=former>product.price?Number(BigInt(former-product.price)*100n/BigInt(former)):0;
  const dates=[packed&&labels[7]+' '+packed,expires&&labels[8]+' '+expires].filter(Boolean).join(' · ');
  const ready=mode==='basic'||(mode==='promo'?former>product.price:!!estimate&&(!expires||!packed||expires>=packed));
  const valid=ready&&Number.isInteger(copies)&&copies>=1&&copies<=max&&rows.every(r=>r.image);
  const dense=rows.some(r=>r.image && width/r.image.modules < (r.type==='code128' ? 0.19 : 0.26));
  useEffect(()=>{panel.current?.focus();panel.current?.scrollIntoView({block:'start'});},[]);
  async function savePDF() {
    if (!valid || exporting || !panel.current) return;
    const tags=Array.from(panel.current.querySelectorAll<HTMLElement>('.price-tag'));
    setExporting(true);
    setMessage('');
    try {
      const {labelPDF}=await import('./label-pdf');
      await labelPDF(tags,{width:w,height:h,padding,scale,a4,copies});
    } catch {setMessage(t[26]);}
    finally {setExporting(false);}
  }
  return <section className="label-print" ref={panel} tabIndex={-1} aria-label={t[2]}
    onKeyDown={e=>{if(!exporting && e.key==='Escape')close();}}>
    <style>{'@media print { @page { size: '+(a4?'A4':w+'mm '+h+'mm')+'; margin:0 } }'}</style>
    <div className="no-print">
      <header><strong>{t[2]} · {items.length}</strong><button aria-label={t[15]} disabled={exporting} onClick={close}><X size={18}/></button></header>
      <fieldset disabled={exporting} className="label-config">
        {single&&<>
          <label>{labels[0]}<select value={mode} onChange={e=>{choose(e.target.value);enter('');if(e.target.value!=='basic')setSize('50 × 30 mm')}}>
            <option value="basic">{labels[1]}</option><option value="promo">{labels[2]}</option>
            {weighed?<option value="weight">{labels[3]}</option>:<option value="pack">{labels[4]}</option>}
          </select></label>
          {mode!=='basic'&&<label>{labels[mode==='promo'?5:6]}<input value={value} inputMode={mode==='weight'?'decimal':'numeric'} maxLength={13} onChange={e=>enter(e.target.value)}/></label>}
          {measured&&<><label>{labels[7]}<input type="date" value={packed} onChange={e=>stamp(e.target.value)}/></label>
          <label>{labels[8]}<input type="date" min={packed} value={expires} onChange={e=>expiry(e.target.value)}/></label>
          <small>{labels[9]}</small></>}
        </>}
        <label>{t[20]}<select value={size} onChange={e=>setSize(e.target.value as keyof typeof sizes)}>
          {Object.keys(sizes).map(k=><option key={k}>{k}</option>)}</select></label>
        <label>{t[11]} (1–{max})<input type="number" min={1} max={max} value={copies||''} onChange={e=>setCopies(Number(e.target.value))}/></label>
        <label>{t[12]} · {padding} mm<input type="range" min={0} max={2} step={0.5} value={padding} onChange={e=>setPadding(+e.target.value)}/></label>
        <label>{t[13]} · {scale}%<input type="range" min={75} max={100} value={scale} onChange={e=>setScale(+e.target.value)}/></label>
        {single && <><label>{t[20]}<select value={format} onChange={e=>setFormat(e.target.value as Format)}>
          <option value="auto">Auto · {formatNames[detectedFormat(rows[0].code)]}</option>
          {formats.map(f=><option value={f} key={f}>{formatNames[f]}</option>)}</select></label>
          <label>{t[21]}<input maxLength={24} value={sku} placeholder={items[0].attributes?.sku||items[0].id.slice(0,8)} onChange={e=>setSku(e.target.value)}/></label></>}
      </fieldset>
      {items.some(p=>p.alias)&&<label><input type="checkbox" disabled={exporting} checked={alias} onChange={e=>{setAlias(e.target.checked);setFormat('auto');}}/>{t[4]}</label>}
      {single && <button onClick={async()=>{
        try {await navigator.clipboard.writeText(rows[0].code);setMessage(t[0]);}catch{setMessage(t[24]);}
      }}><Copy size={16}/>{t[1]}</button>}
      <small role="status">{message}</small>
      {rows.some(r=>!r.image)&&<p role="alert">{t[10]}</p>}
      {dense&&<p role="alert">{t[19]}</p>}
      <p>{t[27]}</p>
    </div>
    {valid&&<div className={a4?'sheets a4':'sheets'}>
      {rows.flatMap(({item,code,image})=>Array.from({length:copies},(_,n)=>
        <div key={item.id+'-'+n} className="price-tag" style={{width:w+'mm',height:h+'mm',padding:padding+'mm',fontSize:h===20?'6pt':'8pt'}}>
          <small>{mode==='promo'?former.toLocaleString(lang)+' UZS → '+(discount?'−'+discount+'%':labels[2]):measured&&dates?dates:shop+' · '+(single&&sku||item.attributes?.sku||item.id.slice(0,8))}</small>
          <b>{item.name}{estimate?' · '+estimate.quantity+' '+unitName(item.attributes?.unit):''}</b>
          <strong>{estimate?estimate.total.toLocaleString(lang)+' UZS':item.price.toLocaleString(lang)+' UZS / '+unitName(item.attributes?.unit)}</strong>
          <img src={image!.url} alt={code} style={{width:width+'mm'}}/>
          <span style={{fontSize:Math.min(h===20?6:8,(w-2*padding)*4.5/code.length)+'pt'}}>{code}</span>
        </div>))}
    </div>}
    <div className="no-print label-actions">
      <button className="primary-button" disabled={!valid||exporting} onClick={()=>void savePDF()}><Download size={16}/>{exporting?'…':'PDF'}</button>
      <button disabled={!valid||exporting} onClick={async()=>{
      try {await Promise.all(Array.from(panel.current!.querySelectorAll('img'),i=>i.decode()));window.print();}
      catch {setMessage(t[26]);}
    }}><Printer size={18}/>{t[14]} · {valid?copies*items.length:0}</button>
      <button disabled={exporting} onClick={close}>{t[15]}</button></div>
  </section>;
}

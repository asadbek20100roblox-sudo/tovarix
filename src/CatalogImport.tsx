import { openingImport } from './capabilities';
import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';
import { parseCatalogCsv, productFields, validateCatalogRows } from './catalog-input';
import { operationIntent, resolveIntent } from './operation-intent';

const labels = {
  uz: ['Katalog importi','Faylni tahlil qilish','Aniqlanmagan','Noto‘g‘ri yoki takrorlangan qatorlar','Qatorlar','Takrorlarni rad etish','Takrorlarni o‘tkazish','Mavjudlarini yangilash','Importni tasdiqlash','Import bajarilmadi. Fayl, ustun va shtrix-kodlarni tekshiring.','Qo‘shildi / yangilandi / o‘tkazildi','Nomi','Shtrix-kod','Narx','Tannarx'],
  ru: ['Импорт каталога','Проверить файл','Не выбрано','Ошибочные или повторяющиеся строки','Строки','Отклонить дубликаты','Пропустить дубликаты','Обновить существующие','Подтвердить импорт','Импорт не выполнен. Проверьте файл, столбцы и штрихкоды.','Добавлено / обновлено / пропущено','Название','Штрихкод','Цена','Себестоимость'],
  en: ['Import catalog','Preview file','Not mapped','Invalid or duplicate rows','Rows','Reject duplicates','Skip duplicates','Update existing','Confirm import','Import failed. Check the file, columns and barcodes.','Added / updated / skipped','Name','Barcode','Price','Cost'],
};
const modes = ['reject','skip','update'] as const;

export function CatalogImport({client,business,user,store,lang,done}: {
  client:SupabaseClient;business:string;user:string;store:string;lang:Language;done:()=>void;
}) {
  const t=labels[lang];
  const [file,setFile]=useState<File>();
  const [rows,setRows]=useState<unknown[][]>([]);
  const [mapping,setMapping]=useState({name:-1,barcode:-1,price:-1,cost:-1});
  const [mode,setMode]=useState<typeof modes[number]>('reject');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const [summary,setSummary]=useState('');
  const header=rows[0]?.map(value=>String(value??'').trim().toLowerCase()) ?? [];
  const columns={category:header.indexOf('category'),stock:header.indexOf('stock')};
  const opening=columns.category>=0 || columns.stock>=0;
  const parsed=validateCatalogRows(rows.slice(1),mapping,columns);
  const ready=(!opening || openingImport) && parsed.products.length>0&&!parsed.errors.length&&Object.values(mapping).every(i=>i>=0)
    &&new Set(Object.values(mapping)).size===4;

  async function preview() {
    if (!file || busy) return;
    setBusy(true); setError(false); setSummary(''); setRows([]);
    try {
      if (!file.size || file.size>1_000_000) throw new Error('File size');
      const read=file.name.toLowerCase().endsWith('.csv')?parseCatalogCsv(await file.text()):
        await (await import('./spreadsheet')).readSpreadsheetRows(file);
      if (read.length<2 || read.length>501) throw new Error('File rows');
      const header=read[0].map(value=>String(value??'').trim().toLowerCase());
      setMapping({name:header.indexOf('name'),barcode:header.indexOf('barcode'),price:header.indexOf('price'),cost:header.indexOf('cost')});
      setRows(read);
    } catch { setError(true); }
    finally { setBusy(false); }
  }

  async function confirm() {
    if (!ready || busy) return;
    setBusy(true); setError(false);
    try {
      const bytes=new TextEncoder().encode(JSON.stringify(opening?[store,parsed.products]:[mode,parsed.products]));
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),i=>i.toString(16).padStart(2,'0')).join('');
      const storageKey='tovarix.catalog-import.'+user+'.'+business;
      const request=operationIntent(storageKey,{digest});
      const result=opening
        ? await client.rpc('import_opening',{p_business:business,p_store:store,p_request:request,p_rows:parsed.products})
        : await client.rpc('import_catalog',{p_business:business,p_request:request,p_rows:parsed.products,p_mode:mode});
      resolveIntent(storageKey,result.error);
      if (result.error) throw result.error;
      setSummary([result.data.inserted,result.data.updated,result.data.skipped].join(' / '));
      setRows([]); done();
    } catch { setError(true); }
    finally { setBusy(false); }
  }

  return <details className="catalog-edit"><summary>{t[0]}</summary>
    <label>{t[0]} <input type="file" accept=".csv,.xlsx" disabled={busy} onChange={e=>{
      setFile(e.target.files?.[0]); setRows([]); setSummary('');
    }}/></label>
    <button type="button" disabled={busy||!file} onClick={()=>void preview()}>{t[1]}</button>
    {rows.length>1 && <>
      <div className="controls">{productFields.map((field,index)=><label key={field}>{t[11+index]}
        <select value={mapping[field]} disabled={busy} onChange={e=>setMapping({...mapping,[field]:Number(e.target.value)})}>
          <option value={-1}>{t[2]}</option>{rows[0].map((value,i)=><option value={i} key={i}>{i+1} · {String(value??'').slice(0,100)}</option>)}
        </select>
      </label>)}</div>
      {opening && <p role="status">{openingImport
        ? {uz:'Faqat yangi mahsulotlar · boshlang‘ich qoldiq',ru:'Только новые товары · начальные остатки',en:'New products only · opening balances'}[lang]
        : {uz:'Bu ustunlar uchun server yangilanishi kerak',ru:'Эти столбцы требуют обновления сервера',en:'These columns require a server update'}[lang]}</p>}
      <p>{t[4]}: {rows.length-1}</p>
      {parsed.errors.length>0&&<p role="alert">{t[3]}: {parsed.errors.join(', ')}</p>}
      {ready&&<ul>{parsed.products.slice(0,5).map(row=><li key={row.barcode}>{row.name} · {row.barcode} · {row.price} UZS · {row.cost} UZS {row.category} {row.stock}</li>)}</ul>}
      <select hidden={opening} value={opening?'reject':mode} aria-label={t[5]} disabled={busy} onChange={e=>setMode(e.target.value as typeof mode)}>
        {modes.map((value,i)=><option value={value} key={value}>{t[5+i]}</option>)}
      </select>
      <button type="button" disabled={!ready||busy} onClick={()=>void confirm()}>{t[8]}</button>
    </>}
    {error&&<p role="alert">{t[9]}</p>}
    {summary&&<p role="status">{t[10]}: {summary}</p>}
  </details>;
}

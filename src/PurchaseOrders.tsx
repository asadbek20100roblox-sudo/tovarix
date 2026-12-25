import { useEffect, useState, useRef } from 'react';
import type { FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';
import { operationIntent, resolveIntent } from './operation-intent';
import { tashkentDate } from './report-period';
import { filterPurchaseOrders, parsePurchaseOrders, purchaseCounts, purchaseProgress, purchaseRemaining } from './purchase-workbench';
import type { PurchaseFilter, PurchaseLine as Line, PurchaseOrder as Order } from './purchase-workbench';
import './purchase-workbench.css';

type Item = { id: string; name: string };

const copy = {
  uz: ['Buyurtmalar','Yetkazib beruvchi','Hujjat raqami','Mahsulot','Miqdor','Summa (UZS)','Qator qo‘shish','Buyurtma yaratish','Qabul qilish','To‘lov muddati','To‘landi','Naqd','Karta','O‘tkazma','Partiya','Yaroqlilik muddati','Xato. Ma’lumotlarni tekshiring.','Bajarildi','Buyurtmalar yo‘q','Yuklanmoqda'],
  ru: ['Заказы поставщикам','Поставщик','Номер документа','Товар','Количество','Сумма (UZS)','Добавить строку','Создать заказ','Принять','Срок оплаты','Оплачено','Наличные','Карта','Перевод','Партия','Годен до','Ошибка. Проверьте данные.','Готово','Заказов нет','Загрузка'],
  en: ['Purchase orders','Supplier','Document number','Product','Quantity','Total (UZS)','Add line','Create order','Receive','Due date','Paid','Cash','Card','Transfer','Batch','Expiry','Operation failed. Review the details.','Saved','No orders','Loading'],
};
const workbench = {
  uz:{heading:'Buyurtmalar holati',search:'Yetkazib beruvchi, hujjat yoki mahsulot',all:'Barchasi',open:'Qabul qilinmagan',partial:'Qisman qabul qilingan',complete:'To‘liq qabul qilingan',refresh:'Yangilash',retry:'Qayta urinish',readError:'Buyurtmalarni yuklab bo‘lmadi. Yangilang.',scope:'Bu filialdagi server qaytargan oxirgi 100 tagacha buyurtma.',shown:'Ko‘rsatilmoqda',noMatch:'Filtr bo‘yicha buyurtmalar topilmadi.',lineProgress:'To‘liq qabul qilingan mahsulot qatorlari',ordered:'Buyurtma',received:'Qabul qilingan',remaining:'Qoldiq',newOrder:'Yangi buyurtma',removeLine:'Oxirgi qatorni olib tashlash',receiveLocked:'Buyurtmani qabul qilish uchun qo‘shimcha ruxsat kerak.',reset:'Filtrni tozalash'},
  ru:{heading:'Состояние заказов',search:'Поставщик, документ или товар',all:'Все',open:'Не приняты',partial:'Приняты частично',complete:'Приняты полностью',refresh:'Обновить',retry:'Повторить',readError:'Не удалось загрузить заказы. Обновите список.',scope:'До 100 последних заказов этого филиала, возвращённых сервером.',shown:'Показано',noMatch:'Нет заказов по выбранным фильтрам.',lineProgress:'Полностью принятые товарные позиции',ordered:'Заказано',received:'Принято',remaining:'Осталось',newOrder:'Новый заказ',removeLine:'Убрать последнюю строку',receiveLocked:'Для приёмки заказа требуется дополнительное разрешение.',reset:'Сбросить фильтры'},
  en:{heading:'Order status',search:'Supplier, document or product',all:'All',open:'Not received',partial:'Partially received',complete:'Fully received',refresh:'Refresh',retry:'Retry',readError:'Could not load orders. Refresh the list.',scope:'Up to the latest 100 orders returned by the server for this branch.',shown:'Showing',noMatch:'No orders match these filters.',lineProgress:'Fully received product lines',ordered:'Ordered',received:'Received',remaining:'Remaining',newOrder:'New order',removeLine:'Remove last line',receiveLocked:'Receiving orders requires additional permission.',reset:'Clear filters'},
};
type Props = {
  suggestion?:import('./SmartPlanning').DraftLine[];clear:()=>void;canReceive?:boolean;
  client:SupabaseClient;business:string;store:string;user:string;suppliers:Item[];products:Item[];lang:Language;done:()=>void;
};
type OrderRead = {client:SupabaseClient;revision:number;state:'ready';orders:Order[]} | {client:SupabaseClient;revision:number;state:'error'};
const filters: PurchaseFilter[] = ['all','open','partial','complete'];
export function PurchaseOrders(props: Props) {
  // Any user/business/branch change destroys local views and draft forms, preventing stale rows.
  return <PurchaseOrdersScope key={JSON.stringify([props.user,props.business,props.store])} {...props}/>;
}
function PurchaseOrdersScope({client,business,store,user,suppliers,products,lang,done,suggestion,clear,canReceive=true}: Props) {
  const t=copy[lang];
  const w=workbench[lang];
  const [rows,setRows]=useState(1);
  const [draft,fill]=useState<typeof suggestion>();
  const [draftVersion,setDraftVersion]=useState(0);
  const [read,setRead]=useState<OrderRead>();
  const [revision,setRevision]=useState(0);
  const [busy,setBusy]=useState(false);
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState<PurchaseFilter>('all');
  const [status,setStatus]=useState<'saved'|'error'>();
  const sending=useRef(false);
  const receiptEdited=useRef(false);
  const live=useRef(true);
  useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  // Revision/client checks hide the prior response before a fresh request starts.
  const current=read?.revision===revision && read.client===client ? read : undefined;
  const orders=current?.state==='ready'?current.orders:undefined;
  const matched=orders?filterPurchaseOrders(orders,query,'all'):undefined;
  const counts=matched?purchaseCounts(matched):undefined;
  const visible=matched?filterPurchaseOrders(matched,'',filter):undefined;
  const visibleIds=new Set(visible?.map(order=>order.id));
  const amount=(value:number)=>new Intl.NumberFormat(lang,{maximumFractionDigits:3}).format(value);
  useEffect(()=>{
    let active=true;
    void (async()=>{
      try {
        const result=await client.rpc('purchase_orders_view',{p_business:business,p_store:store});
        if (!active) return;
        if (result.error) throw result.error;
        setRead({client,revision,state:'ready',orders:parsePurchaseOrders(result.data)});
      } catch {if(active)setRead({client,revision,state:'error'});}
    })();
    return ()=>{active=false;};
  },[client,business,store,revision]);
  async function submit(event:FormEvent<HTMLFormElement>, order?:Order, item?:Line) {
    event.preventDefault();
    if (sending.current || (order&&!canReceive)) return;
    const form=event.currentTarget;
    const f=new FormData(form);
    const scope=[user,business,store,order?.id??'create',item?.product??''].join('.');
    const intent='tovarix.purchase-order.'+scope;
    sending.current=true;setBusy(true);setStatus(undefined);
    try {
      if (!navigator.onLine) throw new Error('Offline');
      const context={p_business:business,p_store:store};
      const quantities=f.getAll('qty').map(Number);
      const totals=f.getAll('total').map(Number);
      const payload=order&&item ? {...context,p_order:order.id,p_product:item.product,p_quantity:quantities[0],
        p_due:f.get('due'),p_paid:f.has('paid'),p_method:f.get('method'),p_batch:f.get('batch')||null,p_expiry:f.get('expiry')||null}
        : {...context,p_supplier:f.get('supplier'),p_reference:f.get('reference'),
          p_lines:f.getAll('product').map((product_id,index)=>({product_id,quantity:quantities[index],total:totals[index]}))};
      const result=await client.rpc(order?'receive_purchase_order':'create_purchase_order',
        {...payload,p_request:operationIntent(intent,payload)});
      resolveIntent(intent,result.error);
      if (result.error) throw result.error;
      if(!live.current)return;
      form.reset();receiptEdited.current=false;if(!order){setRows(1);fill(undefined);setDraftVersion(n=>n+1);}
      setRevision(n=>n+1);setStatus('saved');done();
    } catch {if(live.current)setStatus('error');}
    finally {sending.current=false;if(live.current)setBusy(false);}
  }
  function refresh() {
    if(receiptEdited.current&&!window.confirm({uz:'Qabul qilishning saqlanmagan ma’lumotlari o‘chadi. Yangilaysizmi?',ru:'Несохранённые данные приёмки будут сброшены. Обновить?',en:'Unsaved receipt details will be cleared. Refresh?'}[lang]))return;
    receiptEdited.current=false;setRevision(n=>n+1);
  }
  return <details className="purchase-workbench" data-update-blocked={busy} open={suggestion||draft?true:undefined}><summary>{t[0]}</summary>
    {suggestion&&<button disabled={busy} onClick={()=>{
      if(window.confirm({uz:'Qoralamani almashtirish?',ru:'Заменить черновик?',en:'Replace order draft?'}[lang])){
        fill(suggestion);setRows(suggestion.length);setDraftVersion(n=>n+1);clear()
      }
    }}>{t[0]} · {suggestion.length}</button>}
    {status&&<p role={status==='error'?'alert':'status'}>{t[status==='error'?16:17]}</p>}
    <h3>{w.newOrder}</h3>
    <form className="purchase-new-order" key={draftVersion} onSubmit={event=>void submit(event)}>
      <label>{t[1]} <select required name="supplier" aria-label={t[1]}><option value="">—</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label>{t[2]} <input name="reference" maxLength={100} required/></label>
      {Array.from({length:rows},(_,index)=><fieldset className="controls" key={index}>
        <label>{t[3]} <select defaultValue={draft?.[index]?.product} required name="product" aria-label={t[3]}><option value="">—</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>{t[4]} <input name="qty" type="number" min=".001" step=".001" max="1000000" defaultValue={draft?.[index]?.quantity} required/></label>
        <label>{t[5]} <input name="total" type="number" min="1" max="1000000000000" step="1" defaultValue={draft?.[index]?.total} required/></label>
      </fieldset>)}
      <div className="purchase-line-actions">
        <button type="button" disabled={busy||rows>=50} onClick={()=>setRows(count=>count+1)}>{t[6]}</button>
        {rows>1&&<button type="button" disabled={busy} onClick={()=>{setRows(count=>Math.max(1,count-1));fill(previous=>previous?.slice(0,rows-1));}}>{w.removeLine}</button>}
      </div>
      <button className="primary-button" disabled={busy}>{t[7]}</button>
    </form>
    <section className="purchase-order-list" aria-label={w.heading} aria-busy={!current}>
      <div className="purchase-list-header"><h3>{w.heading}</h3>
        <button type="button" disabled={busy||!current} onClick={refresh}>{w.refresh}</button></div>
      <p className="purchase-scope">{w.scope}</p>
      {!canReceive&&<p className="purchase-scope">{w.receiveLocked}</p>}
      {!current&&<p role="status">{t[19]}</p>}
      {current?.state==='error'&&<div role="alert" className="purchase-read-error"><p>{w.readError}</p>
        <button type="button" disabled={busy} onClick={()=>setRevision(n=>n+1)}>{w.retry}</button></div>}
      {orders&&counts&&visible&&<>
        <label className="purchase-search">{w.search}<input type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label>
        <div className="purchase-filters" role="group" aria-label={w.heading}>
          {filters.map(key=><button key={key} type="button" aria-pressed={filter===key} onClick={()=>setFilter(key)}>
            <span>{w[key]}</span><strong>{amount(counts[key])}</strong></button>)}
        </div>
        <div className="purchase-results"><p role="status">{w.shown}: {amount(visible.length)} / {amount(orders.length)}</p>
          {(filter!=='all'||query)&&<button type="button" onClick={()=>{setQuery('');setFilter('all');}}>{w.reset}</button>}</div>
        {!visible.length&&<p>{orders.length?w.noMatch:t[18]}</p>}
        {orders.map(order=>{
          const progress=purchaseProgress(order);
          return <article className="purchase-order-card" hidden={!visibleIds.has(order.id)} key={order.id}><header>
            <div><h4>{order.reference}</h4><p>{order.supplier}</p></div>
            <span className="purchase-status" data-status={progress.status}>{w[progress.status]}</span>
          </header>
          <div className="purchase-progress"><div><span>{w.lineProgress}</span><b>{amount(progress.completed)} / {amount(progress.lines)}</b></div>
            <progress value={progress.completed} max={progress.lines} aria-label={w.lineProgress}/></div>
          {order.items.map(item=><section className="purchase-order-line" key={item.product}><header><strong>{item.name}</strong><small>{amount(item.total)} UZS</small></header>
            <dl className="purchase-line-quantities">
              <div><dt>{w.ordered}</dt><dd>{amount(item.ordered)}</dd></div>
              <div><dt>{w.received}</dt><dd>{amount(item.received)}</dd></div>
              <div><dt>{w.remaining}</dt><dd>{amount(purchaseRemaining(item))}</dd></div>
            </dl>
        {canReceive&&purchaseRemaining(item)>0&&<details><summary>{t[8]}</summary><form onChange={()=>{receiptEdited.current=true;}} onSubmit={event=>void submit(event,order,item)}>
          <label>{t[4]} <input name="qty" type="number" min=".001" step=".001" max={purchaseRemaining(item)} required/></label>
          <label>{t[9]} <input name="due" type="date" defaultValue={tashkentDate()} required/></label>
          <label><input type="checkbox" name="paid"/>{t[10]}</label>
          <select name="method" aria-label={t[10]} defaultValue="transfer">{['cash','card','transfer'].map((method,i)=><option key={method} value={method}>{t[11+i]}</option>)}</select>
          <label>{t[14]} <input name="batch" maxLength={120}/></label>
          <label>{t[15]} <input name="expiry" type="date"/></label>
          <button disabled={busy}>{t[8]}</button>
        </form></details>}
      </section>)}
    </article>})}
      </>}
    </section>
  </details>;
}

import { useEffect, useState, useRef } from 'react';
import type { FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';
import { operationIntent, resolveIntent } from './operation-intent';
import { tashkentDate } from './report-period';

type Item = { id: string; name: string };
type Line = { product: string; name: string; ordered: number; received: number; total: number };
type Order = { id: string; reference: string; supplier: string; items: Line[] };
const copy = {
  uz: ['Buyurtmalar','Yetkazib beruvchi','Hujjat raqami','Mahsulot','Miqdor','Summa (UZS)','Qator qo‘shish','Buyurtma yaratish','Qabul qilish','To‘lov muddati','To‘landi','Naqd','Karta','O‘tkazma','Partiya','Yaroqlilik muddati','Xato. Ma’lumotlarni tekshiring.','Bajarildi','Buyurtmalar yo‘q','Yuklanmoqda'],
  ru: ['Заказы поставщикам','Поставщик','Номер документа','Товар','Количество','Сумма (UZS)','Добавить строку','Создать заказ','Принять','Срок оплаты','Оплачено','Наличные','Карта','Перевод','Партия','Годен до','Ошибка. Проверьте данные.','Готово','Заказов нет','Загрузка'],
  en: ['Purchase orders','Supplier','Document number','Product','Quantity','Total (UZS)','Add line','Create order','Receive','Due date','Paid','Cash','Card','Transfer','Batch','Expiry','Operation failed. Review the details.','Saved','No orders','Loading'],
};
export function PurchaseOrders({client,business,store,user,suppliers,products,lang,done,suggestion,clear}: {
  suggestion?:import('./SmartPlanning').DraftLine[];clear:()=>void;
  client:SupabaseClient;business:string;store:string;user:string;suppliers:Item[];products:Item[];lang:Language;done:()=>void;
}) {
  const t=copy[lang];
  const [rows,setRows]=useState(1);
  const [draft,fill]=useState<typeof suggestion>();
  const [orders,setOrders]=useState<Order[]>();
  const [revision,setRevision]=useState(0);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState<'saved'|'error'>();
  const sending=useRef(false);
  useEffect(()=>{
    let active=true;
    void client.rpc('purchase_orders_view',{p_business:business,p_store:store}).then(result=>{
      if (!active) return;
      if (result.error) setStatus('error');
      else setOrders(result.data);
    });
    return ()=>{active=false;};
  },[client,business,store,revision]);
  async function submit(event:FormEvent<HTMLFormElement>, order?:Order, item?:Line) {
    event.preventDefault();
    if (sending.current) return;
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
      form.reset();if(!order){setRows(1);fill(undefined);}
      setRevision(n=>n+1);setStatus('saved');done();
    } catch {setStatus('error');}
    finally {sending.current=false;setBusy(false);}
  }
  return <details open={suggestion||draft?true:undefined}><summary>{t[0]}</summary>
    {suggestion&&<button disabled={busy} onClick={()=>{
      if(window.confirm({uz:'Qoralamani almashtirish?',ru:'Заменить черновик?',en:'Replace order draft?'}[lang])){
        fill(suggestion);setRows(suggestion.length);clear()
      }
    }}>{t[0]} · {suggestion.length}</button>}
    {status&&<p role={status==='error'?'alert':'status'}>{t[status==='error'?16:17]}</p>}
    {!orders&&!status&&<p role="status">{t[19]}</p>}
    {orders?.length===0&&<p>{t[18]}</p>}
    <form key={JSON.stringify(draft)} onSubmit={event=>void submit(event)}>
      <label>{t[1]} <select required name="supplier" aria-label={t[1]}><option value="">—</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label>{t[2]} <input name="reference" maxLength={100} required/></label>
      {Array.from({length:rows},(_,index)=><fieldset className="controls" key={index}>
        <label>{t[3]} <select defaultValue={draft?.[index]?.product} required name="product" aria-label={t[3]}><option value="">—</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>{t[4]} <input name="qty" type="number" min=".001" step=".001" max="1000000" required/></label>
        <label>{t[5]} <input name="total" type="number" min="1" max="1000000000000" step="1" required/></label>
      </fieldset>)}
      <button type="button" disabled={busy||rows>=50} onClick={()=>setRows(count=>count+1)}>{t[6]}</button>
      <button disabled={busy}>{t[7]}</button>
    </form>
    {orders?.map(order=><article key={order.id}><h3>{order.reference} · {order.supplier}</h3>
      {order.items.map(item=><details key={item.product}><summary>
        {item.name} · {item.received}/{item.ordered} · {new Intl.NumberFormat(lang).format(item.total)} UZS
      </summary>
        {item.received<item.ordered&&<form onSubmit={event=>void submit(event,order,item)}>
          <label>{t[4]} <input name="qty" type="number" min=".001" step=".001" max={Math.round((item.ordered-item.received)*1000)/1000} required/></label>
          <label>{t[9]} <input name="due" type="date" defaultValue={tashkentDate()} required/></label>
          <label><input type="checkbox" name="paid"/>{t[10]}</label>
          <select name="method" aria-label={t[10]} defaultValue="transfer">{['cash','card','transfer'].map((method,i)=><option key={method} value={method}>{t[11+i]}</option>)}</select>
          <label>{t[14]} <input name="batch" maxLength={120}/></label>
          <label>{t[15]} <input name="expiry" type="date"/></label>
          <button disabled={busy}>{t[8]}</button>
        </form>}
      </details>)}
    </article>)}
  </details>;
}

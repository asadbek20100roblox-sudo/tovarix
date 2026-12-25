import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';

type Event = {id:string; action:string; created_at:string; actor_id:string; detail?:{delta?:number;previous?:number;count?:number;reason?:string}};
const actionNames:Record<string,readonly [string,string,string]>={
 'ai.price.cancel':['AI narx taklifi bekor qilindi','Предложение ИИ по цене отменено','AI price proposal cancelled'],
 'ai.price.confirm':['AI narx taklifi tasdiqlandi','Предложение ИИ по цене подтверждено','AI price proposal confirmed'],
 'barcode.add':['Shtrix-kod qo‘shildi','Штрихкод добавлен','Barcode added'],
 'barcode.remove':['Shtrix-kod olib tashlandi','Штрихкод удалён','Barcode removed'],
 'business.onboard':['Biznes yaratildi','Предприятие создано','Business created'],
 'catalog.import':['Katalog import qilindi','Каталог импортирован','Catalog imported'],
 'customer.profile':['Mijoz profili yangilandi','Профиль клиента обновлён','Customer profile updated'],
 'debt.cancel':['Qarz bekor qilindi','Долг отменён','Debt cancelled'],
 'debt.open':['Qarz ochildi','Долг открыт','Debt opened'],
 'debt.repay':['Qarz to‘landi','Долг погашен','Debt repaid'],
 'debt.reschedule':['Qarz muddati o‘zgardi','Срок долга изменён','Debt rescheduled'],
 'debt.return':['Qarz qaytarishi qayd etildi','Возврат по долгу учтён','Debt return recorded'],
 'debt.schedule':['Qarz jadvali o‘zgardi','График долга изменён','Debt schedule updated'],
 'demo.create':['Sinov yozuvi yaratildi','Тестовая запись создана','Demo record created'],
 'demo.remove':['Sinov yozuvi olib tashlandi','Тестовая запись удалена','Demo record removed'],
 'expense.paid':['Xarajat to‘landi','Расход оплачен','Expense paid'],
 'expense.record':['Xarajat qayd etildi','Расход записан','Expense recorded'],
 'loyalty.checkout':['Bonusli savdo qayd etildi','Продажа с бонусами учтена','Loyalty checkout recorded'],
 'loyalty.configure':['Bonus tizimi sozlandi','Бонусная система настроена','Loyalty settings updated'],
 'product.price':['Mahsulot narxi o‘zgardi','Цена товара изменена','Product price changed'],
 'promo.grant':['Promo-kod berildi','Промокод выдан','Promotion code granted'],
 'purchase.order':['Xarid buyurtmasi yaratildi','Заказ поставщику создан','Purchase order created'],
 'retail.policy':['Savdo qoidalari o‘zgardi','Правила продаж изменены','Retail policy updated'],
 'sale.checkout':['Savdo qayd etildi','Продажа записана','Sale recorded'],
 'sale.partial_return':['Qisman qaytarish','Частичный возврат','Partial return'],
 'sale.return':['Savdo qaytarildi','Продажа возвращена','Sale returned'],
 'shift.close':['Kassa smenasi yopildi','Кассовая смена закрыта','Cashier shift closed'],
 'shift.open':['Kassa smenasi ochildi','Кассовая смена открыта','Cashier shift opened'],
 'staff.created':['Xodim hisobi yaratildi','Аккаунт сотрудника создан','Employee account created'],
 'staff.change':['Xodim huquqlari o‘zgardi','Права сотрудника изменены','Employee access changed'],
 'staff.display_name':['Xodim ismi o‘zgardi','Имя сотрудника изменено','Employee name changed'],
 'staff.suspension':['Xodimning kirish holati o‘zgardi','Доступ сотрудника изменён','Employee access updated'],
 'staff.branch_scope':['Filiallarga ruxsat o‘zgardi','Доступ к филиалам изменён','Branch access changed'],
 'stock.adjust':['Ombor qoldig‘i tuzatildi','Остаток скорректирован','Stock adjusted'],
 'stock.count':['Ombor sanaldi','Инвентаризация','Stock counted'],
 'subscription.manual':['Obuna yangilandi','Подписка обновлена','Subscription updated'],
};
export function Activity({client,business,lang,product,store,staffNames}: {
  client:SupabaseClient; business:string;lang:Language;product?:string;store?:string;staffNames?:Record<string,string>;
}) {
  const [events,setEvents]=useState<Event[]>([]);
  const [status,setStatus]=useState<'busy'|'error'|'done'>('busy');
  const t={
    uz:['Harakatlar jurnali','Ombor tuzatishlari tarixi','Yuklanmoqda…','Yuklab bo‘lmadi','Yozuvlar yo‘q','Ijrochi nomi ko‘rsatilmagan','Qayta urinish'],
    ru:['Журнал действий','История корректировок склада','Загрузка…','Ошибка загрузки','Нет записей','Исполнитель не указан','Повторить'],
    en:['Activity log','Stock adjustment history','Loading…','Unable to load','No records','Actor name unavailable','Retry'],
  }[lang];
  const tr=(action:string)=>(Object.hasOwn(actionNames,action)?actionNames[action]:['Do‘kon faoliyati','Операция магазина','Shop activity'])[{uz:0,ru:1,en:2}[lang]];
  async function load() {
    setStatus('busy');
    try {
      let request=client.from('audit_log').select(product?'id,action,actor_id,created_at,detail':'id,action,actor_id,created_at')
        .eq('business_id',business).order('created_at',{ascending:false}).limit(50);
      if(product && store) request=request.eq('detail->>product',product).eq('detail->>store',store).in('action',['stock.adjust','stock.count']);
      const {data,error}=await request.overrideTypes<Event[],{merge:false}>();
      if(error)throw error;
      setEvents(data??[]);
      setStatus('done');
    } catch {
      setEvents([]);
      setStatus('error');
    }
  }
  return <details className="retail-log" onToggle={e=>{if(e.currentTarget.open)void load();}}>
    <summary>{product?t[1]:t[0]}</summary>
    {status==='busy'?<p role="status">{t[2]}</p>:status==='error'?<div role="alert"><p>{t[3]}</p><button type="button" onClick={()=>void load()}>{t[6]}</button></div>:events.length===0?<p>{t[4]}</p>:
      events.map(item=><article key={item.id}><b>{tr(item.action)} {item.detail?.delta ?? (item.detail?.count!=null ? item.detail.previous+' → '+item.detail.count : '')}</b>{item.detail?.reason}
        <small>{new Date(item.created_at).toLocaleString(lang,{timeZone:'Asia/Tashkent'})} · {staffNames?.[item.actor_id]||t[5]}</small>
      </article>)}
  </details>;
}

import {useState} from 'react';
import type {Language} from './labels';
import {Markup} from './RetailPOS';
import {ScanReview} from './ScanReview';
import {modeNames} from './SmartAI';
import {unitLabel} from './units';

type Item={id:string;name:string;stock:number;attributes:{unit:string}};
const labels={
 uz:['Namunaviy hisob · Gemini ishlatilmaydi','Aksiya','Soni','7 kunlik talab','Tavsiya etilgan xarid','Yalpi foyda','Xarajat','Yetkazib berish narxini tekshiring.','Qoralama'],
 ru:['Пример расчёта без Gemini','Акция','Количество','Спрос на 7 дней','Рекомендуемая закупка','Валовая прибыль','Расходы','Проверьте стоимость доставки.','Черновик'],
 en:['Sample calculation without Gemini','Promotion','Quantity','7-day demand','Suggested order','Gross profit','Expenses','Check delivery costs.','Draft']
};
export function DemoCommerce({lang,items}:{lang:Language;items:Item[]}){
 const [draft,set]=useState(''),[price,apply]=useState(15000),[count,num]=useState(3),[promo,choose]=useState('2+1');
 const t=labels[lang],names=modeNames[lang],item=items[0];
 const total=promo==='2+1'?price*(count-Math.floor(count/3)):promo==='10%'?Math.round(price*0.9)*count:Math.max(0,price-1000)*count;
 return <div className="demo-commerce">
 <strong>Smart AI &amp; Commerce · DEMO</strong><small>{t[0]}</small>
 <p className="notice" role="note">{{uz:'Bu namuna. Asosiy ilovada aksiyalar, prognoz va maslahatchi (STANDARD+), foto skanerlar (PRO+) hali yoqilmagan.',ru:'Это пример. В основном приложении пока не включены акции, прогноз и советник (STANDARD+), сканеры по фото (PRO+).',en:'Preview only. Promotions, forecast and advisor (STANDARD+), and photo scanners (PRO+) are not enabled in the live app yet.'}[lang]}</p>
 <ScanReview sample lang={lang} products={items} onProduct={p=>set(p.name+' · '+unitLabel(p.unit,lang))}/>
 <ScanReview sample lang={lang} products={items} onInvoice={rows=>set(rows.map(r=>items.find(p=>p.id===r.product_id)?.name+' × '+r.quantity+' · '+r.total+' UZS').join(' / '))}/>
 {draft&&<output>{t[8]} · {draft}</output>}
 {item&&<details><summary>{names.forecast}</summary>{item.name} · {t[3]} ≈ 49<br/>{t[4]} · {Math.max(0,49-item.stock)}</details>}
 <details><summary>{names.advisor}</summary>{t[5]} · 320 000 → 320 000 UZS<br/>{t[6]} · 80 000 → 120 000 UZS<br/>{t[7]}</details>
 <Markup price={price} cost={10000} lang={lang} apply={apply}/>
 <details><summary>{t[1]}</summary>
 <label>{t[1]}<select value={promo} onChange={e=>choose(e.target.value)}>{['2+1','10%','−1 000 UZS'].map(p=><option key={p}>{p}</option>)}</select></label>
 <label>{t[2]}<input type="number" value={count} min={1} max={999} onChange={e=>num(Math.max(1,Math.min(999,Math.floor(+e.target.value))))}/></label>
 <output>{price} × {count} → {total} UZS</output></details>
 </div>
}

import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Language } from './labels';
import { plans } from './plans';

const featureNames = {
  uz: {ai:'Ruxsat berilganda AI yordamchi', debts:'Qarz daftari', expenses:'Xarajatlar', suppliers:'Yetkazib beruvchilar', purchases:'Xaridlar', smart_qarz:'Smart Qarz'},
  ru: {ai:'AI-помощник при включённом доступе', debts:'Долговая книга', expenses:'Расходы', suppliers:'Поставщики', purchases:'Закупки', smart_qarz:'Smart Qarz'},
  en: {ai:'AI assistant when enabled', debts:'Debt book', expenses:'Expenses', suppliers:'Suppliers', purchases:'Purchases', smart_qarz:'Smart Qarz'},
};

const words = {
  uz: ['Tariflar','oy','yil','Mahsulotlar','Xodimlar','Filiallar','AI so‘rovlari / kun','Kassa, ombor, cheklar va qaytarishlar','Amaldagi tarif','Tanlash','Oldingi tarif','Keyingi tarif','Uzaytirish','Sinov muddati'],
  ru: ['Тарифы','месяц','год','Товары','Сотрудники','Филиалы','Запросы AI в день','Касса, склад, чеки и возвраты','Текущий тариф','Выбрать','Предыдущий тариф','Следующий тариф','Продлить','Пробный период'],
  en: ['Plans','month','year','Products','Employees','Branches','AI requests per day','POS, inventory, receipts and returns','Current plan','Select','Previous plan','Next plan','Renew','Trial'],
} as const;

export function PlanCarousel({ lang, activePlan, trial, onChoose }: {
  lang: Language; activePlan?: string; trial?: boolean; onChoose?: (plan: string) => void;
}) {
  const t = words[lang];
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const format = new Intl.NumberFormat(lang, { style: 'currency', currency: 'UZS', maximumFractionDigits: 0 });
  function move(index: number) {
    const node = track.current;
    const card = node?.children[index];
    if (!node || !card) return;
    const left = card.getBoundingClientRect().left - node.getBoundingClientRect().left - (node.clientWidth - card.clientWidth) / 2;
    node.scrollTo({ left: node.scrollLeft + left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  function sync() {
    const node = track.current;
    if (!node) return;
    const center = node.getBoundingClientRect().left + node.clientWidth / 2;
    const distances = Array.from(node.children, card => Math.abs(card.getBoundingClientRect().left + card.clientWidth / 2 - center));
    setPage(distances.indexOf(Math.min(...distances)));
  }
  return <section className="plan-carousel" aria-label={t[0]}>
    <h2>{t[0]}</h2>
    {activePlan && <p>{trial ? t[13] : t[8]} · <strong>{activePlan}</strong></p>}
    <div ref={track} className="plan-track" tabIndex={0} aria-label={t[0]} role="group" onScroll={sync}
      onKeyDown={event => {
        const next = { ArrowRight: page + 1, ArrowLeft: page - 1, Home: 0, End: plans.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        move(Math.max(0, Math.min(plans.length - 1, next)));
      }}>
      {plans.map((plan, index) => <article data-selected={index === page} key={plan.id} aria-label={plan.id} className={activePlan === plan.id ? 'current-plan' : ''}>
        <h3>{plan.id}</h3>
        <strong>{format.format(plan.monthly)} / {t[1]}</strong>
        <small>{format.format(plan.yearly)} / {t[2]}</small>
        <dl>{[[t[3],plan.products],[t[4],plan.employees],[t[5],plan.branches],[t[6],plan.aiPerDay]].map(([label,limit]) =>
          <div key={label}><dt>{label}</dt><dd>{typeof limit === 'number' ? limit.toLocaleString(lang) : '∞'}</dd></div>)}</dl>
        <ul><li>{t[7]}</li>{plan.features.map(feature => <li key={feature}>{featureNames[lang][feature]}</li>)}</ul>
        {activePlan === plan.id && <small>{trial ? t[13] : t[8]}</small>}
        {onChoose && plan.id !== 'FREE' && <button className="primary-button block" type="button" onClick={() => onChoose(plan.id)}>
          {activePlan === plan.id && !trial ? t[12] : t[9]} · {plan.id}
        </button>}
      </article>)}
    </div>
    <div className="plan-controls">
      <button type="button" aria-label={t[10]} disabled={!page} onClick={() => move(page-1)}><ChevronLeft/></button>
      {plans.map((p,i) => <button key={p.id} className="plan-dot" type="button" aria-label={p.id}
        aria-current={page===i ? 'true' : undefined} onClick={() => move(i)}/>)}
      <button type="button" aria-label={t[11]} disabled={page===plans.length-1} onClick={() => move(page+1)}><ChevronRight/></button>
    </div>
    <span className="plan-announcement" aria-live="polite">{plans[page].id} · {page+1}/{plans.length}</span>
  </section>;
}

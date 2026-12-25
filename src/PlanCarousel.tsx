import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Language } from './labels';
import { plans } from './plans';
import { aiDefault,planGates,planLimits,planStory,model3dPlanCap,type Gate } from './plan-presentation';
import './plan-presentation.css';

const smartBuild=import.meta.env.VITE_SMART_AI_104==='1';

const featureNames = {
  uz: {ai:'Ruxsat berilganda AI yordamchi', debts:'Qarz daftari', expenses:'Xarajatlar', suppliers:'Yetkazib beruvchilar', purchases:'Xaridlar', smart_qarz:'Smart Qarz'},
  ru: {ai:'AI-помощник при включённом доступе', debts:'Долговая книга', expenses:'Расходы', suppliers:'Поставщики', purchases:'Закупки', smart_qarz:'Smart Qarz'},
  en: {ai:'AI assistant when enabled', debts:'Debt book', expenses:'Expenses', suppliers:'Suppliers', purchases:'Purchases', smart_qarz:'Smart Qarz'},
};
const gateNames:Record<Language,Record<Gate,string>>={
 uz:{staff:'Xodimlarga login va parol yaratish',forecast:'AI: talab prognozi',advisor:'AI: biznes maslahatchi',product:'AI: mahsulotni aniqlash',invoice:'AI: yukxatni o‘qish',retailImport:'Kengaytirilgan import',retailScale:'Mos tarozi bilan ishlash',retailPrices:'Kengaytirilgan narx boshqaruvi',retailPayments:'Mavjud kartali savdo to‘lovi hisobi',unbranded:'Brend imzosiz ichki chek',model3d:'3D mahsulot modeli (GLB sinovi)'},
 ru:{staff:'Создание логина и пароля сотрудника',forecast:'AI: прогноз спроса',advisor:'AI: бизнес-советник',product:'AI: распознавание товара',invoice:'AI: распознавание накладной',retailImport:'Расширенный импорт товаров',retailScale:'Работа с совместимыми весами',retailPrices:'Расширенное управление ценами',retailPayments:'Учёт карточной части существующих продаж',unbranded:'Внутренний чек без фирменной подписи',model3d:'3D-модели товаров (GLB-пилот)'},
 en:{staff:'Create employee login and password',forecast:'AI: demand forecast',advisor:'AI: business advisor',product:'AI: scan product',invoice:'AI: scan invoice',retailImport:'Extended catalog import',retailScale:'Compatible scales',retailPrices:'Advanced price controls',retailPayments:'Ledger for existing sale card payments',unbranded:'Internal receipt without brand signature',model3d:'3D product models (GLB pilot)'}
};

const words = {
  uz: ['Tariflar','oy','yil','Mahsulotlar','Xodimlar','Filiallar','AI so‘rovlari / kun','Kassa, ombor, cheklar va qaytarishlar','Amaldagi tarif','Tanlash','Oldingi tarif','Keyingi tarif','Uzaytirish','Sinov muddati'],
  ru: ['Тарифы','месяц','год','Товары','Сотрудники','Филиалы','Запросы AI в день','Касса, склад, чеки и возвраты','Текущий тариф','Выбрать','Предыдущий тариф','Следующий тариф','Продлить','Пробный период'],
  en: ['Plans','month','year','Products','Employees','Branches','AI requests per day','POS, inventory, receipts and returns','Current plan','Select','Previous plan','Next plan','Renew','Trial'],
} as const;
const explanations={
 uz:{intro:'Savdo hajmingiz va jamoangizga mos tarifni tanlang.',day:'kun',week:'hafta',initial:'Standart AI limiti',legacy:'Oddiy AI',smart:'Smart AI',owner:'Egasi xodimlar limitiga kirmaydi.',limit:'PREMIUM texnik limitlari ko‘rsatilgan.',quota:'AI raqamlari dastlabki tarif limitidir. Haqiqiy qolgan limit va ruxsatlarni AI bo‘limida tekshiring.',details:'Funksiyalar va shartlar',includes:'Tarif tarkibi',extra:'Serverga bog‘liq imkoniyatlar',gated:'Mos tarif, xizmatning faolligi, sozlamalar va ruxsatlar talab qilinadi. Tarifning o‘zi mavjud bo‘lmagan xizmatni yoqmaydi.',compare:'Barcha tariflarni taqqoslash',yes:'Bor',no:'Yo‘q',conditional:'Shartli',one:'Faqat egasi',upTo:'Gacha',modelNote:'GLB sinovi: PLUS — 5 ta, PRO / PREMIUM — 20 ta slot har bir biznes uchun, model 5 MiB gacha. Umumiy sinov limiti 100 ta slot. Haqiqiy ruxsatni mahsulot kartasida tekshiring: egasi saqlaydi, xodimlar ko‘radi.',modelSlots:'slot',staffNote:'Login ochish faqat egasiga ruxsat. Har bir xodimning huquqlari alohida.',compareIntro:'Shartli belgisi — xizmatni faollashtirish uchun qo‘shimcha talablar bor.'},
 ru:{intro:'Выберите тариф под размер магазина и команды.',day:'день',week:'нед.',initial:'Начальный лимит AI',legacy:'Обычный AI',smart:'Smart AI',owner:'Владелец не входит в лимит сотрудников.',limit:'У PREMIUM указаны технические потолки.',quota:'Числа AI — начальные значения тарифа. Актуальные остаток и права смотрите в разделе AI.',details:'Функции и условия',includes:'В составе тарифа',extra:'Возможности с серверными условиями',gated:'Нужны подходящий тариф, готовый сервер, настройки и права. Смена тарифа сама по себе не включает недоступную услугу.',compare:'Сравнить все тарифы',yes:'Да',no:'Нет',conditional:'Условно',one:'Только владелец',upTo:'До',modelNote:'GLB-пилот: PLUS — 5, PRO / PREMIUM — 20 слотов на бизнес, модель до 5 MiB. Общий лимит — 100 слотов. Фактический доступ проверяется в карточке товара: владелец сохраняет, сотрудники просматривают.',modelSlots:'слотов',staffNote:'Создание логина — только владельцем. Права каждого сотрудника назначаются отдельно.',compareIntro:'«Условно» — возможность зависит от готовности сервера и прав.'},
 en:{intro:'Choose a plan for your shop and team size.',day:'day',week:'week',initial:'Initial AI allowance',legacy:'Basic AI',smart:'Smart AI',owner:'The owner is not counted as an employee.',limit:'PREMIUM technical ceilings are shown.',quota:'AI figures are initial plan defaults. Check your remaining allowance and permissions in AI.',details:'Features and conditions',includes:'Included in this plan',extra:'Server-dependent capabilities',gated:'Requires an eligible plan, ready server, settings and permissions. A plan change alone does not activate an unavailable service.',compare:'Compare all plans',yes:'Yes',no:'No',conditional:'Conditional',one:'Owner only',upTo:'Up to',modelNote:'GLB pilot: PLUS — 5, PRO / PREMIUM — 20 slots per business, up to 5 MiB per model. Shared cap: 100 slots. Check actual access in product details: owners manage models and authorized staff view them.',modelSlots:'slots',staffNote:'Only the owner can create logins. Each employee has separately assigned permissions.',compareIntro:'“Conditional” means additional server and permission requirements apply.'}
} as const;

export function PlanCarousel({ lang, activePlan, trial, onChoose }: {
  lang: Language; activePlan?: string; trial?: boolean; onChoose?: (plan: string) => void;
}) {
  const t = words[lang],v=explanations[lang];
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const format = new Intl.NumberFormat(lang, { style: 'currency', currency: 'UZS', maximumFractionDigits: 0 });
  const number=new Intl.NumberFormat(lang,{maximumFractionDigits:0});
  const aiLabel=v.initial+' · '+(smartBuild?v.smart:v.legacy);
  const aiText=(p:typeof plans[number])=>{const a=aiDefault(p,smartBuild);return number.format(a.requests)+' / '+v[a.period]};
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
  const compareRows=[
    [t[1]+' · UZS',(p:typeof plans[number])=>number.format(p.monthly)],
    [t[2]+' · UZS',(p:typeof plans[number])=>number.format(p.yearly)],
    [t[3],(p:typeof plans[number])=>number.format(planLimits(p).products)],
    [t[4],(p:typeof plans[number])=>number.format(planLimits(p).employees)],
    [t[5],(p:typeof plans[number])=>number.format(planLimits(p).branches)],
    [aiLabel,aiText],
    [featureNames[lang].expenses+' / '+featureNames[lang].suppliers+' / '+featureNames[lang].purchases,(p:typeof plans[number])=>(p.features as readonly string[]).includes('expenses')?v.yes:v.no],
    [featureNames[lang].smart_qarz,(p:typeof plans[number])=>(p.features as readonly string[]).includes('smart_qarz')?v.yes:v.no],
    ...(['staff','forecast','advisor','product','invoice','retailImport','retailScale','retailPrices','retailPayments','unbranded','model3d'] as const).map(g=>[
      gateNames[lang][g],(p:typeof plans[number])=>planGates(p.id).includes(g)?v.conditional+(g==='model3d'?' · '+model3dPlanCap(p.id)+' '+v.modelSlots:''):v.no
    ] as const)
  ] as const;
  return <section className="plan-carousel" aria-label={t[0]}>
    <h2>{t[0]}</h2>
    <p className="plan-intro">{v.intro}</p>
    {activePlan && <p>{trial ? t[13] : t[8]} · <strong>{activePlan}</strong></p>}
    <div ref={track} className="plan-track" tabIndex={0} aria-label={t[0]} role="group" onScroll={sync}
      onKeyDown={event => {
        if(event.target!==event.currentTarget)return;
        const next = { ArrowRight: page + 1, ArrowLeft: page - 1, Home: 0, End: plans.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        move(Math.max(0, Math.min(plans.length - 1, next)));
      }}>
      {plans.map((plan, index) => {
        const limits=planLimits(plan),story=planStory(plan.id,lang),gates=planGates(plan.id);
        return <article data-selected={index === page} key={plan.id} aria-label={plan.id} className={activePlan === plan.id ? 'current-plan' : ''}>
          <h3>{plan.id}</h3>
          <div className="plan-audience">
            <b>{story.audience}</b>
            <p>{story.benefit}</p>
          </div>
          <strong>{format.format(plan.monthly)} / {t[1]}</strong>
          <small>{format.format(plan.yearly)} / {t[2]}</small>
          <dl>{[[t[3],number.format(limits.products)],[t[4],limits.employees?number.format(limits.employees):'0 · '+v.one],[t[5],number.format(limits.branches)],[aiLabel,aiText(plan)]].map(([label,limit]) =>
            <div key={label}><dt>{label}</dt><dd>{limit}</dd></div>)}</dl>
          <small className="plan-threshold">{v.owner}{plan.id==='PREMIUM'?' '+v.limit:''}</small>
          <details className="plan-card-details">
            <summary aria-label={v.details+' — '+plan.id}>{v.details}</summary>
            <h4>{v.includes}</h4>
            <ul><li>{t[7]}</li>{plan.features.map(feature => <li key={feature}>{featureNames[lang][feature]}</li>)}</ul>
            {gates.length>0&&<><h4>{v.extra}</h4><p>{v.gated}</p><ul className="plan-gated-list">{gates.map(g=><li key={g}>{gateNames[lang][g]}{g==='model3d'?' · '+model3dPlanCap(plan.id)+' '+v.modelSlots:''}</li>)}</ul></>}
            {gates.includes('staff')&&<p>{v.staffNote}</p>}
            {gates.includes('model3d')&&<p>{v.modelNote}</p>}
            <p>{v.quota}</p>
          </details>
          {activePlan === plan.id && <small className="plan-current-mark">{trial ? t[13] : t[8]}</small>}
          {onChoose && plan.id !== 'FREE' && <button className="primary-button block" type="button" onClick={() => onChoose(plan.id)}>
            {activePlan === plan.id && !trial ? t[12] : t[9]} · {plan.id}
          </button>}
        </article>;
      })}
    </div>
    <div className="plan-controls">
      <button type="button" aria-label={t[10]} disabled={!page} onClick={() => move(page-1)}><ChevronLeft/></button>
      {plans.map((p,i) => <button key={p.id} className="plan-dot" type="button" aria-label={p.id}
        aria-current={page===i ? 'true' : undefined} onClick={() => move(i)}/>)}
      <button type="button" aria-label={t[11]} disabled={page===plans.length-1} onClick={() => move(page+1)}><ChevronRight/></button>
    </div>
    <span className="plan-announcement" aria-live="polite">{plans[page].id} · {page+1}/{plans.length}</span>
    <p className="plan-quota-notice">{v.quota}</p>
    <details className="plan-comparison">
      <summary>{v.compare}</summary>
      <p>{v.compareIntro} {v.owner} {v.limit}</p>
      <div className="plan-comparison-rows">{compareRows.map(([name,value])=><div className="plan-comparison-row" key={name}>
        <h4>{name}</h4><dl>{plans.map(p=><div key={p.id}><dt>{p.id}</dt><dd>{value(p)}</dd></div>)}</dl>
      </div>)}</div>
    </details>
  </section>;
}

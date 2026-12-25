// Synthetic, network-free navigation specimen; no real accounts or data.
import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AppNavigation} from '../../../src/AppNavigation';
import '../../../src/style.css';
import '../../../src/client.css';

const titles={
 en:['Overview','Checkout','Products','Inventory','Locations','Settings','Customers','Suppliers','Employees','TOVARIX AI','Purchases','Analytics','Expenses','Support','Receipts','Customer debts and repayments'],
 ru:['Главная','Касса','Товары','Склад','Филиалы','Настройки','Клиенты','Поставщики','Сотрудники','TOVARIX AI','Закупки','Аналитика','Расходы','Поддержка','Чеки','Долги покупателей и погашения'],
 uz:['Bosh sahifa','Kassa','Mahsulotlar','Ombor','Filiallar','Sozlamalar','Mijozlar','Yetkazib beruvchilar','Xodimlar','TOVARIX AI','Xaridlar','Tahlil','Xarajatlar','Yordam','Cheklar','Mijozlarning qarz va to‘lovlari'],
};
const params = new URLSearchParams(location.search);
const lang = params.get('lang') ?? 'en';
const palette = params.get('palette') ?? 'green';
const theme = params.get('theme') ?? 'light';
document.documentElement.dataset.tvxPalette=palette;
document.documentElement.dataset.tvxMode=theme;
document.documentElement.lang=lang;
function Fixture(){
 const [tab,setTab]=useState(0);
 const [restricted,setRestricted]=useState(false);
 const [scope,setScope]=useState('fixture-one');
 const [locked,setLocked]=useState(true);
 const access=id=>id===13||(id===6&&restricted)?'hidden':id===10&&locked?'plan':'open';
 return <main className={'workspace '+theme} data-palette={palette}>
  <AppNavigation account="fixture" noticeScope={scope} lang={lang} pages={titles[lang]} access={access} go={setTab} tab={tab} profile="Fictional Operator" online={true} alerts={[]} desktop={true}/>
  <h1>{titles[lang][tab]}</h1><article><p>Local synthetic fixture.</p><button data-test="go-customer" onClick={()=>setTab(6)}>Visit customer view</button><button data-test="go-long" onClick={()=>setTab(15)}>Visit long view name</button><button data-test="revoke" onClick={()=>{setRestricted(true);setTab(0)}}>Revoke customer view</button><button data-test="other-scope" onClick={()=>{setScope('fixture-two');setTab(0)}}>Switch shop</button><button data-test="toggle-lock" onClick={()=>setLocked(!locked)}>Toggle plan lock</button></article>
 </main>;
}
createRoot(document.querySelector('#root')).render(<Fixture/>);

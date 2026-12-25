import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { QuantityDialog, Tender } from '../../../src/RetailPOS';
import { RetailPrices } from '../../../src/RetailPrices';
import { InventoryLots } from '../../../src/InventoryLots';
import '../../../src/style.css';
import '../../../src/client.css';
import '../../../src/client-theme.css';
import '../../../src/retail.css';

const query = new URLSearchParams(location.search);
const lang = query.get('lang') || 'en';
const theme = query.get('theme') || 'light';
const palette = query.get('palette') || 'green';
document.documentElement.lang = lang;
document.documentElement.dataset.tvxPalette = palette;
document.documentElement.dataset.tvxMode = theme;
const day = n => new Date(Date.now() + n*86400000 + 5*3600000).toISOString().slice(0,10);
const products = [
 {id:'a',name:'Choy',price:10000,cost:9000},
 {id:'b',name:'Шоколад',price:12000,cost:8000},
 {id:'c',name:'Qora non · '+ 'Uzun nom '.repeat(14)+'test',price:6000,cost:5000}
];
const lots=[
 {label:'Fixture later',expires_on:day(50),quantity:12},
 {label:'Fixture soon',expires_on:day(2),quantity:3},
 {label:'Fixture expired',expires_on:day(-2),quantity:2}
];
let reads=0;
window.requests=[];
const client={
 async rpc(name,payload){
  window.requests.push({name,payload});
  if(name==='inventory_lots'){
   reads++;
   if(query.has('retry') && reads===1)return {error:{code:'TEST'},data:null};
   return {error:null,data:query.has('noSoon')?lots.filter(lot=>lot.label!=='Fixture soon'):lots};
  }
  if(name==='retail_prices')return {error:null,data:{updated:payload.p_rows.length}};
  throw new Error('Unexpected request '+name);
 }
};
function App(){
 const [value,set]=useState(''), [quantity,save]=useState(null), [open,setOpen]=useState(query.has('quantity'));
 return <main className={'workspace '+theme} data-palette={palette}>
  <div className="page-enter">
   <section aria-label="Tender fixture"><Tender due={39000} {...{lang,value,set}}/></section>
   <section aria-label="Weight fixture"><button onClick={()=>setOpen(true)}>Open scale fixture</button><output data-testid="quantity">{quantity}</output>
   {open&&<QuantityDialog lang={lang} item={{name:'Synthetic weight',price:12000,attributes:{unit:'kg'}}} available={1.375} existing={0.625} scope="fixture" close={()=>setOpen(false)} save={save}/>}</section>
   <section aria-label="Pricing fixture"><RetailPrices items={products} client={client} business="fixture-shop" lang={lang} done={()=>{}}/></section>
   <section aria-label="Lots fixture"><InventoryLots client={client} business="fixture-shop" store="fixture-store" product="fixture-product" user="fixture" lang={lang} done={()=>{}}/></section>
  </div></main>;
}
createRoot(document.getElementById('root')).render(<App/>);

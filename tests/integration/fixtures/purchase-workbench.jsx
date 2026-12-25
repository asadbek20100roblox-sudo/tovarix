// Synthetic rows/requests only. The actual RPC is never reached.
import {createRoot} from 'react-dom/client';
import {useState} from 'react';
import {PurchaseOrders} from '../../../src/PurchaseOrders';
import '../../../src/style.css';
import '../../../src/client.css';
const line=(product,name,ordered,received)=>({product,name,ordered,received,total:100000});
const order=(id,reference,supplier,items)=>({id,reference,supplier,items});
let rows=[
 order('complete','C-01','Vendor Alpha',[line('tea','Tea',2,2)]),
 order('part','P-01','Vendor Beta',[line('tea','Tea',2,2),line('rice','Rice',1000,500)]),
 order('open','O-01','Vendor Beta',[line('coffee','Coffee',0.3,0)]),
];
const other=[order('other','Other branch','Other Vendor',[line('soap','Soap',1,0)])];
window.fixture={reads:[],writes:[],defer:false,resolve:null,error:false};
const client={rpc:async(name,args)=>{
 const f=window.fixture;
 if(name==='purchase_orders_view'){
  f.reads.push(args);const data=structuredClone(args.p_store==='other'?other:rows);
  if(f.defer){f.defer=false;return new Promise(resolve=>{window.fixture.resolve=()=>resolve({data,error:null});});}
  if(f.error){f.error=false;return {data:null,error:{code:'503'}};}
  return {data,error:null};
 }
 if(name==='receive_purchase_order'){
  f.writes.push({name,args});
  const line=rows.find(o=>o.id===args.p_order).items.find(i=>i.product===args.p_product);
  line.received=Math.round((line.received+args.p_quantity)*1000)/1000;
  return {data:'receipt-fixture',error:null};
 }
 throw Error('Unexpected RPC '+name);
}};
function App(){
 const [store,setStore]=useState('main');
 const [lang,setLang]=useState('en');
 const [suggestion,setSuggestion]=useState();
 const [canReceive,setCanReceive]=useState(true);
 return <main><div><button onClick={()=>setStore('other')}>Switch branch</button><button onClick={()=>setLang('ru')}>RU</button><button onClick={()=>setLang('uz')}>UZ</button></div>
 <button onClick={()=>setSuggestion([{product:'tea',quantity:3.25,total:32500}])}>Load suggested order</button><button onClick={()=>setCanReceive(false)}>Revoke receipt permission</button><PurchaseOrders canReceive={canReceive} suggestion={suggestion} client={client} business="business" user="user" store={store} lang={lang}
 suppliers={[{id:'s',name:'Vendor Alpha'}]} products={[{id:'tea',name:'Tea'}]} done={()=>{}} clear={()=>setSuggestion(undefined)}/></main>;
}
createRoot(document.querySelector('#root')).render(<App/>);

// Real production screens with a local in-memory, read-only test client.
import { createRoot } from 'react-dom/client';
import { Workspace } from '../../../src/Workspace';
import '../../../src/style.css';
import '../../../src/client.css';
import '../../../src/barcodes.css';
const person={id:'customer',name:'Muhammadali Abdurasulov Abdurahmonovich',phone:'+998 00 000 00 00'};
const tables={businesses:[{id:'local-shop',owner_id:'fixture',name:'Sinov do‘koni'}],stores:[{id:'branch',name:'Filial'}],contacts:[person],expenses:[{id:'expense',amount:975000000,description:'Yetkazib berish va qadoqlash xarajatlari'}]};
const amount=123456789012;
const report={totals:{sales:2,revenue:amount,profit:amount/2,cash:amount,card:0},branches:[],operators:[],popular:[],slow:[]};
const rpcData={
  financial_access:{cost:true,profit:true},workspace_features:{expenses:true,purchases:true,suppliers:true},
  customer_balance_index:{customer:String(amount)},customer_profile:{balance:String(amount),credit_sales:2,group:null,note:null,credit_limit:null},sales_report:report,
  debt_book:{total:String(amount),count:1,overdue:String(amount),due_today:'0',repaid:'50000',smart:false,rows:[{...person,balance:amount,repaid:0,opened:amount,due_on:'2026-12-22',days:-3,created_at:'2026-12-18',sale_id:null,cancelled_at:null,samples:null,late:null}]},
  debt_history:[{request_id:'q',kind:'opening',amount,created_at:'2026-12-18',note:'Yetkazib berish uchun hisoblangan summa',payment_method:null}]
};
const client={auth:{onAuthStateChange:cb=>{queueMicrotask(()=>cb('SIGNED_IN',{user:{id:'fixture',user_metadata:{},email:'local@example.invalid'}}));return {data:{subscription:{unsubscribe(){}}}}}},
  from:table=>{let one=false,after=false;const q=new Proxy({}, {get(_,key){if(key==='then')return (ok,fail)=>Promise.resolve({error:null,data:after?[]:one?(tables[table]?.[0]??null):(tables[table]??[])}).then(ok,fail);return ()=>{if(key==='gt')after=true;if(key==='maybeSingle'||key==='single')one=true;return q}}});return q},
  rpc:name=>Promise.resolve({data:rpcData[name]??null,error:null})};
localStorage.setItem('tovarix.language',new URLSearchParams(location.search).get('lang')??'uz');
localStorage.setItem('tovarix.theme',new URLSearchParams(location.search).get('theme')??'light');
createRoot(document.querySelector('#root')).render(<Workspace client={client}/>);

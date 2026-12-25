// Synthetic read-only browser fixture: no actual Auth, Storage, or product records.
import {createRoot} from 'react-dom/client';
import {Workspace} from '../../../src/Workspace';
import '../../../src/style.css';import '../../../src/client.css';import '../../../src/barcodes.css';
const product={id:'00000000-0000-4000-8000-000000000101',name:'Sinov smartfoni',barcode:'12345678',price:1200000,cost:700000,attributes:{unit:'dona'}};
const tables={businesses:[{id:'00000000-0000-4000-8000-000000000102',owner_id:'fixture',name:'Sinov do‘koni'}],stores:[{id:'branch',name:'Filial'}],catalog_access:[product],stock:[{product_id:product.id,quantity:12}]};
const flags=new URLSearchParams(location.search);window.modelCalls={access:0,view:0};
const client={auth:{onAuthStateChange:cb=>{queueMicrotask(()=>cb('SIGNED_IN',{user:{id:'fixture',user_metadata:{},email:'local@example.invalid'}}));return {data:{subscription:{unsubscribe(){}}}}}},
 from:table=>{let one=false,after=false;const q=new Proxy({}, {get(_,key){if(key==='then')return(ok,fail)=>Promise.resolve({error:null,data:after?[]:one?(tables[table]?.[0]??null):(tables[table]??[])}).then(ok,fail);return()=>{if(key==='gt')after=true;if(key==='maybeSingle'||key==='single')one=true;return q}}});return q},
 rpc:name=>{let data=null;if(name==='financial_access')data={cost:true,profit:true};if(name==='workspace_features')data={expenses:true,purchases:true,suppliers:true};if(name==='product_model_access'){window.modelCalls.access++;data={view:flags.get('locked')!=='1',manage:false,present:true}};const promise=Promise.resolve({data,error:null});promise.abortSignal=()=>promise;return promise},
 functions:{invoke:async(name,options)=>{if(!name.startsWith('product-model?')||options.method!=='GET')throw Error('Unexpected mutation');window.modelCalls.view++;const data=await(await fetch('/demo-phone.glb')).blob();return {data,error:null}}}};
localStorage.setItem('tovarix.language','uz');localStorage.setItem('tovarix.theme','light');createRoot(document.querySelector('#root')).render(<Workspace client={client}/>);

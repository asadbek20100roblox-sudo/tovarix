// Real Workspace screen, local synthetic read-only client (no Supabase credentials).
import {createRoot} from 'react-dom/client';
import {Workspace} from '../../../src/Workspace';
import '../../../src/style.css';
import '../../../src/client.css';
import '../../../src/barcodes.css';
const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',c='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const row=(id,created_at,business_id='fixture-business',store_id='fixture-branch')=>({id,business_id,store_id,operator_id:'fixture',created_at,total:70000,cost:40000,items:[{product_id:'fixture-product',name:'Synthetic product',quantity:1,price:70000}],cash:70000,card:0,credit:false,sale_returns:null,partial_returns:[]});
const sales=[row(a,'2026-12-25T19:00:00.000Z'),row(b,'2026-12-25T19:00:00.000Z','other-business'),row(c,'2026-12-26T19:00:00.000Z')];
const tables={businesses:[{id:'fixture-business',owner_id:'fixture',name:'Synthetic store'}],stores:[{id:'fixture-branch',business_id:'fixture-business',name:'Synthetic branch'}],sales_access:sales};
const rpcData={financial_access:{cost:true,profit:true},workspace_features:{expenses:true,purchases:true,suppliers:true}};
window.saleRequests=[];
const client={
 auth:{onAuthStateChange:cb=>{queueMicrotask(()=>cb('SIGNED_IN',{user:{id:'fixture',user_metadata:{},email:'local@example.invalid'}}));return {data:{subscription:{unsubscribe(){}}}}}},
 from(table){
  let one=false,after=false,sort=null,limit=Infinity,signal;const operations=[];let columns='';const predicates=[];
  const q=new Proxy({}, {get(_,key){
    if(key==='then')return(ok,fail)=>{
      let list=(tables[table]??[]).slice();
      if(table==='sales_access'){
        window.saleRequests.push({columns,operations:[...operations],limit});
        list=list.filter(r=>predicates.every(p=>p(r)));
        if(sort)list.sort((x,y)=>String(x[sort.field]).localeCompare(String(y[sort.field]))*(sort.ascending?1:-1));
        list=list.slice(0,limit);
      }else if(after)list=[];
      return (signal?.aborted?Promise.reject(new DOMException('Aborted','AbortError')):Promise.resolve({error:null,data:one?list[0]??null:list})).then(ok,fail);
    };
    return(...args)=>{
      const [field,val]=args;
      if(key==='select')columns=field;
      if(key==='eq'){operations.push([key,field,val]);predicates.push(r=>r[field]===val)}
      if(key==='gt'){after=true;operations.push([key,field,val]);predicates.push(r=>r[field]>val)}
      if(['gte','lt','lte'].includes(key)){
        operations.push([key,field,val]);const compare=field==='created_at'?(r)=>Date.parse(r[field])-Date.parse(val):(r)=>Number(r[field])-Number(val);
        predicates.push(r=>key==='gte'?compare(r)>=0:key==='lt'?compare(r)<0:compare(r)<=0);
      }
      if(key==='order')sort={field,ascending:val?.ascending!==false};
      if(key==='limit')limit=field;
      if(key==='abortSignal')signal=field;
      if(key==='maybeSingle'||key==='single')one=true;
      if(['insert','update','delete','upsert'].includes(key))throw Error('Synthetic fixture disallows writes');
      return q;
    };
  }});
  return q;
 },
 rpc:name=>{
   if(['return_sale','partial_return','checkout','checkout_with_debt'].includes(name))throw Error('Synthetic fixture disallows sale mutations');
   const r=Promise.resolve({data:rpcData[name]??null,error:null});r.abortSignal=()=>r;return r;
 }
};
localStorage.setItem('tovarix.language','ru');localStorage.setItem('tovarix.theme','light');
createRoot(document.querySelector('#root')).render(<Workspace client={client}/>);

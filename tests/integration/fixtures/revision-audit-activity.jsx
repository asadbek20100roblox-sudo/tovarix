import {createRoot} from 'react-dom/client';
import {Activity} from '../../../src/Activity';
import '../../../src/style.css';
import '../../../src/client.css';
const params=new URLSearchParams(location.search);const lang=params.get('lang')||'ru';
const events=[
 {id:'fixture-event-1',action:'stock.adjust',created_at:'2026-12-25T12:00:00Z',actor_id:'aabbccdd-aaaa-4aaa-8aaa-aaaaaaaaaaaa',detail:{delta:-3,reason:'Synthetic recount'}},
 {id:'fixture-event-2',action:'staff.future_event',created_at:'2026-12-25T12:01:00Z',actor_id:'bbccddaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',detail:{previous:4,count:2}},
];
let attempts=0;
const client={from:()=>{let q=new Proxy({},{get(_,key){if(key==='then')return(ok,fail)=>{const promise=params.has('failure')&&attempts++===0?Promise.reject(Error('Synthetic rejection')):Promise.resolve({data:events,error:null});return promise.then(ok,fail)};return()=>q}});return q}};
createRoot(document.querySelector('#root')).render(<main className="workspace light"><div data-sample="stock"><Activity {...{client,lang}} business="synthetic" store="branch" product="product"/></div><div data-sample="staff"><Activity {...{client,lang}} business="synthetic" staffNames={{'aabbccdd-aaaa-4aaa-8aaa-aaaaaaaaaaaa':'Fixture cashier'}}/></div></main>);

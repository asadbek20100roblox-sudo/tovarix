// Synthetic browser-only fault injection. No real customer account or network request.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
import {createRoot} from 'react-dom/client';
import {useState} from 'react';
import {SupportDesk} from './src/SupportDesk';
import {Balance} from './src/Balance';
import {CustomerDebts} from './src/CustomerDebts';
import {AccountAccess} from './src/AccountAccess';
import {SmartPlanning} from './src/SmartPlanning';
import {CreditReturns} from './src/CreditReturns';
const wait=(type,args={})=>Object.assign(new Promise(resolve=>window.pending.push({type,args,resolve})),{abortSignal(){return this}});
window.pending=[];window.writes=[];
const client={auth:{signInWithPassword:()=>wait('signIn')},rpc:(name,args)=>name==='registration_open'?Promise.resolve({data:true}):wait(name,args),from:(table)=>({
 select:()=>{const q={eq:()=>q,order:()=>q,limit:()=>q,then:(ok,bad)=>wait(table).then(ok,bad)};return q},
 insert:data=>{window.writes.push(data);return wait('insert')}
})};
const noop=()=>{};
const id='00000000-0000-4000-8000-00000000000';
function Demo(){const [business,setBusiness]=useState('A'),[mode,setMode]=useState('support');
return <main className="workspace light" data-palette="green"><nav className="controls">{['support','balance','debts','account','planning','credit'].map(n=><button key={n} onClick={()=>setMode(n)}>{'fixture '+n}</button>)}<button onClick={()=>setBusiness(b=>b==='A'?'B':'A')}>fixture switch</button></nav>
{mode==='support'&&<SupportDesk client={client} lang="en" business={business}/>}
{mode==='balance'&&<Balance client={client} lang="en" business={business}/>}
{mode==='debts'&&<CustomerDebts client={client} business={business} user={id+'1'} store={id+'2'} lang="en" notify={noop}/>}
{mode==='account'&&<AccountAccess client={client} lang="en" recovery={false} finishRecovery={noop}/>}
{mode==='planning'&&<SmartPlanning client={client} lang="en" business={business} store="fixture-store" revision={0} products={[]} quantity={()=>0} notify={noop}/>}
{mode==='credit'&&<CreditReturns client={client} business={business} user='fixture-user' sale='fixture-sale' items={[{product_id:'p1',name:'Fixture product',quantity:2,partial_returnable:true}]} returned={[]} completed={false} lang='en' done={noop}/>}</main>}
createRoot(document.body).render(<Demo/>);
`},define:{'import.meta.env':'{"VITE_STAFF_ACCOUNTS":"1","VITE_BALANCE_74":"1"}','process.env.NODE_ENV':'"production"'},jsx:'automatic',bundle:true,write:false,loader:{'.css':'empty','.svg':'dataurl','.png':'dataurl'}});
const out=process.env.TVX_REVISION_SHOTS;
if(out)await mkdir(out,{recursive:true});
const wallet={version:1,cash:111111,bonus:1000,contract:'START',plan:'START',renew:false,eligible:false,price:39000,months:1,ending:false,low:false,history:[]};
const debt={id:'123',name:'Synthetic Contact',phone:null,due_on:'2026-12-26',days:0,balance:1000,opened:1000,repaid:0,created_at:'2026-12-25',cancelled_at:null,sale_id:null,samples:null,late:null};
const overview={total:'1000',count:1,overdue:'0',due_today:'1000',repaid:'0',smart:false,rows:[debt]};
const ticket={id:'ticket1',subject:'Synthetic A ticket',message:'Test fixture only'};
async function fixture(t){
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--single-process','--disable-gpu']});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});page.setDefaultTimeout(6500);
 const errors=[],unexpected=[];page.on('pageerror',e=>errors.push(e.message));
 t.after(async()=>{await browser.close();assert.deepEqual(errors,[],'unexpected page errors');assert.deepEqual(unexpected,[],'unexpected non-fixture network requests')});
 await page.route('**/*',r=>{if(new URL(r.request().url()).hostname!=='127.0.0.1'){unexpected.push(new URL(r.request().url()).hostname);return r.abort()}return r.fulfill({contentType:'text/html',body:'<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body></body></html>'})});
 await page.goto('http://127.0.0.1/');await page.evaluate(()=>{document.documentElement.dataset.tvxPalette='green';document.documentElement.dataset.tvxMode='light'});
 for(const path of ['src/style.css','src/retail.css','src/client.css','src/client-theme.css','src/client-night.css','src/workspace-disclosure.css','src/balance.css','src/business-night.css','src/business-revision.css'])await page.addStyleTag({path});
 await page.addScriptTag({content:bundle.outputFiles[0].text});
 await page.getByRole('button',{name:'fixture support'}).waitFor();
 const reply=async(type,result,idx=0)=>{await page.waitForFunction(([type,idx])=>window.pending.filter(x=>x.type===type).length>idx,[type,idx]);await page.evaluate(([type,result,idx])=>window.pending.filter(x=>x.type===type)[idx].resolve(result),[type,result,idx])};
 const shot=async(name)=>{if(out)await page.screenshot({path:out+'/'+name+'.png',fullPage:true})};
 return {page,reply,shot};
}
test('support: scope change clears old tickets, failed load offers retry',async t=>{
 const {page,reply,shot}=await fixture(t);
 await reply('support_tickets',{data:[ticket]});
 await page.getByText(ticket.subject,{exact:true}).waitFor();
 await page.getByRole('button',{name:'fixture switch'}).click();
 await shot('support-switch');
 assert.equal(await page.getByText(ticket.subject,{exact:true}).count(),0,'old shop ticket visible while new shop request is pending');
 await reply('support_tickets',{error:{message:'synthetic internal backend details'}},1);
 await page.getByRole('alert').getByText('Could not load support requests.').waitFor();
 assert.equal(await page.getByText('synthetic internal backend details',{exact:false}).count(),0);
 await page.getByRole('button',{name:'Retry',exact:true}).click();
 await reply('support_tickets',{data:[]},2);
 await page.getByText('No support requests yet.',{exact:true}).waitFor();
 await shot('support-empty');
 for(const width of [320,390,430,1440]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'support overflows at '+width)}
});
test('support: duplicate submission blocked even if dispatched before rerender',async t=>{
 const {page,reply}=await fixture(t);
 await reply('support_tickets',{data:[]});
 await page.getByRole('textbox',{name:'Subject'}).fill('Synthetic');
 await page.getByRole('textbox',{name:'Message'}).fill('Fixture message');
 await page.evaluate(()=>{const form=document.querySelector('form');form.dispatchEvent(new SubmitEvent('submit',{bubbles:true,cancelable:true}));form.dispatchEvent(new SubmitEvent('submit',{bubbles:true,cancelable:true}))});
 assert.equal(await page.evaluate(()=>window.writes.length),1,'multiple support requests were written from double submit');
 await reply('insert',{data:null});
 await reply('support_tickets',{data:[ticket]},1);
 await page.getByText(ticket.subject,{exact:true}).waitFor();
});
test('balance: rejected scope switch must not show or confirm prior shop wallet',async t=>{
 const {page,reply,shot}=await fixture(t);
 await page.getByRole('button',{name:'fixture balance'}).click();
 await reply('shop_balance',{data:wallet});
 await page.getByText('111,111 UZS',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Review',exact:true}).click();
 await reply('shop_balance',{data:{at:'2026-12-25',cashAfter:72111,bonusAfter:0,plan:'START',cost:39000}},1);
 await page.getByRole('button',{name:'Confirm',exact:true}).waitFor();
 await page.getByRole('button',{name:'fixture switch'}).click();
 await shot('balance-switch');
 assert.equal(await page.getByText('111,111 UZS',{exact:true}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Confirm',exact:true}).count(),0);
 await reply('shop_balance',{error:{message:'denied'}},2);
 await page.getByRole('alert').waitFor();
});
test('debt ledger: stale search result cannot be opened while filters pending',async t=>{
 const {page,reply,shot}=await fixture(t);
 await page.getByRole('button',{name:'fixture debts'}).click();
 await reply('debt_book',{data:overview});
 await page.locator('.debt-person').waitFor();
 const stale=await page.getByRole('textbox',{name:'Name or phone'}).evaluate(async el=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'different');el.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,20));return document.querySelectorAll('.debt-person').length});
 await shot('ledger-search-pending');
 assert.equal(stale,0,'stale debt remains actionable during search debounce');
 await reply('debt_book',{data:{...overview,rows:[],total:'0',count:0}},1);
 await page.getByText('No debt records yet',{exact:false}).waitFor();
});
test('debt ledger: adding supplier must not display previous customer choices',async t=>{
 const {page,reply,shot}=await fixture(t);
 await page.getByRole('button',{name:'fixture debts'}).click();
 await reply('debt_book',{data:overview});
 await page.getByRole('button',{name:'Add debt',exact:true}).click();
 await reply('contacts',{data:[{id:'customer-1',name:'Synthetic Customer'}]});
 await page.getByRole('option',{name:'Synthetic Customer'}).waitFor({state:'attached'});
 await page.getByRole('button',{name:'Close',exact:true}).click();
 await page.getByRole('button',{name:'Supplier debt',exact:true}).click();
 await page.getByRole('button',{name:'Add debt',exact:true}).click();
 await shot('ledger-supplier-loading');
 assert.equal(await page.getByRole('option',{name:'Synthetic Customer'}).count(),0,'customer options survived supplier scope change');
 await reply('contacts',{data:[{id:'supplier-1',name:'Synthetic Supplier'}]},1);
 await page.getByRole('option',{name:'Synthetic Supplier'}).waitFor({state:'attached'});
});
test('sign-in: cannot change auth mode while submitting credentials',async t=>{
 const {page,reply,shot}=await fixture(t);
 await page.getByRole('button',{name:'fixture account'}).click();
 await page.getByRole('textbox',{name:'Email'}).fill('synthetic@example.test');
 await page.locator('[name=password]').fill('Synthetic123456');
 await page.locator('form .primary-button').click();
 await page.waitForFunction(()=>window.pending.some(x=>x.type==='signIn'));
 await shot('auth-pending');
 assert.equal(await page.getByRole('button',{name:'Reset password',exact:true}).isEnabled(),false,'mode transition can misattribute async sign-in result');
 assert.equal(await page.getByRole('button',{name:'Resend confirmation',exact:true}).isEnabled(),false);
 await reply('signIn',{error:{message:'synthetic',code:'invalid_credentials'}});
 // The control stays visible throughout the pending operation. Wait for React to commit the enabled state, not mere visibility.
 await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Reset password'&&!b.disabled));
 assert.equal(await page.getByRole('button',{name:'Reset password',exact:true}).isEnabled(),true);
 assert.equal(await page.getByRole('button',{name:'Resend confirmation',exact:true}).isEnabled(),true);
});

test('smart planning: loading never appears missing and failed request can retry',async t=>{
 const {page,reply,shot}=await fixture(t);
 await page.getByRole('button',{name:'fixture planning'}).click();
 await page.waitForFunction(()=>window.pending.some(x=>x.type==='smart_business'));
 await shot('planning-pending');
 assert.equal(await page.getByText('Loading planning data…',{exact:true}).count(),1,'planning section completely disappears while query pending');
 await reply('smart_business',{error:{message:'synthetic'}});
 await page.getByRole('alert').waitFor();
 await page.getByRole('button',{name:'Retry',exact:true}).click();
 await reply('smart_business',{data:{today:'2026-12-26',stock:{},plans:[]}},1);
 const card=page.locator('.smart-card').first();
 await card.locator('summary').click();
 await card.getByLabel('Name',{exact:true}).waitFor();
 assert.equal(await page.getByRole('alert').count(),0);
 await shot('planning-open');
});

test('credit return: selecting the partial mode must never submit a full credit return',async t=>{
 const {page,reply,shot}=await fixture(t);
 await page.getByRole('button',{name:'fixture credit'}).click();
 await page.locator('details summary').click();
 const kind=page.getByRole('combobox',{name:'Credit sale return',exact:true});
 await kind.selectOption({label:'Partial return'});
 await shot('credit-partial');
 assert.equal(await page.getByRole('button',{name:'Confirm',exact:true}).isEnabled(),false,'empty partial selection allowed a full credit return');
 await page.evaluate(()=>document.querySelector('.tvx-credit-return form').dispatchEvent(new SubmitEvent('submit',{bubbles:true,cancelable:true})));
 assert.equal(await page.evaluate(()=>window.pending.some(x=>x.type==='return_credit_sale'||x.type==='partial_credit_return')),false,'incomplete partial form must not initiate any return RPC');
 await page.getByRole('combobox',{name:'Product to return',exact:true}).selectOption('p1');
 await page.getByRole('spinbutton',{name:'Quantity',exact:true}).fill('1');
 await page.getByRole('textbox',{name:'Reason',exact:true}).fill('Synthetic return');
 await page.getByRole('button',{name:'Confirm',exact:true}).click();
 await page.waitForFunction(()=>window.pending.some(x=>x.type==='partial_credit_return'));
 const call=await page.evaluate(()=>window.pending.find(x=>x.type==='partial_credit_return').args);
 assert.equal(call.p_product,'p1');assert.equal(call.p_quantity,1);
 assert.equal(await page.evaluate(()=>window.pending.some(x=>x.type==='return_credit_sale')),false);
 await reply('partial_credit_return',{data:null});
 await reply('credit_return_result',{data:{reversed:'1000',refunded:'0'}});
 await page.getByText('Server confirmed the return.',{exact:false}).waitFor();
 await shot('credit-partial-success');
});

test('credit return: invalid server summary keeps the exact retry intent and screen visible',async t=>{
 const {page,reply}=await fixture(t);
 await page.getByRole('button',{name:'fixture credit'}).click();await page.locator('details summary').click();
 await page.getByRole('textbox',{name:'Reason',exact:true}).fill('Synthetic return');
 await page.getByRole('button',{name:'Confirm',exact:true}).click();await page.waitForFunction(()=>window.pending.some(x=>x.type==='return_credit_sale'));
 const request=await page.evaluate(()=>window.pending.find(x=>x.type==='return_credit_sale').args.p_request);
 assert.equal(await page.locator('.tvx-credit-return').getAttribute('data-update-blocked'),'true','in-flight financial operation must block update reload');
 await reply('return_credit_sale',{data:'synthetic-result'});await reply('credit_return_result',{data:{reversed:'invalid',refunded:'0'}});
 await page.getByText('Return unconfirmed. Retry this request.',{exact:true}).waitFor();
 assert.ok(await page.getByRole('button',{name:'Retry',exact:true}).isVisible());
 await page.getByRole('button',{name:'Retry',exact:true}).click();await page.waitForFunction(()=>window.pending.filter(x=>x.type==='return_credit_sale').length===2);
 assert.equal(await page.evaluate(()=>window.pending.filter(x=>x.type==='return_credit_sale')[1].args.p_request),request);
 await reply('return_credit_sale',{data:'synthetic-result'},1);await reply('credit_return_result',{data:{reversed:'1000',refunded:'0'}},1);
 await page.getByText('Server confirmed the return.',{exact:false}).waitFor();
});

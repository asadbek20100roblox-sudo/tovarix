import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
import test from 'node:test';

const auth='https://operations-fixture.supabase.co';
const id='00000000-0000-4000-8000-000000000001';
const other='00000000-0000-4000-8000-000000000002';
const exp=Math.floor(Date.now()/1000)+3600;
const user={id,aud:'authenticated',role:'authenticated',email:'operations@example.test',app_metadata:{},user_metadata:{},created_at:'2026-12-11T00:00:00Z',factors:[{id,status:'verified',factor_type:'totp',created_at:'2026-12-11T00:00:00Z'}]};
const b64=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
const session={access_token:b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:id,exp,aal:'aal2',amr:[{method:'totp'}]})+'.c3ludGhldGlj',refresh_token:'synthetic-operations-only',expires_at:exp,expires_in:3600,token_type:'bearer',user};
const fixtureRows=[
 {id,business_id:other,plan:'STANDARD',months:1,amount_uzs:119000,status:'PENDING'},
 {id:other,business_id:id,plan:'PRO',months:12,amount_uzs:999000,status:'ACTIVATED'},
];
const dashboard={users:15,businesses:8,signed_in_7d:7,new_7d:2,previous_new_7d:1,trial:3,paid:4,free:1,confirmed_revenue:'9007199254740993219',ai_requests:10,open_tickets:0,plan_distribution:{FREE:1,START:4,STANDARD:3}};
const server=await preview({configFile:false,build:{outDir:'dist-control'},preview:{host:'127.0.0.1',port:4387,strictPort:true}});
const url=new URL('/control.html',server.resolvedUrls.local[0]);
const serverless=process.env.TVX_SERVERLESS_CHROMIUM==='1';
const launch=()=>chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(serverless?['--no-zygote','--single-process','--disable-gpu']:[])]});
const sharedBrowser=serverless?null:await launch();
test.after(async()=>{await sharedBrowser?.close();await server.close()});
async function fixture(t,{failFirstAI=false,failFirstAudience=false,uncertainPublish=false,width=390}={}){
 const browser=sharedBrowser??await launch();
 const context=await browser.newContext({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768,serviceWorkers:'block',reducedMotion:'reduce'});
 t.after(async()=>{await context.close().catch(()=>{});if(serverless)await browser.close().catch(()=>{});});
 await context.addInitScript(()=>localStorage.setItem('control.language','en'));
 await context.addInitScript(value=>sessionStorage.setItem('tovarix-control-tab-auth',JSON.stringify(value)),session);
 const requests=[],unexpected=[],errors=[];
 let reads=0,aiReads=0,audienceFail=failFirstAudience;
 let value=dashboard.users;
 let published=false,failedList=false,heldAIRead,heldPlanSave;
 const smartPlan={plan:"STANDARD",limit:10,features:["assistant"],options:["assistant"],weekly:false};
 await context.route('**/*',async route=>{
  const req=route.request(),path=new URL(req.url());
  if(path.origin===url.origin)return path.pathname==='/tovarix-config.json'?route.fulfill({json:{url:auth,publishableKey:'sb_publishable_synthetic'}}):route.continue();
  if(path.origin!==auth){unexpected.push(path.hostname);return route.abort();}
  const headers={'access-control-allow-origin':url.origin,'access-control-allow-headers':'apikey, authorization, content-type, x-client-info, x-supabase-api-version','access-control-allow-methods':'GET, POST, OPTIONS'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(path.pathname==='/auth/v1/user')return route.fulfill({headers,json:user});
  const rpc=path.pathname.split('/').at(-1),payload=req.postDataJSON()||{};
  requests.push({rpc,payload});
  const reply=json=>route.fulfill({headers,json});
  const fail=()=>route.fulfill({headers,status:400,json:{message:'Fixture service unavailable'}});
  if(rpc==='control_eligible')return reply(true);
  if(rpc==='control_integration_health')return reply({observed_at:value!==dashboard.users?'invalid':'2026-12-11T00:00:00Z',sales_from:value!==dashboard.users?'invalid':'2026-12-05T00:00:00Z',sales_count:24,gross_sales_uzs:value!==dashboard.users?'unavailable':'1700',telegram_pending:0,telegram_uncertain:0});
  if(rpc==='control_summary')return reply({stores:'4',pending:'2',ending:'1',cash:'0',bonus:'0'});
  if(rpc==='control_platform'&&payload.p_area==='dashboard'){
   if(++reads>1&&audienceFail){audienceFail=false;return fail();}
   return reply({...dashboard,users:value});
  }
  if(rpc==='control_platform'&&payload.p_area==='notifications'){
   if(!uncertainPublish)return reply([]);
   if(payload.p_command==='publish'){published=true;return fail();}
   if(published&&!failedList){failedList=true;return fail();}
   return reply(Array.from({length:payload.p_offset===0?26:1},(_,i)=>({
     id:'notice-'+payload.p_offset+'-'+i,title:'Synthetic notice '+(payload.p_offset+i),
     message:'Fixture notice',kind:'update',archived_at:null,
   })));
  }
  if(rpc==='control_ai'){
   if(++aiReads===1&&failFirstAI)return fail();
   if(heldAIRead){await heldAIRead;heldAIRead=undefined;}
   return reply({enabled:true,requests:7,request_cap:10,budget:1000000,reserved:150000,estimated:200000,input_tokens:100,output_tokens:20});
  }
  if(rpc==='control_smart_ai'){
   if(payload.p_change&&heldPlanSave){await heldPlanSave;heldPlanSave=undefined;}
   return reply({plans:[{...smartPlan,limit:payload.p_change?.limit??smartPlan.limit}],stats:[]});
  }
  if(rpc==='manage_manual_subscription')return reply({handle:'synthetic',rows:fixtureRows});
  unexpected.push(req.method()+' '+path.pathname);return route.abort();
 });
 const page=await context.newPage();page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
 await page.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
 await page.locator('.control-metrics article').first().waitFor();
 if(process.env.TVX_OPS_BEFORE)await page.screenshot({path:process.env.TVX_OPS_BEFORE});
 async function go(group,name){
   const mobile=width<768;
   if(mobile)await page.getByRole('button',{name:'Sections menu',exact:true}).click();
   const nav=mobile?page.locator('.control-drawer'):page.locator('.control-sections-desktop');
   await nav.locator('button[aria-expanded]').filter({hasText:group}).first().click();
   await nav.getByRole('button',{name,exact:true}).click();
   await page.getByRole('heading',{name,exact:true}).waitFor();
 }
 return {page,go,requests,unexpected,errors,updateUsers:n=>{value=n},holdAIRead:()=>{let resolve;heldAIRead=new Promise(r=>{resolve=r});return resolve},holdPlanSave:()=>{let resolve;heldPlanSave=new Promise(r=>{resolve=r});return resolve}};
}
test('dashboard refresh re-reads actual metrics; malformed health values do not crash',async t=>{
 const {page,requests,errors,unexpected,updateUsers}=await fixture(t);
 updateUsers(17);
 await page.getByRole('button',{name:'Refresh dashboard',exact:true}).click();
 await page.locator('.control-metrics article').first().getByText('17',{exact:true}).waitFor();
 assert.equal(requests.filter(r=>r.rpc==='control_platform'&&r.payload.p_area==='dashboard').length,2);
 await page.locator('.control-content>details summary').first().click();
 await page.getByText('Supabase RPC · —',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);
 assert.deepEqual(unexpected,[]);
});
test('announcement templates are editable and preview retry preserves the draft without publishing',async t=>{
 const {page,go,requests,errors}=await fixture(t,{failFirstAudience:true});
 await go('Communication','Notifications');
 await page.getByRole('textbox',{name:'Title',exact:true}).fill('   ');
 await page.getByRole('textbox',{name:'Message',exact:true}).fill('   ');
 assert.equal(await page.getByRole('button',{name:'Preview',exact:true}).isDisabled(),true);
 await page.getByRole('combobox',{name:'Announcement template',exact:true}).selectOption('maintenance');
 assert.match(await page.getByRole('textbox',{name:'Title',exact:true}).inputValue(),/Maintenance/i);
 await page.getByRole('textbox',{name:'Title',exact:true}).fill('Synthetic read-only test');
 await page.getByRole('textbox',{name:'Message',exact:true}).fill('This is a synthetic draft.');
 await page.getByRole('button',{name:'Preview',exact:true}).click();
 await page.getByText('Audience unavailable',{exact:false}).first().waitFor();
 await page.getByRole('button',{name:'Retry audience check',exact:true}).click();
 await page.getByText('All accounts · 15',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Edit',exact:true}).click();
 assert.equal(await page.getByRole('textbox',{name:'Title',exact:true}).inputValue(),'Synthetic read-only test');
 assert.equal(requests.some(r=>r.payload.p_command==='publish'),false);
 assert.deepEqual(errors,[]);
});
test('AI read errors offer safe retry, quota remaining and bounded usage',async t=>{
 const {page,go,requests,errors}=await fixture(t,{failFirstAI:true});
 await go('AI and features','AI Control');
 await page.getByRole('button',{name:'Refresh AI usage',exact:true}).click();
 await page.getByText('Remaining requests',{exact:true}).waitFor();
 await page.locator('.cp-ops-ai-usage').getByText('3',{exact:true}).waitFor();
 assert.equal(requests.filter(r=>r.rpc==='control_ai').length,2);
 assert.ok(requests.filter(r=>r.rpc==='control_ai').every(r=>!r.payload.p_action||r.payload.p_action==='get'));
 assert.deepEqual(errors,[]);
});
test('admin subscription queue filters recent requests without sending an operation',async t=>{
 const {page,go,requests,errors}=await fixture(t);
 await go('Finance','Payment Requests');
 await page.getByText('STANDARD · Month',{exact:true}).waitFor();
 await page.getByRole('combobox',{name:'Request status',exact:true}).selectOption('ACTIVATED');
 assert.equal(await page.getByText('STANDARD · Month',{exact:true}).count(),0);
 await page.getByText('PRO · Year',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Refresh requests',exact:true}).click();
 await page.getByText('PRO · Year',{exact:true}).waitFor();
 assert.equal(requests.filter(r=>r.rpc==='manage_manual_subscription').length,2);
 assert.ok(requests.filter(r=>r.rpc==='manage_manual_subscription').every(r=>!r.payload.p_action||r.payload.p_action==='list'));
 assert.deepEqual(errors,[]);
});

test('uncertain announcement blocks another preview until newest-page list is actually reloaded',async t=>{
 const {page,go,requests}=await fixture(t,{uncertainPublish:true});
 await go('Communication','Notifications');
 await page.getByText('Synthetic notice 0',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByText('Synthetic notice 25',{exact:true}).waitFor();
 await page.getByRole('textbox',{name:'Title',exact:true}).fill('Synthetic uncertain notice');
 await page.getByRole('textbox',{name:'Message',exact:true}).fill('Synthetic only; no send');
 await page.getByRole('button',{name:'Preview',exact:true}).click();
 await page.getByRole('button',{name:'Publish',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Confirm',exact:true}).click();
 const retry=page.getByRole('button',{name:'Retry announcements refresh',exact:true});
 await retry.waitFor();
 assert.equal(await page.getByRole('button',{name:'Preview',exact:true}).isDisabled(),true);
 assert.equal(requests.filter(r=>r.payload.p_command==='publish').length,1);
 const reread=()=>requests.filter(r=>r.payload.p_area==='notifications'&&!r.payload.p_command).at(-1);
 assert.equal(reread().payload.p_offset,0);
 await retry.click();
 await page.getByText('Synthetic notice 0',{exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Preview',exact:true}).isDisabled(),false);
 assert.equal(await page.getByRole('textbox',{name:'Title',exact:true}).inputValue(),'Synthetic uncertain notice');
 assert.equal(requests.filter(r=>r.payload.p_command==='publish').length,1);
});
test('global AI refresh leaves independent plan save mounted; global controls wait for fresh quota',async t=>{
 const {page,go,requests,holdAIRead,holdPlanSave}=await fixture(t);
 await go('AI and features','AI Control');
 await page.getByText('Remaining requests',{exact:true}).waitFor();
 const plans=page.locator('.ai-plan-control');
 if(!await plans.count()){t.skip('Build with VITE_SMART_AI_104=1 to exercise plan panel');return;}
 await plans.locator('summary').first().click();
 await plans.locator('input[name="limit"]').fill('12');
 const finishSave=holdPlanSave();
 await plans.getByRole('button',{name:'Save',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Confirm',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.ai-plan-control button')?.disabled===true);
 const finishRead=holdAIRead();
 try{
  await page.getByRole('button',{name:'Refresh AI usage',exact:true}).click();
  await page.getByText('Quota data is stale',{exact:true}).waitFor();
  assert.equal(await plans.count(),1);
  assert.equal(await page.getByRole('button',{name:'Disable',exact:true}).isDisabled(),true);
  finishSave();
  await plans.getByText('STANDARD · 12 / day',{exact:true}).waitFor();
  assert.equal(await plans.count(),1);
 }finally{finishSave();finishRead();}
 await page.getByText('Quota data is stale',{exact:true}).waitFor({state:'hidden'});
 assert.equal(await page.getByRole('button',{name:'Disable',exact:true}).isDisabled(),false);
 assert.equal(requests.filter(r=>r.rpc==='control_smart_ai'&&r.payload.p_change).length,1);
});

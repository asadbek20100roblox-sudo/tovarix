// Regression audit for public CONTROL UI, exclusively synthetic auth and read-only fixtures.
import assert from 'node:assert/strict';
import {chromium,devices} from 'playwright';
import fs from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const url=new URL(process.env.TOVARIX_CONTROL_LAYOUT_URL??'http://127.0.0.1:4198/control.html');
assert.equal(url.hostname,'127.0.0.1');
const auth='https://control-revision.example.test';
const id='00000000-0000-4000-8000-000000000004';
const user={id,aud:'authenticated',role:'authenticated',email:'fixture@example.test',app_metadata:{},user_metadata:{},created_at:'2026-12-11T00:00:00Z',factors:[{id,status:'verified',factor_type:'totp',friendly_name:'Synthetic fixture',created_at:'2026-12-11T00:00:00Z'}]};
const exp=Math.floor(Date.now()/1000)+3600,b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const session={access_token:b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:id,exp,aal:'aal2',amr:[{method:'totp'}]})+'.c3ludGhldGlj',refresh_token:'synthetic-control-only',expires_at:exp,expires_in:3600,token_type:'bearer',user};
const dashboard={users:12,businesses:18,signed_in_7d:8,new_7d:6,previous_new_7d:2,trial:4,paid:9,free:5,confirmed_revenue:'8656700',ai_requests:181,open_tickets:0,plan_distribution:{FREE:5,START:4,STANDARD:5,PREMIUM:4}};
const sections=['Dashboard','Users','Businesses','Shops','Subscriptions','Payment Requests','Finance','Promo Codes','AI Control','Support','Notifications','Feature Flags','Activity log','Privacy','Settings'];
const groups=[0,1,1,1,2,2,2,2,3,4,4,3,5,5,5];
const widths=(process.env.TVX_REVISION_WIDTHS??'390,1440').split(',').map(Number);
const launch=()=>chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.TVX_SERVERLESS_CHROMIUM==='1'?['--no-zygote','--single-process','--disable-gpu']:[])]});
for(const width of widths){
  const browser=await launch();
  try{
    const mobile=width<768,context=await browser.newContext({...(mobile?devices['Pixel 7']:{}),viewport:{width,height:820},deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
    const unexpected=[],errors=[],reads=[];
    let businessError=false,businessShapeError=false,smartError=false,privacyShapeError=false,searchGate;
    await context.addInitScript(()=>localStorage.setItem('control.language','en'));
    await context.addInitScript(value=>sessionStorage.setItem('tovarix-control-tab-auth',JSON.stringify(value)),session);
    await context.route('**/*',async route=>{
      const req=route.request(),path=new URL(req.url());
      if(path.origin===url.origin){
        if(path.pathname==='/tovarix-config.json')return route.fulfill({json:{url:auth,publishableKey:'sb_publishable_synthetic'}});
        const root=resolve(process.env.TVX_REVISION_DIST??'dist-control'),asset=resolve(root,'.'+path.pathname);
        if(!asset.startsWith(root+'/'))return route.abort();
        const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
        try{return route.fulfill({body:await fs.readFile(asset),contentType:types[extname(asset)]??'application/octet-stream'})}catch{return route.fulfill({status:404,body:''})}
      }
      if(path.origin!==auth){unexpected.push(path.host);return route.abort()}
      const headers={'access-control-allow-origin':url.origin,'access-control-allow-headers':'apikey, authorization, content-type, x-client-info, x-supabase-api-version','access-control-allow-methods':'GET, POST, OPTIONS'};
      if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
      if(path.pathname==='/auth/v1/user')return route.fulfill({headers,json:user});
      const name=path.pathname.split('/').at(-1),p=req.postDataJSON()??{};
      if(p.p_command||p.p_action||p.p_review||p.p_feature||p.p_change){unexpected.push('mutation '+name);return route.abort()}
      let data;
      switch(name){
        case 'control_eligible':data=true;break;
        case 'control_summary':data={};break;
        case 'control_integration_health':data={observed_at:'2026-12-11T00:00:00Z',telegram_pending:0,telegram_uncertain:0};break;
        case 'control_shop_list':data=[];break;
        case 'control_promos':data=[];break;
        case 'control_ai':data={enabled:false,requests:3,request_cap:10,budget:0,reserved:0,estimated:0,input_tokens:100,output_tokens:30};break;
        case 'manage_manual_subscription':data={handle:'synthetic',rows:[]};break;
        case 'platform_overview':data={businesses:1,subscriptions:1,payments:0,ai_requests:1,tickets:[],audit:[]};break;
        case 'control_privacy_requests':data=privacyShapeError?{unexpected:'synthetic'}:[];break;
        case 'control_legal_drafts':data=[];break;
        case 'smart_control':if(smartError)return route.fulfill({status:503,headers,json:{message:'Synthetic unavailable'}});data={expiry:false,reports:false,linked:0,sent:0};break;
        case 'control_platform':{
          reads.push(p);
          if(p.p_area==='businesses'&&businessError)return route.fulfill({status:503,headers,json:{message:'Synthetic unavailable'}});
          if(p.p_area==='businesses'&&businessShapeError)return route.fulfill({headers,json:{unexpected:'synthetic'}});
          if(p.p_area==='businesses'&&p.p_search==='new search'&&searchGate)await searchGate;
          const shop={id,name:'Synthetic business',effective_plan:'FREE',plan:'FREE',business_type:'Retail',branches:1,employees:0,products:2};
          data=p.p_area==='dashboard'?dashboard:p.p_area==='flags'?{registration_open:true,ai:false}:p.p_area==='businesses'?p.p_search?[]:[shop]:p.p_area==='security'?Array.from({length:25},(_,i)=>({id:i,actor:id,action:'Synthetic event '+i,detail:{description:'Fixture details '.repeat(25)},created_at:'2026-12-11T00:00:00Z'})):p.p_area==='finance'?Array.from({length:25},(_,i)=>({id:i,business_id:id,plan:'FREE',amount_uzs:0,created_at:'2026-12-11T00:00:00Z'})):[];
        }break;
        default:unexpected.push(name);return route.abort();
      }
      return route.fulfill({headers,json:data});
    });
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
    assert.equal((await page.goto(url.href)).status(),200);
    await page.locator('.control-metrics article').first().waitFor();
    const nav=mobile?page.locator('.control-drawer'):page.locator('.control-sections-desktop');
    const toggle=page.getByRole('button',{name:'Sections menu',exact:true});
    const shot=async name=>{if(process.env.TVX_REVISION_SHOTS){await fs.mkdir(process.env.TVX_REVISION_SHOTS,{recursive:true});await page.screenshot({path:process.env.TVX_REVISION_SHOTS+'/'+width+'-'+name+'.png',animations:'disabled'})}};
    async function go(i){
      if(mobile&&!await nav.isVisible())await toggle.click();
      const group=nav.locator('.cp-group').nth(groups[i]).locator(':scope>button');
      if(groups[i]&&await group.getAttribute('aria-expanded')!=='true')await group.click();
      await nav.locator(`[data-index="${i}"]`).click();
      try{await page.locator('.cp-bar h2').getByText(sections[i],{exact:true}).waitFor()}catch(error){console.error('Route failure',width,i,await page.locator('.cp-bar h2').allTextContents(),await nav.isVisible(),await page.locator('body').innerText().catch(()=>''));await shot('route-failure-'+i);throw error}
      if(mobile)await nav.waitFor({state:'hidden'});
      assert.equal(await nav.locator('[aria-current=page]').getAttribute('data-index'),String(i));
    }
    if(process.env.TVX_REVISION_LOG_ONLY){
      await go(12);const first=page.locator('.control-record').first();await first.waitFor();
      const disclosure=first.locator('details'),summary=disclosure.getByText('Event details',{exact:true});
      await summary.waitFor();assert.equal(await disclosure.getAttribute('open'),null);assert.equal(await disclosure.locator('code').isVisible(),false);
      await summary.click();await disclosure.locator('code').waitFor();assert.match(await disclosure.locator('code').innerText(),/Fixture details/);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('event-details');await summary.click();assert.equal(await disclosure.locator('code').isVisible(),false);
      assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);console.log('PASS',width,'audit disclosure and full payload; no writes');continue;
    }
    if(!process.env.TVX_REVISION_SMART_ONLY&&!process.env.TVX_REVISION_PRIVACY_ONLY){
    if(mobile){const geometry=await page.locator('.control-menu-caption').evaluate(el=>({height:el.getBoundingClientRect().height,line:parseFloat(getComputedStyle(el).lineHeight),fit:el.getBoundingClientRect().right<=el.parentElement.getBoundingClientRect().right}));assert.ok(geometry.fit&&geometry.height<=geometry.line*1.5,'mobile menu caption must not wrap or overflow');}
    for(let i=0;i<15;i++){
      await go(i);await page.waitForTimeout(300);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${sections[i]} ${width}`);
      assert.equal(await page.locator('.control-content').getByRole('alert').count(),0,`alert in ${sections[i]} ${width}`);
      await shot(`route-${i}`);
    }
    // Browser remains scrolled deep into the prior record list after switching routes.
    await go(12);await page.locator('.control-record').last().waitFor();await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
    assert.ok(await page.evaluate(()=>window.scrollY)>1000);
    await go(6);await page.locator('.control-record').last().waitFor();
    assert.equal(await page.evaluate(()=>window.scrollY),0,'route navigation must reveal the beginning of the new section');
    await go(2);await page.getByText('Synthetic business · FREE',{exact:true}).waitFor();
    // A delayed new search must hide stale prior rows immediately.
    let release;searchGate=new Promise(r=>release=r);
    await page.locator('.control-content input[type=search]').fill('new search');
    try{assert.equal(await page.getByText('Synthetic business · FREE',{exact:true}).count(),0,'stale row remained while fetching different query');}finally{release()}
    await page.getByText('No records',{exact:true}).waitFor();
    // Read failure requires visible safe retry. A malformed success must not appear empty/successful.
    businessError=true;
    await go(1);await go(2);
    await page.getByRole('alert').waitFor();await shot('failure');
    businessError=false;
    const retry=page.getByRole('button',{name:'Retry loading',exact:true});
    await retry.click();await page.getByText('Synthetic business · FREE',{exact:true}).waitFor();
    businessShapeError=true;await go(1);await go(2);await page.getByRole('alert').waitFor();
    businessShapeError=false;await retry.click();await page.getByText('Synthetic business · FREE',{exact:true}).waitFor();
    }
    // Smart feature module must not disappear silently when the backend is unavailable.
    if(!process.env.TVX_REVISION_PRIVACY_ONLY){
    smartError=true;await go(11);
    const smart=page.locator('section').filter({has:page.getByRole('heading',{name:'Smart Business',exact:true})}).last();
    await smart.getByRole('alert').waitFor();smartError=false;
    await smart.getByRole('button',{name:'Retry loading',exact:true}).click();
    await smart.getByRole('button',{name:'Enable',exact:true}).first().waitFor();
    if(width<=390){const box=await smart.locator('article').first().boundingBox();assert.ok(box.height<180,'Smart status card must not allocate vertical blank space');}
    await shot('smart-recovery');
    }
    // A malformed list response must preserve the privacy module and offer its safe read retry.
    if(!process.env.TVX_REVISION_SMART_ONLY){
      privacyShapeError=true;await go(13);await page.getByRole('heading',{name:'Account deletion requests',exact:true}).waitFor();
      await page.getByText('Could not load or save data.',{exact:true}).waitFor();privacyShapeError=false;
      await page.getByRole('button',{name:'Retry',exact:true}).click();
      await page.getByText('No records.',{exact:true}).first().waitFor();
    }
    assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
    console.log('PASS',width,process.env.TVX_REVISION_SMART_ONLY?'Smart read recovery only; no writes':process.env.TVX_REVISION_PRIVACY_ONLY?'privacy malformed read recovery only; no writes':'15 sections, route scroll, stale search, network, malformed responses, Smart and privacy recovery; no writes');
  }finally{await browser.close()}
}

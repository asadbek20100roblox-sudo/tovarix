// Synthetic CONTROL-only search, device density, sign-in label, and responsive layout regression.
// Run against a loopback CONTROL build; deny any requests except fixture API and that origin.
import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';
import fs from 'node:fs/promises';
const url = new URL(process.env.TOVARIX_CONTROL_LAYOUT_URL ?? 'http://127.0.0.1:4199/control.html');
assert.equal(url.hostname,'127.0.0.1');
const auth = 'https://control-night.example.test';
const id = '00000000-0000-4000-8000-000000000004';
const exp = Math.floor(Date.now()/1000)+3600;
const b64 = value=>Buffer.from(JSON.stringify(value)).toString('base64url');
const user = {id,aud:'authenticated',role:'authenticated',email:'fixture@example.test',app_metadata:{},user_metadata:{},created_at:'2026-12-11T00:00:00Z',factors:[{id,status:'verified',factor_type:'totp',friendly_name:'Synthetic fixture',created_at:'2026-12-11T00:00:00Z'}]};
const session={access_token:b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:id,exp,aal:'aal2',amr:[{method:'totp'}]})+'.c3ludGhldGlj',refresh_token:'synthetic-control-only',expires_at:exp,expires_in:3600,token_type:'bearer',user};
const data={users:2345,businesses:18,signed_in_7d:201,new_7d:8,previous_new_7d:16,trial:4,paid:9,free:5,confirmed_revenue:process.env.TVX_REALISTIC_FIXTURE==='1'?'8656700':'8656700234500900',ai_requests:181,open_tickets:11,plan_distribution:{FREE:5,START:4,STANDARD:5,PREMIUM:4}};
const translations={
 uz:{search:'Bo‘limni topish',clear:'Qidiruvni tozalash',none:'Mos bo‘lim topilmadi',query:'tolov arizalari',result:'To‘lov arizalari',menu:'Bo‘limlar menyusi',settings:'Sozlamalar',density:'Ko‘rinish zichligi',dark:'Tungi mavzu',dashboard:'Bosh sahifa'},
 ru:{search:'Найти раздел',clear:'Очистить поиск разделов',none:'Нет подходящих разделов',query:'заявки оплат',result:'Заявки на оплату',menu:'Меню разделов',settings:'Настройки',density:'Плотность интерфейса',dark:'Тёмная тема',dashboard:'Обзор'},
 en:{search:'Find a section',clear:'Clear section search',none:'No matching sections',query:'PAYMENT REQUEST',result:'Payment Requests',menu:'Sections menu',settings:'Settings',density:'Display density',dark:'Dark theme',dashboard:'Dashboard'},
};
const serverless=process.env.TVX_SERVERLESS_CHROMIUM==='1';
const launch=()=>chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(serverless?['--no-zygote','--single-process','--disable-gpu']:[])]});
let browser=await launch();
try {
  for(const [width,lang] of [[320,'uz'],[390,'ru'],[768,'en'],[1440,'en']]){
    const mobile=width<768, t=translations[lang];
    const context=await browser.newContext({...(mobile?devices['Pixel 7']:{}),viewport:{width,height:820},reducedMotion:'reduce',serviceWorkers:'block',deviceScaleFactor:1});
    const unexpected=[], requests=[];
    await context.addInitScript(lang=>localStorage.setItem('control.language',lang),lang);
    await context.addInitScript(value=>sessionStorage.setItem('tovarix-control-tab-auth',JSON.stringify(value)),session);
    await context.route('**/*',async route=>{
      const request=route.request(), path=new URL(request.url());
      if(path.origin===url.origin){
        return path.pathname==='/tovarix-config.json'?route.fulfill({json:{url:auth,publishableKey:'sb_publishable_synthetic'}}):route.continue();
      }
      if(path.origin!==auth){unexpected.push(path.host);return route.abort();}
      const headers={'access-control-allow-origin':url.origin,'access-control-allow-headers':'apikey, authorization, content-type, x-client-info, x-supabase-api-version','access-control-allow-methods':'GET, POST, OPTIONS'};
      if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
      if(path.pathname==='/auth/v1/user'&&request.method()==='GET') return route.fulfill({headers,json:user});
      if(path.pathname==='/rest/v1/rpc/control_eligible')return route.fulfill({headers,json:true});
      if(path.pathname==='/rest/v1/rpc/control_integration_health')return route.fulfill({headers,json:{observed_at:'2026-12-11T00:00:00Z',telegram_pending:0,telegram_uncertain:0}});
      if(path.pathname==='/rest/v1/rpc/control_platform'){
        const payload=request.postDataJSON();
        requests.push(payload);
        if(payload.p_command){unexpected.push('unexpected write');return route.abort();}
        return route.fulfill({headers,json:payload.p_area==='dashboard'?data:[]});
      }
      if(path.pathname==='/rest/v1/rpc/control_summary')return route.fulfill({headers,json:{}});
      if(path.pathname==='/rest/v1/rpc/manage_manual_subscription')return route.fulfill({headers,json:{rows:[]}});
      unexpected.push(request.method()+' '+path.pathname);
      return route.abort();
    });
    const page=await context.newPage();
    page.on('pageerror',error=>unexpected.push(error.name));
    page.setDefaultTimeout(15000);
    assert.equal((await page.goto(url.href)).status(),200);
    await page.locator('.control-metrics article').first().waitFor();
    await page.getByRole('heading',{name:t.dashboard,exact:true}).waitFor();
    const nav=mobile?page.locator('.control-drawer'):page.locator('.control-sections-desktop');
    const openMenu=async()=>{if(mobile&&!await nav.isVisible())await page.getByRole('button',{name:t.menu,exact:true}).click();};
    const checkWidth=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' page overflow');
    const shot=async name=>{if(process.env.TVX_NIGHT_SHOTS){await fs.mkdir(process.env.TVX_NIGHT_SHOTS,{recursive:true});await page.screenshot({path:process.env.TVX_NIGHT_SHOTS+'/'+name+'-'+width+'-'+lang+'.png'});}};
    await checkWidth();await shot('dashboard');
    const originalGap=await page.locator('.control-metrics').first().evaluate(e=>parseFloat(getComputedStyle(e).gap));
    await openMenu();
    const search=nav.getByRole('searchbox',{name:t.search,exact:true});
    await search.waitFor();
    const before=requests.length;
    await search.fill(t.query);
    await nav.getByRole('button',{name:t.result,exact:true}).waitFor();
    assert.equal(await nav.locator('[data-index]').count(),1);
    await checkWidth();await shot('search');
    assert.equal(requests.length,before,'menu search did not initiate any RPC');
    await search.fill('no-such-section');
    await nav.getByText(t.none,{exact:true}).waitFor();
    assert.equal(await nav.locator('[data-index]').count(),0);
    await nav.getByRole('button',{name:t.clear,exact:true}).click();
    assert.equal(await search.inputValue(),'');
    assert.equal(await nav.locator('[data-index]').count(),15);
    // Navigate from search results using actual section button, not a duplicate.
    await search.fill(t.query);
    await nav.getByRole('button',{name:t.result,exact:true}).click();
    await page.locator('.cp-bar h2').getByText(t.result,{exact:true}).waitFor();
    if(mobile)await nav.waitFor({state:'hidden'});
    await openMenu();
    const settings=nav.locator('.cp-group').last().locator(':scope>button');
    await settings.click();
    const density=nav.getByRole('combobox',{name:t.density,exact:true});
    await density.selectOption('compact');
    assert.equal(await page.locator('main').getAttribute('data-density'),'compact');
    await nav.getByRole('button',{name:t.dark,exact:true}).click();
    assert.ok(await page.locator('main').evaluate(e=>e.classList.contains('dark')));
    await nav.locator('[data-index="0"]').click();
    await page.locator('.control-metrics article').first().waitFor();
    const compactGap=await page.locator('.control-metrics').first().evaluate(e=>parseFloat(getComputedStyle(e).gap));
    assert.ok(compactGap<originalGap,'compact density must reduce card gap');
    await checkWidth();await shot('compact-dark');
    // 200% text keeps shell and key dense dashboard within the viewport.
    await page.addStyleTag({content:'html{font-size:200%}'});
    await checkWidth();await shot('large-text');
    await page.reload();
    await page.locator('.control-metrics article').first().waitFor();
    assert.equal(await page.locator('main').getAttribute('data-density'),'compact');
    assert.ok(await page.locator('main').evaluate(e=>e.classList.contains('dark')));
    await openMenu();
    if(mobile){
      assert.ok((await page.getByRole('button',{name:t.menu,exact:true}).boundingBox()).height>=44);
      await page.keyboard.press('Escape');
      await nav.waitFor({state:'hidden'});
      await page.waitForFunction(()=>document.activeElement?.classList.contains('control-menu-toggle'));
    }
    assert.deepEqual(unexpected,[]);
    await context.close().catch(()=>{});
    if(serverless){await browser.close().catch(()=>{});browser=await launch();}
    console.log('PASS',width,lang,'search, clear, navigation, density, dark, reload, large text and no writes');
  }
} finally {await browser.close();}

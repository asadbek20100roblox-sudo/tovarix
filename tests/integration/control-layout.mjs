import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';
import fs from 'node:fs/promises';
import {resolve,extname} from 'node:path';

const url = new URL(process.env.TOVARIX_CONTROL_LAYOUT_URL ?? 'http://127.0.0.1:4198/control.html');
assert.equal(url.hostname, '127.0.0.1', 'Run the layout fixture against a loopback build');
const auth = 'https://layout.supabase.co';
const long = 'fixture0123456789'.repeat(11);
const dashboard = { users:2345, businesses:18, signed_in_7d:201, new_7d:8, previous_new_7d:16,
  trial:4, paid:9, free:5, confirmed_revenue:'8656700234500900',ai_requests:181,open_tickets:11,
  plan_distribution:{FREE:5,START:4,STANDARD:5,PREMIUM:4} };
const id = '00000000-0000-4000-8000-000000000001';
const user = { id, aud:'authenticated',role:'authenticated',email:'layout@example.test',app_metadata:{},user_metadata:{},created_at:'2026-12-11T00:00:00Z',
  factors:[{id,status:'verified',factor_type:'totp',friendly_name:'Synthetic layout factor',created_at:'2026-12-11T00:00:00Z'}] };
const exp = Math.floor(Date.now()/1000)+3600;
const b64 = value=>Buffer.from(JSON.stringify(value)).toString('base64url');
const session = { access_token:b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:id,exp,aal:'aal2',amr:[{method:'totp'}]})+'.c3ludGhldGlj',
  refresh_token:'synthetic-layout-only',expires_at:exp,expires_in:3600,token_type:'bearer',user };
const serverless=process.env.TVX_SERVERLESS_CHROMIUM==='1';
const launch=()=>chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM || undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(serverless?['--no-zygote','--single-process','--disable-gpu']:[])]});
let browser=await launch();
try {
  for (const width of (process.env.TVX_CONTROL_WIDTHS??'320,360,390,412,430,768,1440').split(',').map(Number)) {
    const mobile=width<768;
    const context=await browser.newContext({...(mobile ? devices['Pixel 7'] : {}),viewport:{width,height:820},
      reducedMotion:'reduce',serviceWorkers:'block'});
    const unexpected=[];
    const term={plan:'FREE',paid_until:null,trial_until:new Date(Date.now()+86400000).toISOString(),effective_plan:'PREMIUM'};
    let ignore=false;
    let reads=0;let banned=false,operations=0;
    await context.addInitScript(()=>localStorage.setItem('control.language','en'));
    await context.addInitScript(value=>sessionStorage.setItem('tovarix-control-tab-auth',JSON.stringify(value)),session);
    await context.route('**/*',async route=>{
      const request=route.request();
      const path=new URL(request.url());
      if(path.origin===url.origin){
        if(path.pathname==='/tovarix-config.json')return route.fulfill({json:{url:auth,publishableKey:'sb_publishable_synthetic'}});
        if(process.env.TVX_LOCAL_CONTROL_BUILD){
          const root=resolve(process.env.TVX_LOCAL_CONTROL_BUILD),asset=resolve(root,'.'+path.pathname);
          if(!asset.startsWith(root+'/'))return route.abort();
          const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
          try{return route.fulfill({body:await fs.readFile(asset),contentType:types[extname(asset)]??'application/octet-stream'})}catch{return route.fulfill({status:404,body:''})}
        }
        return route.continue();
      }
      if(path.origin!==auth){unexpected.push(path.hostname);return route.abort();}
      const headers={'access-control-allow-origin':url.origin,'access-control-allow-headers':'apikey, authorization, content-type, x-client-info, x-supabase-api-version',
        'access-control-allow-methods':'GET, POST, OPTIONS'};
      if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
      if(path.pathname==='/auth/v1/user'&&request.method()==='GET')return route.fulfill({headers,json:user});
      if(path.pathname==='/rest/v1/rpc/control_eligible')return route.fulfill({headers,json:true});
      if(path.pathname==='/rest/v1/rpc/control_integration_health')return route.fulfill({headers,json:{
        observed_at:'2026-12-11T00:00:00Z',sales_from:'2026-12-05T00:00:00Z',sales_count:24,gross_sales_uzs:'12345678901234567',
        telegram_pending:0,telegram_uncertain:0,
      }});
      if(path.pathname==='/rest/v1/rpc/control_privacy_requests')return route.fulfill({headers,json:[{
        id,account_id:id,created_at:'2026-12-11T00:00:00Z',reviewed_at:request.postDataJSON().p_review?'2026-12-12T00:00:00Z':null,
      }]});
      if(path.pathname==='/rest/v1/rpc/control_legal_drafts')return route.fulfill({headers,json:[{
        id:1,body:long,created_at:'2026-12-11T00:00:00Z',
      }]});
      const mocks={control_promos:[],control_ai:{enabled:false,requests:3,request_cap:10,budget:0,reserved:0,estimated:0,input_tokens:100,output_tokens:30},
        smart_control:{expiry:false,reports:false,linked:0,sent:0},platform_overview:{businesses:1,subscriptions:1,payments:0,ai_requests:1,tickets:[],audit:[]},
        manage_manual_subscription:{handle:'synthetic',rows:[{id,business_id:id,plan:'START',months:1,amount_uzs:39000,status:'PENDING'}]}};
      if(path.pathname.startsWith('/rest/v1/rpc/')&&mocks[path.pathname.split('/').at(-1)])return route.fulfill({headers,json:mocks[path.pathname.split('/').at(-1)]});
      if(path.pathname==='/rest/v1/rpc/control_shop_list')return route.fulfill({headers,json:[]});
      if(path.pathname==='/rest/v1/rpc/control_platform'){
        const cmd=request.postDataJSON().p_command;
        if(cmd)operations++;
        if(cmd==='restore'||cmd==='suspend')banned=cmd==='suspend';
        const area=request.postDataJSON().p_area;
        if(area==='subscriptions'&&cmd&&!ignore){
          const payload=request.postDataJSON().p_payload;
          assert.equal(payload.id,id);
          if(cmd==='end-trial')Object.assign(term,{trial_until:new Date(Date.now()-5000).toISOString(),effective_plan:'FREE'});
          else if(cmd==='cancel-plan')Object.assign(term,{plan:'FREE',effective_plan:'FREE',paid_until:null});
          else if(cmd==='grant-plan')Object.assign(term,{plan:payload.plan,effective_plan:payload.plan,paid_until:payload.until});
        }
        const data=area==='dashboard'?dashboard:area==='users'?(request.postDataJSON().p_search==='no-match'?[]:[{id,banned,email:long+'@example.test'}]):
          ['subscriptions','businesses'].includes(area)?[{id,name:'Synthetic',branches:1,employees:0,products:2,...term}]:area==='flags'?(++reads===1?{ai:true,registration_open:false}:{registration_open:true}):area==='security'?[{id,actor:id,action:long,detail:{description:long}}]:[];
        return route.fulfill({headers,json:data});
      }
      unexpected.push(request.method()+' '+path.pathname);
      return route.abort();
    });
    const page=await context.newPage();
    page.on('pageerror',error=>unexpected.push(error.name));
    assert.equal((await page.goto(url.href)).status(),200);
    page.setDefaultTimeout(6000);
    const shot=async n=>{if(process.env.TVX_SHOTS&&[390,1440].includes(width))await page.screenshot({path:process.env.TVX_SHOTS+'/'+n+'-'+width+'.png'})};
    await page.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
    const metrics=page.locator('.control-metrics').first();
    await metrics.locator('article').first().waitFor();
    assert.equal(await metrics.locator('article').count(),11);
    await shot('dashboard');await page.locator('.control-content>details summary').first().click();
    await page.getByText('Sales before returns in 7 days (UZS)',{exact:true}).waitFor();
    const noOverflow=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
    const toggle=page.getByRole('button',{name:'Sections menu',exact:true});
    const desktop=page.locator('.control-sections-desktop');
    assert.equal(await toggle.isVisible(),mobile);
    assert.equal(await desktop.isVisible(),!mobile);
    assert.ok(await noOverflow(), width+' dashboard overflow');
    if(mobile){
      const expected=width<360?1:2;
      assert.equal(await metrics.evaluate(node=>getComputedStyle(node).gridTemplateColumns.trim().split(/\s+/).length),expected);
      assert.ok((await metrics.locator('article').first().boundingBox()).height<110);
      assert.ok((await toggle.boundingBox()).height>=44);
      await toggle.tap();
      const menu=page.getByRole('dialog',{name:'Sections menu'});
      await menu.waitFor();
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      assert.equal(await menu.locator('[data-index]').count(),15);
      assert.equal(await menu.getByRole('button',{name:'Dashboard',exact:true}).getAttribute('aria-current'),'page');
      assert.equal(await menu.evaluate(node=>getComputedStyle(node).animationName),'none');
      await page.keyboard.press('Escape');
      await menu.waitFor({state:'hidden'});
      await page.waitForFunction(()=>document.activeElement?.classList.contains('control-menu-toggle'));
      await toggle.tap();
      await shot('menu');
      await menu.getByText('Customers',{exact:true}).click();
      await menu.getByRole('button',{name:'Users',exact:true}).tap();
      await menu.waitFor({state:'hidden'});
    }else{
      assert.equal(await desktop.locator('[data-index]').count(),15);
      await desktop.getByText('Customers',{exact:true}).click();
      await desktop.getByRole('button',{name:'Users',exact:true}).click();
    }
    const nav=mobile?page.locator('.control-drawer'):desktop;
    const profile=page.locator('.cp-person button').first();
    await profile.waitFor();
    assert.equal(await nav.locator('[aria-current=page]').count(),1);
    assert.ok(await noOverflow(),width+' user record overflow');
    await shot('users');
    if(width===390){
      const search=page.locator('.cp-tools input');
      await search.fill('no-match');
      await page.getByText('No records',{exact:true}).waitFor();
      await search.fill(id);
      await profile.waitFor();
      await search.fill('');
      await profile.waitFor();
      const filter=page.locator('.cp-tools select');
      await filter.selectOption('2');
      await page.getByText('No records',{exact:true}).waitFor();
      await filter.selectOption('1');
      await profile.waitFor();
      await filter.selectOption('0');
      await profile.waitFor();
      await page.locator('.cp-person input').check();
      await page.getByText('Selected · 1',{exact:true}).waitFor();
    }
    for(const action of ['Suspend','Restore','Revoke sessions']){
      await profile.click();
      await page.getByRole('button',{name:action,exact:true}).click();
      await page.getByLabel('Reason',{exact:true}).fill('Synthetic');
      const count=operations;
      await page.getByRole('button',{name:action,exact:true}).evaluate(btn=>{btn.click();btn.click()});
      await page.locator('.cp-sheet').waitFor({state:'hidden'});
      await profile.waitFor();
      assert.equal(operations,count+1);
      assert.equal(banned,action==='Suspend');
    }
    if(mobile)await toggle.click();
    await nav.getByText('Settings',{exact:true}).click();
    await nav.getByText('Activity log',{exact:true}).click();
    const auditDetails=page.locator('.control-audit-details').first();
    await auditDetails.locator('summary').click();
    await auditDetails.locator('code').waitFor();
    await auditDetails.locator('summary').click();
    assert.ok(await noOverflow(),width+' audit record overflow');
    if(mobile){
      await toggle.tap();
      await page.getByRole('dialog').getByRole('button',{name:'Privacy',exact:true}).tap();
    }else await desktop.getByRole('button',{name:'Privacy',exact:true}).click();
    await page.getByRole('button',{name:'Mark as reviewed',exact:true}).click();
    await page.getByText('Reviewed',{exact:true}).waitFor();
    await page.locator('.control-record summary').first().click();
    if(width===390){
      await page.getByRole('button',{name:'Internal release checklist'}).click();
      await page.getByRole('heading',{name:'Internal release checklist'}).waitFor();
      assert.equal(new URL(page.url()).hash,'#legal-release-checklist');
      await page.getByRole('button',{name:'Back to documents'}).click();
      await page.getByText('Drafts are visible in CONTROL.',{exact:false}).waitFor();
    }
    assert.ok(await noOverflow(),width+' privacy sections overflow');
    if(mobile)await toggle.click();
    await nav.getByRole('button',{name:'Dark theme'}).click();
    assert.equal(await page.locator('main').evaluate(node=>node.classList.contains('dark')),true);
    await nav.locator('[data-index="0"]').click();
    await metrics.locator('article').first().waitFor();await shot('dark');assert.ok(await noOverflow());
    if(process.env.TVX_ALL){
      for(const [i,g] of [[2,1],[3,1],[4,2],[5,2],[6,2],[7,2],[8,3],[11,3],[9,4],[10,4],[14,5],[0,0]]){
        if(mobile)await toggle.click();
        const group=nav.locator('.cp-group').nth(g).locator(':scope>button');
        if(g&&await group.getAttribute('aria-expanded')!=='true')await group.click();
        await nav.locator('[data-index="'+i+'"]').click();
        await page.locator('.cp-bar').waitFor();
        await page.waitForTimeout(220);
        assert.ok(await noOverflow(),width+' overflow section '+i);
        assert.equal(await nav.locator('[aria-current=page]').getAttribute('data-index'),String(i));
        if(i===4){
          const editor=page.locator('.term-editor');
          const open=async()=>{
            if(!await editor.locator('select').isVisible())await editor.locator('summary').click();
            await editor.locator('[name=reason]').fill('Fixture reason');
          };
          await open();
          await editor.locator('select').selectOption('FREE');
          assert.equal(await editor.locator('[name=until]').count(),0);
          const submit=editor.getByRole('button',{name:'Confirm FREE'});
          const confirm=page.locator('dialog.cp-sheet').getByRole('button',{name:'Confirm',exact:true});
          await shot('free');assert.ok(await noOverflow());
          const before=operations;
          await submit.click();await page.keyboard.press('Escape');
          assert.equal(operations,before);
          await submit.click();await confirm.click();
          await page.getByText('Synthetic · FREE',{exact:true}).waitFor();
          assert.equal(operations,before+1);
          if(width===390){
            await open();await editor.locator('select').selectOption('START');
            await editor.locator('[name=until]').fill(new Date(Date.now()+86400000*5).toISOString().slice(0,10));
            await editor.getByRole('button',{name:'Confirm START'}).click();await confirm.click();
            await page.getByText('Synthetic · START',{exact:true}).waitFor();
            const expires=term.paid_until;
            await open();await editor.locator('select').selectOption('PRO');
            const change=editor.getByRole('button',{name:'Confirm PRO'});
            await editor.locator('[name=until]').fill(new Date(Date.now()+86400000).toISOString().slice(0,10));
            await change.click();
            await page.locator('dialog.cp-sheet').getByRole('button',{name:'Shorten paid term'}).waitFor();
            await page.locator('dialog.cp-sheet').getByText(/START → PRO.*Unused time will not be refunded/).waitFor();
            await page.keyboard.press('Escape');
            assert.equal(term.paid_until,expires);
            assert.equal(operations,before+2);
            await editor.locator('[name=until]').fill('');
            await change.click();
            await page.locator('dialog.cp-sheet').getByText(/START → PRO.*No charge or refund/).waitFor();
            await page.keyboard.press('Escape');
            assert.equal(term.plan,'START');
            await change.click();await confirm.evaluate(b=>{b.click();b.click()});
            await page.getByText('Synthetic · PRO',{exact:true}).waitFor();
            assert.equal(term.paid_until,expires);
            assert.equal(operations,before+3);
            await open();await editor.locator('select').selectOption('FREE');
            await submit.click();term.paid_until=new Date(Date.now()+86400000*9).toISOString();await confirm.click();
            await page.getByText('Terms changed. Review the plan again.').waitFor();
            assert.equal(operations,before+3);
            await open();await editor.locator('select').selectOption('FREE');
            ignore=true;await submit.click();await confirm.click();
            await page.getByText('Unconfirmed. Check the current status.').waitFor();
            ignore=false;await submit.click();
            await confirm.evaluate(b=>{b.click();b.click()});
            await page.getByText('Synthetic · FREE',{exact:true}).waitFor();
            assert.equal(operations,before+5);
          }
        }
        if(i===11){
          const states=page.locator('.feature-state');
          await states.first().waitFor();
          assert.deepEqual(await states.allTextContents(),['Invite only','Enabled']);
          await shot('flags');
          await page.locator('.feature-refresh').click();
          await page.getByText('Open',{exact:true}).waitFor();
          assert.deepEqual(await states.allTextContents(),['Open','Unavailable']);
          assert.ok(await noOverflow());
          await page.locator('.feature-row button').click();
          await page.locator('.cp-bar h2').getByText('AI Control').waitFor();
        }
        if(i===5){
          await page.locator('.control-content article form button').first().click();
          await page.locator('dialog.cp-sheet').waitFor();
          await shot('payment');
          await page.keyboard.press('Escape');
        }
      }
    }
    if(width===390){
      await toggle.click();
      await nav.getByText('Settings',{exact:true}).click();
      for(const [lang,label] of [['ru','Меню разделов'],['uz','Bo‘limlar menyusi']]){
        await nav.locator('select[aria-label=Language]').selectOption(lang);
        assert.ok(await noOverflow());
        await page.keyboard.press('Escape');
        await page.getByRole('button',{name:label,exact:true}).tap();
      }
      await page.setViewportSize({width:768,height:820});
      await page.locator('dialog').first().waitFor({state:'hidden'});
      assert.equal(await desktop.isVisible(),true);
    }
    assert.deepEqual(unexpected,[]);
    await context.close().catch(()=>{});
    if(serverless){await browser.close().catch(()=>{});browser=await launch();}
    console.log('PASS CONTROL '+width+'px navigation, dashboard, forms and audit wrapping');
  }
} finally { await browser.close(); }

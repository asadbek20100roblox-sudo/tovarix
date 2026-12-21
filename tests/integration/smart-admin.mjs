// Auth and transport are isolated fixtures. All permissions, writes and reads run the migrated SQL.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,login,user} from '../bootstrap.mjs';
import {chromium} from 'playwright';
import {createServer} from 'vite';

test('AAL2 CONTROL switches and owner Telegram settings through SQL at mobile widths', async t=>{
 const db=new PGlite();t.after(()=>db.close());
 const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0];
 await bootstrap(sql=>db.exec(sql));
 const sid=crypto.randomUUID();
 await db.exec('update auth.users set email_confirmed_at=now()');
 await query('insert into auth.sessions(id,user_id) values($1,$2)',[sid,user(2)]);
 await query("insert into commerce_private.platform_admins(user_id,role) values($1,'SUPER_ADMIN')",[user(2)]);
 await db.exec(login(1));
 const {b}=await query("select public.open_business('Fixture','Main') b");
 await db.exec(login(2)+`;set request.jwt.claims='{"aal":"aal2","session_id":"${sid}"}'`);
 const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:4361},
  plugins:[{name:'smart-fixture',resolveId(id){if(id==='/smart-test.tsx')return id},load(id){
   if(id==='/smart-test.tsx')return `
    import React from 'react';
    import {createRoot} from 'react-dom/client';
    import {AIPlans} from '/src/SmartAI.tsx';
    import {SmartControl} from '/src/SmartControl.tsx';
    import {TelegramSettings} from '/src/TelegramSettings.tsx';
    import '/src/style.css';
    import '/src/client.css';
    import '/src/retail.css';
    const client={rpc:window.rpc};
    const root=createRoot(document.querySelector('main'));
    window.owner=()=>root.render(<TelegramSettings client={client} lang="ru" smart expiry business="${b}"/>);
    window.plans=()=>root.render(<AIPlans client={client} lang="en"/>);
    root.render(<SmartControl client={client} lang="en"/>);`;
  }}],optimizeDeps:{include:['react','react-dom/client','react/jsx-runtime']}});
 await server.listen();t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:800}});
 page.setDefaultTimeout(12000);
 await page.exposeFunction('rpc',async(name,p)=>{
  if(name==='control_smart_ai')return query('select public.control_smart_ai($1) data',[p.p_change]);
  if(name==='smart_control')return query('select public.smart_control($1,$2) data',[p.p_feature,p.p_enabled]);
  assert.equal(p.p_business,b);
  if(name==='telegram_settings')return query('select public.telegram_settings($1,$2) data',[b,p.p_action]);
  assert.equal(name,'smart_telegram');
  return query('select public.smart_telegram($1,$2,$3) data',[b,p.p_action,p.p_data]);
 });
 await page.goto(server.resolvedUrls.local[0]+'src/units.ts');
 await page.evaluate(async()=>{
  document.body.innerHTML='<main class="control-workspace light"></main>';
  await import('/smart-test.tsx');
 });
 const btn=name=>page.getByRole('button',{name,exact:true});
 for(const feature of ['Expiry dates','Telegram Smart Reports']){
  const row=page.locator('article').filter({hasText:feature});
  await row.getByRole('button',{name:'Enable'}).click();
  await btn('Confirm').click();
  await row.getByRole('button',{name:'Disable'}).waitFor();
 }
 await page.evaluate(()=>window.plans());
 const free=page.locator('.ai-plan-control details').first();
 await free.locator('summary').click();
 await free.locator('input[name=limit]').fill('2');
 await free.locator('button').click();
 await btn('Confirm').click();
 await free.locator('summary').filter({hasText:'FREE · 2'}).waitFor();
 assert.equal(await free.locator('input[type=checkbox]').count(),1);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'plan layout');
 await db.exec(login(1));
 await page.evaluate(()=>{document.querySelector('main').className='workspace light';window.owner()});
 await btn('Привязать').click();
 const command=await page.locator('input[readonly]').inputValue();
 await db.exec('set role service_role');
 assert.ok((await query('select public.telegram_accept(12,123,$1) accepted',[command.split(' ')[1]])).accepted);
 await db.exec(login(1));
 await btn('Обновить').click();
 await page.getByLabel('Сводки').check();
 await page.getByLabel('Ежемесячно').check();
 await page.locator('input[type=time]').fill('14:15');
 await btn('Сохранить').click();
 await page.getByText('Сохранено',{exact:true}).waitFor();
 await btn('Обновить').click();
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:800});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout '+width);
 }
 const {data}=await query("select public.smart_telegram($1,'get','{}') data",[b]);
 assert.equal(data.time,'14:15');assert.ok(data.categories.includes('monthly'));
 await btn('Отправить тестовый отчёт').click();
 await page.getByText(/Запрос принят/).waitFor();
 await btn('Отвязать').click();await btn('Привязать').waitFor();
 await db.exec('set role service_role');
 assert.equal(await query('select * from public.telegram_dispatch()'),undefined);
});

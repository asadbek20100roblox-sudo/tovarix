// Isolated transport between the React panel and actual migrated SQL.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,login,user} from '../bootstrap.mjs';
import {chromium} from 'playwright';
import {createServer} from 'vite';

test('wallet UI reviews a top-up, buys START and changes to STANDARD',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0];
 await bootstrap(sql=>db.exec(sql));
 const sid=i=>'83000000-0000-0000-0000-00000000000'+i;
 await db.exec('update auth.users set email_confirmed_at=now()');
 for(const i of [1,2])await query('insert into auth.sessions(id,user_id) values($1,$2)',[sid(i),user(i)]);
 await query("insert into commerce_private.platform_admins(user_id,role) values($1,'SUPER_ADMIN')",[user(2)]);
 const loginAs=i=>db.exec(login(i)+`;set request.jwt.claims='{"aal":"aal2","session_id":"${sid(i)}"}'`);
 await loginAs(1);
 const {b}=await query("select public.open_business('Synthetic','Main') b");
 const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:4394},
  plugins:[{name:'balance-fixture',resolveId(id){if(id==='/balance-test.tsx')return id},load(id){
   if(id==='/balance-test.tsx')return `
    import React from 'react';
    import {createRoot} from 'react-dom/client';
    import {Balance,TopupInbox} from '/src/Balance.tsx';
    import '/src/style.css';
    import '/src/client.css';
    const client={rpc:window.rpc};
    const root=createRoot(document.querySelector('main'));
    window.switchUser=admin=>root.render(admin?<TopupInbox client={client} lang="uz"/>:<Balance client={client} lang="uz" business="${b}"/>);
    window.switchUser(false);`;
  }}], optimizeDeps:{include:['react','react-dom/client','react/jsx-runtime']}});
 await server.listen();t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM});
 t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(9000);
 p.on('pageerror',e=>console.log(e.message));
 await p.exposeFunction('rpc',async(name,params)=>{
  if(name==='balance_requests')return query('select public.balance_requests($1) data',[params.p_before]);
  assert.equal(name,'shop_balance');assert.equal(params.p_business,b);
  return query('select public.shop_balance($1,$2) data',[b,params.p_data]);
 });
 await p.goto(server.resolvedUrls.local[0]+'src/units.ts');
 await p.evaluate(async()=>{
  document.body.innerHTML='<main class="workspace light"></main>';
  await import('/balance-test.tsx');
 });
 const btn=text=>p.getByRole('button',{name:text,exact:true});
 const action=p.locator('fieldset select').first();
 async function shot(name){
  for(const width of [320,390,768,1440]){
   await p.setViewportSize({width,height:844});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await p.setViewportSize({width:390,height:844});
  if(process.env.TVX_SHOTS)await p.screenshot({path:process.env.TVX_SHOTS+'/'+name+'.png',fullPage:true});
 }
 await action.selectOption('request');await p.locator('[name=amount]').fill('500000');
 await btn('Tekshirish').click();await btn('Tasdiqlash').click();
 await p.locator('.balance-entry').waitFor();
 await loginAs(2);await p.evaluate(()=>window.switchUser(true));
 await p.getByRole('button',{name:/Synthetic/}).click();
 await p.locator('[name=reference]').fill('TEST-500');await p.locator('[name=reason]').fill('Test transfer');
 await btn('Tekshirish').click();await btn('Tasdiqlash').waitFor();await shot('credit');
 await btn('Tasdiqlash').click();await p.getByRole('button',{name:/Synthetic/}).waitFor({state:'detached'});
 await loginAs(1);await p.evaluate(()=>window.switchUser(false));
 await action.waitFor();await btn('Tekshirish').click();await btn('Tasdiqlash').click();
 await p.locator('.balance-entry').first().filter({hasText:'START'}).waitFor();
 await p.locator('[name=plan]').selectOption('STANDARD');await btn('Tekshirish').click();
 await btn('Tasdiqlash').waitFor();await shot('change');
 await btn('Tasdiqlash').click();
 await p.locator('.balance-entry').first().filter({hasText:'STANDARD'}).waitFor();
 const {state}=await query('select public.shop_balance($1) state',[b]);
 assert.equal(state.plan,'STANDARD');assert.ok(state.cash>=380998&&state.cash<=381000);
});

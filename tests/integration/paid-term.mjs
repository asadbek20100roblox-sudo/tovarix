// The transport is a loopback fixture. Subscription changes go through the Tvx baseline SQL.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,login,user} from '../bootstrap.mjs';
import {chromium} from 'playwright';
import {createServer} from 'vite';

test('CONTROL keeps expiry by default and confirms a shorter paid STANDARD to PREMIUM switch',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 const query=async(sql,params=[])=>(await db.query(sql,params)).rows[0];
 await bootstrap(sql=>db.exec(sql),'20261208010000');
 await db.exec(login(1));
 const {id}=await query("select public.open_business('Synthetic shop','Main') id");
 const {data}=await query("select public.manage_manual_subscription($1,'create',$2,'PLUS',1) data",[id,crypto.randomUUID()]);
 const session=crypto.randomUUID();
 await db.exec(`reset role;update auth.users set email_confirmed_at=now();
 insert into commerce_private.platform_admins(user_id,role) values('${user(2)}','SUPER_ADMIN');
 insert into auth.sessions(id,user_id) values('${session}','${user(2)}');
 ${login(2)};set request.jwt.claims='{"aal":"aal2","session_id":"${session}"}'`);
 for(const action of ['CONTACTED','AWAITING_PAYMENT','PAYMENT_VERIFIED','ACTIVATED']){
  await query('select public.manage_manual_subscription(null,$1,$2,null,null,$3)',[action,data.created,action==='PAYMENT_VERIFIED'?'Synthetic proof':null]);
 }
 const read=async()=> (await query("select public.control_platform('subscriptions') data")).data[0];
 const original=await read();
 assert.equal(original.plan,'PLUS');
 const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:4364},
  plugins:[{name:'paid-term-test',resolveId(id){if(id==='/term-test.tsx')return id},load(id){
   if(id==='/term-test.tsx')return `
    import React,{useState} from 'react';
    import {createRoot} from 'react-dom/client';
    import {ControlTerm} from '/src/ControlTerm.tsx';
    import {ManualSubscriptions} from '/src/ManualSubscriptions.tsx';
    import '/src/style.css';
    const client={rpc:window.rpc};
    function Fixture(){
      const [row,set]=useState(),[busy,setBusy]=useState(false),[result,notify]=useState('');
      async function edit(id){
       const {data}=await client.rpc('control_platform',{p_area:'subscriptions'});
       set(data.find(r=>r.id===id));
      }
      return row?<><ControlTerm key={row.plan} client={client} lang="ru" row={row} busy={busy} setBusy={setBusy}
        update={rows=>set(rows[0])} notify={notify} search={row.id} offset={0}/><output>{result}</output></>
        :<ManualSubscriptions client={client} lang="ru" editTerm={edit}/>;
    }
    createRoot(document.querySelector('main')).render(<Fixture/>);`;
  }}],optimizeDeps:{include:['react','react-dom/client','react/jsx-runtime']}});
 await server.listen();t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:360,height:800}});
 page.setDefaultTimeout(10000);
 await page.exposeFunction('rpc',async(name,p)=>{
  if(name==='manage_manual_subscription'){
   assert.ok(!p.p_action);
   return query('select public.manage_manual_subscription(null) data');
  }
  assert.equal(name,'control_platform');
  return query("select public.control_platform('subscriptions','',0,$1,$2) data",[p.p_command??null,p.p_payload??{}]);
 });
 await page.goto(server.resolvedUrls.local[0]+'src/units.ts');
 async function open(){
  await page.evaluate(async()=>{
   document.body.innerHTML='<main class="control-workspace light"></main>';
   await import('/term-test.tsx');
  });
  await page.getByText('Изменить подписку').click();
  await page.locator('.term-editor summary').click();
 }
 await open();
 await page.locator('[name=plan]').selectOption('STANDARD');
 await page.locator('[name=reason]').fill('Тест смены тарифа');
 await page.getByText('Подтвердить STANDARD').click();
 await page.locator('dialog').getByRole('button',{name:'Подтвердить'}).click();
 await page.getByText('Выполнено · STANDARD').waitFor();
 await page.reload();
 await open();
 await page.getByText('Текущий тариф · STANDARD').waitFor();
 assert.equal((await read()).paid_until,original.paid_until);
 const earlier=new Date(Date.now()+4*86400000).toISOString().slice(0,10);
 await page.locator('[name=plan]').selectOption('PREMIUM');
 await page.locator('[name=until]').fill(earlier);
 await page.locator('[name=reason]').fill('Demo');
 await page.getByText('Подтвердить PREMIUM').click();
 const dialog=page.locator('dialog');
 await dialog.getByText(/STANDARD → PREMIUM.*Возврата/).waitFor();
 await dialog.getByRole('button',{name:'Сократить срок'}).click();
 await page.getByText('Выполнено · PREMIUM').waitFor();
 await page.reload();
 await open();
 await page.getByText('Текущий тариф · PREMIUM').waitFor();
 assert.equal(Date.parse((await read()).paid_until),Date.parse(earlier+'T23:59:59+05:00'));
 await db.exec('reset role');
 assert.equal((await query("select count(*)::int n from commerce_private.platform_audit where action='control.grant-plan'")).n,2);
});

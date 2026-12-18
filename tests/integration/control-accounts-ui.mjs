import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,user,login,migrate} from '../bootstrap.mjs';
import {chromium} from 'playwright';
import {createServer} from 'vite';

test('mobile CONTROL persists archive, restore and atomic fixture deletion across reloads',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await bootstrap(sql=>db.exec(sql),'20261208010000');
 await migrate(sql=>db.exec(sql),{after:'20261217182959',until:'20261217183000'});
 const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0];
 const sid='83000000-0000-0000-0000-000000000001';
 await query("insert into commerce_private.platform_admins(user_id,role) values($1,'SUPER_ADMIN')",[user(1)]);
 await query('insert into auth.sessions(id,user_id) values($1,$2)',[sid,user(1)]);
 for(const i of [3,4]){
  await query("update auth.users set email=$1 where id=$2",['fixture'+i+'@example.invalid',user(i)]);
  await query('insert into commerce_private.directory_state(account,test_fixture) values($1,true)',[user(i)]);
 }
 await db.exec(login(1)+`;set request.jwt.claims='{"aal":"aal2","session_id":"${sid}"}'`);
 const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:4381},
 define:{'import.meta.env.VITE_CONTROL_DIRECTORY_76':'"1"'},
 plugins:[{name:'account-test',resolveId(id){if(id==='/test-accounts.tsx')return id},load(id){
 if(id==='/test-accounts.tsx')return `
 import React from 'react';
 import {createRoot} from 'react-dom/client';
 import {ControlPeople} from '/src/ControlPeople.tsx';
 import '/src/style.css';
 import '/src/premium.css';
 createRoot(document.querySelector('main')).render(<ControlPeople client={{rpc:window.rpc}} t={['Search','Back','Next','Empty','Loading','Failed','Reason','Suspend','Restore','Revoke','','','','','','','Archive']} lang="en"/>);`;
 }}],optimizeDeps:{include:['react','react-dom/client','react/jsx-runtime']}});
 await server.listen();t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});page.setDefaultTimeout(7000);
 await page.exposeFunction('rpc',async(name,a)=>{
  if(name==='control_directory')return query('select public.control_directory($1,$2,$3,$4) data',[a.p_query,a.p_offset,a.p_filter,a.p_sort]);
  assert.equal(name,'control_accounts');
  return query('select public.control_accounts($1,$2,$3,$4) data',[a.p_ids,a.p_action,a.p_reason,a.p_confirm]);
 });
 await page.goto(server.resolvedUrls.local[0]+'src/units.ts');
 const fixtures=page.locator('.cp-person').filter({hasText:'@example.invalid'});
 async function reload(n,archive=false){
  await page.reload();
  await page.evaluate(async()=>{
   document.body.innerHTML='<main class="control-workspace control-content"></main>';
   await import('/test-accounts.tsx');
  });
  if(archive)await page.locator('select').selectOption('16');
  await page.locator('.cp-person,main>p').first().waitFor();
  assert.equal(await fixtures.count(),n);
 }
 async function apply(label){
  for(const input of await fixtures.locator('input').all())await input.check();
  await page.getByRole('button',{name:label,exact:true}).tap();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Reason').fill('Synthetic verification');
  if(label.startsWith('Delete'))await dialog.getByLabel('DELETE').fill('DELETE');
  await dialog.getByRole('button',{name:label,exact:true}).tap();
  await dialog.waitFor({state:'hidden'});
  await page.locator('.cp-toast').waitFor();
 }
 await reload(2);await apply('Archive');await reload(0);
 await reload(2,true);await apply('Unarchive');await reload(2);
 await apply('Archive');await reload(2,true);await apply('Delete test account');
 await reload(0);await reload(0,true);
});

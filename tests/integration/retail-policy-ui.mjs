import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {bootstrap,login} from '../bootstrap.mjs';
import {chromium} from 'playwright';
import {createServer} from 'vite';
test('policy editor and checkout use live SQL offers for eight units including a pack',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await bootstrap(sql=>db.exec(sql));await db.exec(login(1));
 const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0];
 const {b}=await query("select public.open_business('Policy','Main') b");
 const {id:s}=await query('select id from public.stores');
 const {id:p}=await query("insert into public.products(business_id,name,barcode,price,cost) values($1,'Tea','TVXTEST',10000,4000) returning id",[b]);
 await query("select public.adjust_stock($1,$2,$3,120,'Initial')",[b,s,p]);
 await query("select public.change_shift($1,$2,0,false)",[b,s]);
 const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:4377},
 define:{'import.meta.env.VITE_RETAIL_POLICY_75':'"1"'},
 plugins:[{name:'policy-test',resolveId(id){if(id==='/test-policy.tsx')return id},load(id){
 if(id==='/test-policy.tsx')return `
 import React from 'react';
 import {createRoot} from 'react-dom/client';
 import {PolicyEditor,usePolicy} from '/src/RetailPolicy.tsx';
 import '/src/client.css';
 const scope={client:{rpc:window.rpc},business:"${b}",store:"${s}",lang:'uz'};
 function App(){
 const policy=usePolicy(scope,[{product_id:"${p}",quantity:8,expected_price:10000}],0,false);
 return <><PolicyEditor {...scope} product={{id:"${p}",name:"Tea"}}/>{policy.view}<output>{policy.ready?policy.saving:'...'}</output></>
 }
 createRoot(document.querySelector('main')).render(<App/>);`;
 }}],optimizeDeps:{include:['react','react-dom/client','react/jsx-runtime']}});
 await server.listen();t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM,args:process.env.TVX_SERVERLESS_CHROMIUM?['--no-sandbox','--single-process','--no-zygote','--disable-gpu']:[]});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(8000);
 page.on('pageerror',e=>console.log(e.message));
 page.on('dialog',d=>d.accept());
 await page.exposeFunction('rpc',async(name,args)=>{
  assert.equal(name,'retail_policy');
  return query('select public.retail_policy($1,$2,$3,$4) data',[args.p_business,args.p_store,args.p_product,args.p_data]);
 });
 const open=async()=>{
 await page.goto(server.resolvedUrls.local[0]+'src/units.ts');
 await page.evaluate(async()=>{
  document.body.innerHTML='<main class="workspace light"></main>';
  await import('/test-policy.tsx');
 });
 };
 await open();
 await page.locator('summary').click();
 for(const [k,v] of Object.entries({label:'Six',size:'6',packPrice:'57000',reason:'Launch'}))await page.locator('input[name='+k+']').fill(v);
 await page.getByText('Saqlash',{exact:true}).click();
 await page.getByText(/Launch/).waitFor();
 await open();
 await page.getByLabel(/Jami miqdor/).fill('1');
 await page.locator('output').filter({hasText:'3000'}).waitFor();
 const packInput=page.getByLabel(/Jami miqdor/);
 assert.equal(await packInput.evaluate(el=>document.activeElement===el),true,'requesting a new quote must not replace the focused pack input');
 await packInput.clear();
 assert.equal(await packInput.inputValue(),'','clearing a package count must leave the input blank, not auto-reinsert zero');
 await page.locator('output').filter({hasText:/^0$/}).waitFor();
 await packInput.fill('1');
 await page.locator('output').filter({hasText:'3000'}).waitFor();
});

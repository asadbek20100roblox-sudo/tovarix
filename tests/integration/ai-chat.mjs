import {chromium} from 'playwright';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import test from 'node:test';

test('AI chat preview, interrupted delivery, retry and scoped reload',async t=>{
 const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client';
 import {AIChat} from './src/AIChat';
 const turns=JSON.parse(localStorage.getItem('fixture')??'[]');
 const chat={id:'chat',title:'Synthetic'};
 window.calls=[];window.writes=[];
 const client={
  auth:{getSession:async()=>({data:{session:{user:{id:'owner'},access_token:'fixture'}}})},
  rpc:async(name,args)=>{
    if(name==='demo_catalog'&&args.p_action==='create')window.writes.push(args.p_rows);
    return {data:name==='ai_remaining'?{enabled:true,remaining:5}:name==='ai_conversations'?(args.p_action==='list'?[chat]:chat):null};
  },
  from:()=>({select(){return this},eq(){return this},order(){return this},limit:async()=>({data:[...turns].reverse()})}),
  functions:{invoke:async(_,opts)=>{
    const {question,requestId}=opts.body;
    window.calls.push(requestId);
    const event=window.calls.length===1?{error:'timeout'}:{done:{id:'result',answer:'Tayyor',chart:[]}};
    if(event.done)localStorage.setItem('fixture',JSON.stringify([{question,...event.done}]));
    return {data:new Response('data: '+JSON.stringify(event))};
  }}
 };
 createRoot(document.body).render(<AIChat client={client} business="shop" user="owner" lang="ru" shop="Test" canEdit updated={()=>{}} notify={()=>{}}/>);
 `},define:{'import.meta.env':'{ "VITE_AI_COMPLETION":"1","VITE_RETAIL_SCHEMA_67":"1" }','process.env.NODE_ENV':'"production"'},jsx:'automatic',bundle:true,write:false});
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(15000);
 page.on('pageerror',e=>console.error(e.message));
 await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));
 async function mount(){
   await page.goto('http://127.0.0.1/');
   await page.addScriptTag({content:bundle.outputFiles[0].text});
 }
 await mount();
 const input=page.locator('textarea');
 await input.fill('Bro men razrabotchikman, menga 50 ta demo mahsulotlar kerak!');
 await input.press('Enter');
 await page.locator('.demo-set li').last().waitFor();
 assert.equal(await page.locator('.demo-set li').count(),50);
 assert.deepEqual(await page.evaluate(()=>[window.calls.length,window.writes.length]),[0,0]);
 await page.getByText('Закрыть',{exact:true}).click();
 const prompt='Как увеличить продажи? '.repeat(300).trim();
 await input.fill(prompt);
 await input.press('Enter');
 await page.getByText(/Gemini не успел/).waitFor();
 await page.getByRole('button',{name:'Отправить повторно'}).click();
 await page.getByText('Tayyor').waitFor();
 const ids=await page.evaluate(()=>window.calls);
 assert.ok(ids[0]&&ids.length===2&&ids[0]===ids[1]);
 await mount();
 await page.getByText('Tayyor').waitFor();
 assert.equal(await page.locator('.ai-user-message').textContent(),prompt);
});

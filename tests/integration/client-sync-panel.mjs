import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
test('Synced status UI uses only loaded local queue and safely guards retry', {timeout:90000}, async t=>{
 const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client';import {ClientSyncPanel} from './src/ClientSyncPanel';import {useState} from 'react';
 window.calls={retry:0,history:0};const queue=[{status:'pending'},{status:'pending'},{status:'confirmed'},{status:'confirmed'},{status:'conflict'}];
 function Fixture(){const [lang,setLang]=useState('ru'),[ready,setReady]=useState(false),[online,setOnline]=useState(false),[sending,send]=useState(false);
 return <main className="workspace" data-palette="green"><div className="controls" data-fixture><button onClick={()=>setReady(true)}>Load</button><button onClick={()=>setOnline(v=>!v)}>Network</button><button onClick={()=>send(v=>!v)}>Sending</button><select aria-label="Fixture language" value={lang} onChange={e=>setLang(e.target.value)}>{['uz','ru','en'].map(l=><option key={l}>{l}</option>)}</select></div><ClientSyncPanel lang={lang} queue={queue} queueReady={ready} online={online} syncState={sending?'syncing':'idle'} busy={false} retry={()=>window.calls.retry++} showHistory={()=>window.calls.history++}/></main>}
 createRoot(document.body).render(<Fixture/>);
 `},jsx:'automatic',bundle:true,write:false,loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.TVX_SERVERLESS_CHROMIUM==='1'?['--no-zygote','--single-process','--disable-gpu']:[])]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html data-tvx-palette="green" data-tvx-mode="dark"><meta name="viewport" content="width=device-width,initial-scale=1"><body></body></html>'}));
 await page.goto('http://127.0.0.1/');for(const path of ['src/style.css','src/client.css','src/client-theme.css','src/client-night.css','src/workspace-disclosure.css','src/client-sync-panel.css'])await page.addStyleTag({path});await page.addScriptTag({content:bundle.outputFiles[0].text});
 const panel=page.locator('.tvx-sync-panel');await panel.waitFor();
 const retry=panel.locator('.tvx-sync-actions button').first();const state=panel.locator('.tvx-sync-state');assert.equal(await state.getAttribute('data-state'),'loading');assert.deepEqual(await panel.locator('.tvx-sync-metric>strong').allTextContents(),['—','—','—']);assert.ok(await retry.isDisabled());
 await page.getByRole('button',{name:'Load',exact:true}).click();assert.equal(await state.getAttribute('data-state'),'offline');assert.deepEqual(await panel.locator('.tvx-sync-metric>strong').allTextContents(),['2','1','2']);assert.ok(await retry.isDisabled());
 await page.getByRole('button',{name:'Network',exact:true}).click();assert.equal(await state.getAttribute('data-state'),'waiting');assert.equal(await retry.isDisabled(),false);await retry.click();assert.equal(await page.evaluate(()=>window.calls.retry),1);
 await page.getByRole('button',{name:'Sending',exact:true}).click();assert.ok(await retry.isDisabled());await page.getByRole('button',{name:'Sending',exact:true}).click();
 await panel.locator('.tvx-sync-actions button').nth(1).click();assert.equal(await page.evaluate(()=>window.calls.history),1);
 const out=process.env.TVX_SYNC_SHOTS;if(out){await mkdir(out,{recursive:true});await page.screenshot({path:out+'/sync-390-ru.png',fullPage:true});}
 await panel.locator('details summary').click();assert.ok(await panel.locator('details').evaluate(e=>e.open));
 for(const lang of ['uz','ru','en']){await page.getByRole('combobox',{name:'Fixture language'}).selectOption(lang);for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),lang+' '+width)}}
 assert.deepEqual(errors,[]);
});

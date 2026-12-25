// A real component in a synthetic form: count apply only populates the field.
import test from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import { build } from 'esbuild';import {mkdir,readFile} from 'node:fs/promises';
test('cash denominations calculate exactly, apply without submitting, and clear intentionally',{timeout:80000},async t=>{
 const bundle=await build({stdin:{loader:'tsx',resolveDir:process.cwd(),contents:`
 import{createRoot}from'react-dom/client';import{useRef,useState}from'react';import{ShiftCashCount}from'./src/ShiftCashCount';window.calls=[];
 function Fixture(){const ref=useRef(null),[lang,setLang]=useState('ru');return <main className="workspace" data-palette="green"><form onSubmit={e=>{e.preventDefault();window.calls.push(new FormData(e.currentTarget).get('cash'))}}><input ref={ref} name="cash" type="number" aria-label="Cash" required/><button>Confirm fixture</button><ShiftCashCount lang={lang} onApply={sum=>ref.current.value=String(sum)}/></form><select aria-label="Language fixture" value={lang} onChange={e=>setLang(e.target.value)}>{['ru','en','uz'].map(l=><option key={l}>{l}</option>)}</select></main>}
 createRoot(document.body).render(<Fixture/>);
 `},jsx:'automatic',bundle:true,write:false,define:{'process.env.NODE_ENV':'"production"'}});
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.TVX_SERVERLESS_CHROMIUM==='1'?['--no-zygote','--single-process','--disable-gpu']:[])]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html data-tvx-palette="green" data-tvx-mode="light"><meta name="viewport" content="width=device-width,initial-scale=1"><body></body></html>'}));await page.goto('http://127.0.0.1/');
 for(const path of ['src/style.css','src/client.css','src/client-theme.css','src/client-night.css','src/workspace-disclosure.css','src/shift-cash-count.css'])await page.addStyleTag({content:await readFile(path,'utf8')});await page.addScriptTag({content:bundle.outputFiles[0].text});
 const panel=page.locator('.shift-cash-count');await panel.locator('summary').click();const apply=panel.getByRole('button',{name:'Подставить сумму'});assert.ok(await apply.isDisabled());
 const inputs=panel.locator('input');await inputs.first().fill('2');await inputs.nth(2).fill('3');await inputs.last().fill('2');
 await inputs.first().press('Enter');assert.deepEqual(await page.evaluate(()=>window.calls),[]);await apply.click();assert.equal(await page.getByRole('spinbutton',{name:'Cash'}).inputValue(),'550100');assert.deepEqual(await page.evaluate(()=>window.calls),[]);
 await inputs.first().fill('1.2');assert.ok(await apply.isDisabled());await panel.getByRole('alert').waitFor();await inputs.first().fill('2');
 if(process.env.CASH_SHOTS){await mkdir(process.env.CASH_SHOTS,{recursive:true});await page.screenshot({path:process.env.CASH_SHOTS+'/cash-count-390.png',fullPage:true})}
 await page.getByRole('button',{name:'Confirm fixture'}).click();assert.deepEqual(await page.evaluate(()=>window.calls),['550100']);await panel.getByRole('button',{name:'Очистить'}).click();assert.ok(await apply.isDisabled());assert.equal(await page.getByRole('spinbutton',{name:'Cash'}).inputValue(),'550100');await inputs.first().fill('0');await apply.click();assert.equal(await page.getByRole('spinbutton',{name:'Cash'}).inputValue(),'0');assert.equal((await page.evaluate(()=>window.calls)).length,1);
 for(const lang of ['uz','ru','en']){await page.getByRole('combobox',{name:'Language fixture'}).selectOption(lang);for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,lang+width)}}
 assert.deepEqual(errors,[]);
});

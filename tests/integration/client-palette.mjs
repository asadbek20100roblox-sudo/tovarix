import test from 'node:test';
import assert from 'node:assert/strict';
import {preview} from 'vite';
import {chromium} from 'playwright';
test('Retail Organic: persisted five-color selection, responsive dashboard and synthetic sale', {timeout:90000},async t=>{
 const server=await preview({configFile:false,preview:{host:'127.0.0.1',port:4381,strictPort:true}});t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox']});t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const page=await context.newPage();page.setDefaultTimeout(8000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/supabase\.co|generativelanguage\.googleapis/.test(r.url()))errors.push('unexpected live request');});
 await page.goto(server.resolvedUrls.local[0]+'?mode=demo&test=1');
 await page.getByRole('heading',{name:'Savdo ko‘rsatkichlari'}).waitFor();

 async function openAppearance(){
   assert.equal(await page.locator('.dashboard .client-palette-picker').count(),0);
   await page.locator('.menu-button').click();
   await page.locator('.menu-drawer .navigation-settings').click();
   await page.locator('[data-setting="2"]').click();
   await page.locator('.client-palette-picker').waitFor();
 }
 async function choosePalette(name){
   await openAppearance();
   await page.locator('.client-palette-picker').getByRole('button',{name,exact:true}).click();
   await page.locator('.bottom-navigation button').first().click();
   await page.getByRole('heading',{name:'Savdo ko‘rsatkichlari'}).waitFor();
 }
 for(const [name,id] of [['Yashil','green'],['Ko‘k','blue'],['Qizil','red'],['Kulrang','gray'],['Qora','black']]){
  await choosePalette(name);
  await page.locator('main[data-palette="'+id+'"]').waitFor();
  await page.reload(); await page.locator('main[data-palette="'+id+'"]').waitFor();
  assert.equal(await page.locator('main').evaluate(el=>el.classList.contains('dark')),id==='black');
  for(const width of [320,360,390,430,768,1440]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' '+width);}
  await page.setViewportSize({width:390,height:844});
  if(process.env.TVX_THEME_SHOTS) await page.screenshot({path:process.env.TVX_THEME_SHOTS+'-'+id+'.png',animations:'disabled',fullPage:true});
 }
 // The setting is usable at narrow widths and labels remain readable in every language.
 for(const [lang,themeLabel,expected] of [
  ['uz','Rang mavzusi',['Yashil','Ko‘k','Qizil','Kulrang','Qora']],
  ['ru','Цветовая тема',['Зелёный','Синий','Красный','Серый','Чёрный']],
  ['en','Color theme',['Green','Blue','Red','Gray','Black']]
 ]){
   await page.locator('.menu-button').click();
   await page.locator('.menu-drawer .navigation-settings').click();
   await page.locator('[data-setting="3"]').click();
   await page.locator('.retail-page select').selectOption(lang);
   await page.locator('.bottom-navigation button').first().click();
   await openAppearance();
   const picker=page.getByRole('group',{name:themeLabel,exact:true});
   assert.deepEqual(await picker.getByRole('button').allTextContents(),expected);
   for(const width of [320,360,390,430]){
    await page.setViewportSize({width,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),lang+' settings '+width);
    assert.ok(await picker.getByRole('button').evaluateAll(els=>els.every(e=>e.getBoundingClientRect().height>=48)));
   }
   await page.keyboard.press('Tab');
   await picker.getByRole('button',{name:expected[2],exact:true}).focus();
   assert.equal(await picker.getByRole('button',{name:expected[2],exact:true}).evaluate(e=>getComputedStyle(e).outlineWidth),'3px');
   await page.locator('.bottom-navigation button').first().click();
 }
 // Restore Uzbek before the unchanged synthetic sale.
 await page.locator('.menu-button').click();
 await page.locator('.menu-drawer .navigation-settings').click();
 await page.locator('[data-setting="3"]').click();
 await page.locator('.retail-page select').selectOption('uz');
 await page.locator('.bottom-navigation button').first().click();
 await page.setViewportSize({width:390,height:844});
 await choosePalette('Yashil');
 await page.getByRole('button',{name:'Yangi savdo',exact:true}).click();
 await page.locator('.cart-panel').waitFor();
 await page.getByRole('button',{name:'+Sut, 1 l',exact:true}).click();
 await page.getByRole('button',{name:'Mahalliy demo savdosini saqlash'}).click();
 await page.getByText('Demo savdosi saqlandi').waitFor();
 await page.locator('.bottom-navigation button').last().click();
 await page.getByRole('dialog',{name:'Barcha funksiyalar'}).getByRole('button',{name:'Ombor',exact:true}).click();
 await page.getByText('Qoldiq · 41 dona').filter({visible:true}).waitFor();
 assert.deepEqual(errors,[]);
});

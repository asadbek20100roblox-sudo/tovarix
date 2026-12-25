import test from 'node:test';
import assert from 'node:assert/strict';
import {preview} from 'vite';
import {chromium} from 'playwright';

test('Retail skin reaches real dashboard, drawer, notifications, settings and browser chrome', {timeout:120000}, async t=>{
 const server=await preview({configFile:false,preview:{host:'127.0.0.1',port:4395,strictPort:true}});t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:360,height:800},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 const origin=new URL(server.resolvedUrls.local[0]).origin;
 // This test uses synthetic demo fixtures. Live data is explicitly unreachable.
 await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const page=await context.newPage();page.setDefaultTimeout(10000);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const url=origin+'/?mode=demo&test=1';
 const shots=process.env.TVX_THEME_SHOTS;
 // Prime the synthetic theme before React mounts; an eager post-navigation storage write
 // races the initial appearance effect on a slower browser and can reset dark to light.
 await page.addInitScript(()=>{const q=new URLSearchParams(location.search);if(!q.has('fixturePalette'))return;
  localStorage.setItem('tovarix.palette',q.get('fixturePalette'));localStorage.setItem('tovarix.theme',q.get('fixtureMode'));localStorage.setItem('tovarix.system','0');
 });
 for(const [palette,mode] of [['black','dark'],['green','light'],['red','dark'],['gray','light'],['blue','dark']]){
  await page.goto(url+'&fixturePalette='+palette+'&fixtureMode='+mode);await page.locator('html[data-tvx-palette="'+palette+'"][data-tvx-mode="'+mode+'"] .retail-organic-sale').waitFor();
  const check=async(selector,property,token)=>{
   const result=await page.locator(selector).first().evaluate((el,{property,token})=>{
    const root=document.documentElement;
    const raw=getComputedStyle(root).getPropertyValue('--tx-'+token).trim();
    const rgb=raw.match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
    return {actual:getComputedStyle(el).getPropertyValue(property),expected:rgb?'rgb('+rgb.slice(1).map(h=>parseInt(h,16)).join(', ')+')':raw};
   },{property,token});
   assert.equal(result.actual,result.expected,palette+'/'+mode+': '+selector+' '+property+' vs '+token);
  };
  const productShortcut=page.locator('.bottom-navigation').getByRole('button',{name:'Tovarlar (Mahsulotlar)',exact:true}).locator('span');
  for(const width of [320,390]){
   await page.setViewportSize({width,height:800});await productShortcut.waitFor();
   assert.equal(await productShortcut.innerText(),'Tovarlar');
   assert.ok(await productShortcut.evaluate(el=>el.getBoundingClientRect().height<=parseFloat(getComputedStyle(el).lineHeight)+1),'product label must fit one line at '+width);
  }
  await page.setViewportSize({width:360,height:800});
  await check('html','background-color','canvas');await check('.menu-button','background-color','drawer');
  await check('.retail-organic-sale','background-color','action');
  await check('.retail-organic-shortcuts button','background-color','card');
  await check('.retail-organic-shortcuts button>span','color','accent-ink');
  assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'),await page.locator('html').evaluate(el=>getComputedStyle(el).getPropertyValue('--tx-canvas').trim()));
  if(shots&&['black','green'].includes(palette))await page.screenshot({path:shots+'-'+palette+'-home.png',animations:'disabled'});
  await page.locator('.bell-button').click();
  await check('.smart-panel button[aria-pressed=true]','background-color','tint');
  await check('.smart-panel button[aria-pressed=true]','color','accent-ink');
  if(shots&&palette==='black')await page.screenshot({path:shots+'-black-notifications.png',animations:'disabled'});
  await page.keyboard.press('Escape');await page.locator('.smart-sheet[open]').waitFor({state:'hidden'});
  await page.locator('.menu-button').click();await check('.menu-drawer','background-color','drawer');
  await check('.menu-drawer .drawer-profile small','color','drawer-muted');
  if(shots&&palette==='black')await page.screenshot({path:shots+'-black-menu.png',animations:'disabled'});
  await page.locator('.menu-drawer .navigation-settings').click();await check('.retail-profile>span','background-color','action');
  if(shots&&palette==='black')await page.screenshot({path:shots+'-black-settings.png',animations:'disabled'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'settings overflowing');
 }
 assert.deepEqual(errors,[]);
});

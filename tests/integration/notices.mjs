import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import test from 'node:test';
test('scoped notifications, undo, keyboard and responsive layout', async t=>{
 const server=await preview({configFile:false,preview:{host:'127.0.0.1',port:4398}});
 t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM});
 t.after(()=>browser.close());
 const page=await browser.newPage();
 page.setDefaultTimeout(7000);
 await page.goto(server.resolvedUrls.local[0]+'?mode=demo');
 const bell=page.locator('.bell-button');
 await bell.click();
 const sheet=page.locator('.smart-sheet');
 await sheet.locator('.smart-event').first().waitFor();
 for(const theme of ['light','dark']){
  await page.evaluate(value=>{document.querySelector('.workspace').className='workspace demo-workspace '+value},theme);
  for(const [width,height] of [[320,390],[360,800],[384,832],[390,844],[412,915],[430,932],[768,1024],[1024,768],[1440,900],[1920,1080]]){
   await page.setViewportSize({width,height});
   assert.ok(await sheet.evaluate(d=>d.scrollWidth<=d.clientWidth&&d.querySelector('.smart-list').scrollWidth<=d.querySelector('.smart-list').clientWidth&&document.documentElement.scrollWidth<=innerWidth),theme+' '+width);
   if(process.env.TVX_SHOTS&&[390,1440].includes(width))await page.screenshot({path:process.env.TVX_SHOTS+'/'+theme+width+'.png'});
  }
 }
 const count=await sheet.locator('.smart-event').count();
 await sheet.locator('.smart-event > button').first().click();
 assert.equal(await sheet.locator('.smart-event').count(),count-1);
 await sheet.locator('.smart-undo').click();
 assert.equal(await sheet.locator('.smart-event').count(),count);
 await sheet.locator('.smart-tools button').first().click();
 await page.keyboard.press('Escape');
 assert.equal(await sheet.isVisible(),false);
 await sheet.locator(".smart-event").first().waitFor({state:"detached"});
 await page.reload();await bell.click();
 await sheet.locator('.smart-event').first().waitFor();
 assert.equal(await bell.locator('b').count(),0);
});

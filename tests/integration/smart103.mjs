import {chromium} from 'playwright';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import test from 'node:test';

test('Smart actions, mobile shelves, Telegram preview and demo isolation',async t=>{
 const server=await preview({configFile:false,preview:{host:'127.0.0.1',port:4351,strictPort:true}});
 t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/supabase\.co|api\.telegram\.org/.test(r.url()))errors.push('external API')});
 await page.goto(server.resolvedUrls.local[0]+'?mode=demo&test=1');
 const plus=page.locator('.quick-add'),sheet=page.locator('.shortcuts');
 await plus.click();
 for(const theme of ['light','dark']){
  await page.evaluate(v=>document.querySelector('.workspace').className='workspace demo-workspace '+v,theme);
  for(const width of [320,360,390,412,430,768,1440]){
   await page.setViewportSize({width,height:width===320?390:844});
   assert.ok(await sheet.evaluate(d=>d.scrollWidth<=d.clientWidth&&document.documentElement.scrollWidth<=innerWidth),theme+width);
   if(width===390&&process.env.TVX_SHOTS)await page.screenshot({path:process.env.TVX_SHOTS+'/actions-'+theme+'.png'});
  }
 }
 await page.setViewportSize({width:390,height:844});
 await sheet.locator('header button').first().click();
 const row=sheet.locator('.editing>div').nth(1);
 const name=await row.locator('span').innerText();
 await row.locator('button').first().click();
 await row.locator('button').nth(2).click();
 await page.keyboard.press('Escape');
 await page.reload();await plus.click();
 assert.equal(await sheet.locator('.quick-grid button').first().innerText(),name);
 await sheet.locator('.quick-grid button').first().click();
 await page.locator('.demo-add[open]').waitFor();
 async function visit(name){
  await page.locator('.bottom-navigation button').last().click();
  await page.locator('.feature-launch').filter({hasText:name}).first().click();
 }
 await visit('Ombor');
 const section=page.locator('.expiry-panel:visible');
 await section.locator('.expiry-rows>div').first().waitFor();
 if(process.env.TVX_SHOTS)await page.screenshot({path:process.env.TVX_SHOTS+'/lots.png'});
 await section.locator('button').nth(2).click();
 assert.equal(await section.locator('.expiry-rows>div').count(),1);
 await visit('Hisobotlar');
 await section.locator('.primary-button').click();
 await section.getByText(/O‘rtacha chek/).waitFor();
 assert.deepEqual(errors,[]);
});

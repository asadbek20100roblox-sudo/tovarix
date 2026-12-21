import {chromium} from 'playwright';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import test from 'node:test';

test('Smart demo drafts, discounts and network isolation',async t=>{
 const server=await preview({configFile:false,preview:{host:'127.0.0.1',port:4352,strictPort:true}});
 t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/supabase\.co|generativelanguage\.googleapis/.test(r.url()))errors.push('external API')});
 await page.goto(server.resolvedUrls.local[0]+'?mode=demo&test=1');
 await page.locator('.bottom-navigation button').last().click();
 await page.locator('.feature-launch').filter({hasText:/AI/}).first().click();
 const demo=page.locator('.demo-commerce');
 await demo.waitFor();
 assert.equal(await demo.locator(".scan-review").count(),2);
 for(const scan of await demo.locator('.scan-review').all()){
  await scan.locator('summary').click();
  await scan.locator('button').first().click();
  await scan.locator('input').first().fill(await scan.locator('fieldset').count()?'7':'Olma Test');
  await scan.locator('.primary-button').click();
  assert.match(await demo.locator(':scope > output').innerText(),/Olma Test|35000/);
 }
 const offer=demo.locator('details').last();
 await offer.locator('summary').click();
 assert.match(await offer.locator('output').innerText(),/30000/);
 await offer.locator('select').selectOption('10%');
 assert.match(await offer.locator('output').innerText(),/40500/);
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:844});
  assert.ok(await demo.evaluate(d=>d.scrollWidth<=d.clientWidth&&document.documentElement.scrollWidth<=innerWidth));
  if(width===390&&process.env.TVX_SHOTS)await page.screenshot({path:process.env.TVX_SHOTS+'/smart104.png'});
 }
 assert.deepEqual(errors,[]);
});

import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:'/usr/bin/chromium'});
try{
const p=await b.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(7000);
await p.route('**/tovarix-config.json',r=>r.fulfill({json:{url:'https://layout.supabase.co',publishableKey:'sb_publishable_synthetic'}}));
await p.route('https://layout.supabase.co/**',r=>r.fulfill({json:true,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}}));
await p.goto('http://127.0.0.1:4312/');
await p.locator('.auth-card .controls button').nth(1).click();
await p.locator('[name=given_name]').waitFor();
if(await p.locator('.browser-consent').count())await p.locator('.browser-consent button').nth(1).click();
await p.waitForTimeout(450);
for(const theme of ['light','dark']){
 if(theme==='dark')await p.locator('.brand-strip button').first().click();
 await p.locator('main.'+theme).waitFor();
 for(const lang of ['uz','ru','en']){
  await p.locator('select[aria-label=Language]').selectOption(lang);
  for(const width of [320,360,390,412,430,768,1440]){
   await p.setViewportSize({width,height:844});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(width===390&&process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+lang+'-'+theme+'.png',fullPage:true});
  }
 }
}
await p.fill('[name=given_name]','Synthetic');
await p.locator('select[aria-label=Language]').selectOption('ru');
assert.equal(await p.inputValue('[name=given_name]'),'Synthetic');
await p.locator('div.signup-input button').first().click();
assert.equal(await p.getAttribute('[name=password]','type'),'text');
assert.equal(await p.getAttribute('[name=confirmation]','type'),'password');
assert.equal(await p.locator('.signup form').evaluate(f=>f.checkValidity()),false);
console.log('PASS registration 42 layouts, input persistence, password visibility and required fields');
}finally{await b.close()}

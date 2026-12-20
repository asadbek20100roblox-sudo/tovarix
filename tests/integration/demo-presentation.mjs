import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM??'/usr/bin/chromium'});
const base=process.env.TOVARIX_DEMO_URL??'http://127.0.0.1:4312/?mode=demo';
try {
  const page=await browser.newPage({viewport:{width:360,height:800},reducedMotion:'reduce'});
  const network=[];
  page.on('request',request=>network.push(request.url()));
  await page.clock.install();
  await page.goto(base);
  const presentation=page.locator('.presentation');
  await presentation.waitFor();
  await presentation.getByRole('button',{name:'O‘tkazib yuborish'}).click();
  await page.reload();
  await page.locator('.presentation-replay').click();
  for(let index=0;index<5;index++){
    await page.clock.runFor(5000);
    assert.ok(Number(await presentation.locator('progress').getAttribute('value'))>=index*5);
  }
  await page.clock.runFor(5100);
  await presentation.getByRole('link',{name:'Bepul ro‘yxatdan o‘tish'}).waitFor();
  await presentation.getByRole('button',{name:'Demo sinab ko‘rish'}).click();
  await page.getByRole('button',{name:'+Samarqand olmasi',exact:true}).click();
  await page.locator('.cart-panel input').fill('0.8');
  assert.match(await page.locator('.cart-total').innerText(),/10[,\s\u00a0]000/);
  await page.getByRole('button',{name:'Nasiya',exact:true}).click();
  await page.getByRole('button',{name:'Mahalliy demo savdosini saqlash'}).click();
  await page.getByText('Demo savdosi saqlandi').waitFor();
  await page.getByText('Qoldiq · 23.95 kg',{exact:true}).waitFor();
  await page.reload();
  await page.locator('.demo-actions button').click();
  await page.getByText('Qoldiq · 23.95 kg',{exact:true}).waitFor();
  assert.ok(network.every(url=>new URL(url).origin===new URL(base).origin));
  for(const width of [320,360,390,412,430,768,1440]){
    await page.setViewportSize({width,height:800});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width));
  }
  const pwa=await browser.newPage();
  await pwa.emulateMedia({media:'screen'});
  await pwa.addInitScript(()=>{
    const match=window.matchMedia;
    window.matchMedia=query=>query==='(display-mode: standalone)'?{matches:true}:match.call(window,query);
  });
  await pwa.goto(base);
  await pwa.locator('.presentation-replay').waitFor();
  assert.equal(await pwa.locator('.presentation').count(),0);
  if(!process.env.TOVARIX_DEMO_URL){
    const client=await browser.newPage({viewport:{width:360,height:800}});
    await client.route('**/tovarix-config.json',r=>r.fulfill({json:{url:'https://presentation.supabase.co',publishableKey:'sb_publishable_synthetic'}}));
    await client.route('https://presentation.supabase.co/**',r=>r.fulfill({json:true,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}}));
    await client.goto(new URL('/',base).href);
    await client.locator('.presentation').waitFor();
    await client.locator('.auth-card [name=email]').fill('fixture@example.test');
    assert.equal(await client.locator('.presentation').count(),0);
    assert.equal(await client.locator('.auth-card [name=email]').inputValue(),'fixture@example.test');
    await client.evaluate(()=>localStorage.removeItem('tovarix.presentation.2026-12'));
    await client.reload();
    await client.locator('.presentation').waitFor();
    await client.locator('.signup-entry').click();
    await client.locator('[name=given_name]').waitFor();
    await client.goto(new URL('/?signup=1',base).href);
    await client.locator('[name=given_name]').waitFor();
    assert.equal(await client.locator('.presentation').count(),0);
  }
  console.log('PASS presentation, replay, checkout, local persistence, PWA and isolation');
}finally{
  await browser.close();
}

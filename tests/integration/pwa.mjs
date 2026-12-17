import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { preview } from 'vite';

for (const control of [false,true]) {
  const name = control ? 'TOVARIX CONTROL' : 'TOVARIX';
  test(name+' standalone installability and offline behavior', async t => {
    const server = await preview({
      configFile:false, build:{outDir:control?'dist-control':'dist'},
      preview:{host:'127.0.0.1',port:control?4282:4281,strictPort:true},
      plugins:[{name:'control-root',configurePreviewServer(s){
        s.middlewares.use((req,_res,next)=>{
          if(control && req.url==='/') req.url='/control.html';
          next();
        });
      }}],
    });
    t.after(()=>server.close());
    const browser = await chromium.launchPersistentContext('',{isMobile:true,hasTouch:true,executablePath:process.env.TOVARIX_CHROMIUM});
    t.after(()=>browser.close());
    const page = await browser.newPage();
    const cdp = await page.context().newCDPSession(page);
    await page.goto(server.resolvedUrls.local[0]);
    const response = await page.request.get(new URL('/manifest.webmanifest',page.url()).href);
    assert.match(response.headers()['content-type'],/application\/(manifest\+)?json/);
    const m = await response.json();
    assert.deepEqual([m.name,m.short_name,m.display,m.scope,m.start_url],
      [name,control?'TVX Control':'TOVARIX','standalone','/','/']);
    assert.deepEqual(m.icons.map(i=>[i.purpose,i.sizes]),[
      ['any','192x192'],['any','512x512'],['maskable','192x192'],['maskable','512x512']]);
    const icons = [...m.icons];
    for(const [rel,size] of [['icon',32],['apple-touch-icon',180]]) {
      icons.push({src:await page.locator('link[rel="'+rel+'"]').getAttribute('href'),sizes:size+'x'+size});
    }
    for(const {src,sizes} of icons) {
      assert.match(src,/\?v=[a-f0-9]{12}$/);
      const r = await page.request.get(new URL(src,page.url()).href);
      assert.equal(r.status(),200);
      assert.match(r.headers()['content-type'],/^image\/png/);
      const data = await r.body();
      assert.equal(data.readUInt32BE(16)+'x'+data.readUInt32BE(20),sizes);
    }
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:12000});
    assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors,[]);
    if(control) assert.deepEqual(await page.evaluate(()=>caches.keys()),[]);
    await page.context().setOffline(true);
    assert.equal((await page.reload()).status(),control?503:200);
  });
}

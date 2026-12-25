import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { chromium } from 'playwright';

test('Tahlil: actual report component, accessible numeric shares, scoped data, no overflow', {timeout:100000}, async t=>{
  const server=await createServer({configFile:false,optimizeDeps:{noDiscovery:true,include:[],entries:[]},server:{middlewareMode:true,hmr:false}});
  t.after(()=>server.close());
  const { AnalyticsReport }=await server.ssrLoadModule('/src/AnalyticsReport.tsx');
  const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const css=(await Promise.all(['style','client','retail','client-theme','analytics-report'].map(file=>readFile('src/'+file+'.css','utf8')))).join('\n');
  const report={totals:{sales:37,revenue:14500000,profit:2800000,cash:8700000,card:4350000},popular:[{id:'1',name:'Qahva',units:15}],slow:[{id:'1',name:'Qahva',units:15}],branches:[{id:'1',name:'Savdo filiali',sales:37,revenue:14500000}],operators:[{operator_id:'00000000-0000-0000-0000-000000000001',sales:37,revenue:14500000}]};
  async function draw(palette,lang,row=report) {
    const body=renderToStaticMarkup(createElement(AnalyticsReport,{lang,report:row,previous:{...report,totals:{...report.totals,revenue:10000000}},period:{from:'2026-12-19',until:'2026-12-26'},showCost:false,operatorNames:{'00000000-0000-0000-0000-000000000001':'Aziza'}}));
    await page.setContent('<html data-tvx-palette="'+palette+'" data-tvx-mode="'+(palette==='black'?'dark':'light')+'"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><main class="workspace '+(palette==='black'?'dark':'light')+'" data-palette="'+palette+'"><div class="page-enter">'+body+'</div></main>');
  }
  for(const lang of ['uz','ru','en']) for(const palette of ['green','blue','red','gray','black']){
    await draw(palette,lang);
    assert.equal(await page.locator('.ta-legend dt').count(),3);
    for(const width of [320,360,390,412,768,1440]){
      await page.setViewportSize({width,height:844});
      await page.locator('html').evaluate((el,w)=>el.style.fontSize=w===320?'20px':'16px',width);
      const overflow=await page.locator('.ta-report *').evaluateAll(els=>els.filter(e=>e.getBoundingClientRect().width>0&&(e.getBoundingClientRect().right>innerWidth+1||e.getBoundingClientRect().left< -1)).map(e=>e.className));
      assert.deepEqual(overflow,[],lang+' '+palette+' '+width);
    }
    assert.deepEqual(await page.locator('.ta-sector').evaluateAll(els=>els.map(s=>getComputedStyle(s).stroke==='none')),[false,false,false]);
  }
  await draw('green','uz');
  await page.setViewportSize({width:390,height:844});
  assert.deepEqual(await page.locator('.ta-legend dd strong').allTextContents(),['60%','30%','10%']);
  if(process.env.TVX_ANALYTICS_SCREENSHOT)await page.screenshot({path:process.env.TVX_ANALYTICS_SCREENSHOT,fullPage:true});
  await page.getByText('Xodimlar',{exact:true}).click();
  assert.equal(await page.locator('.ta-list[open] b').textContent(),'Aziza');
  assert.ok(!((await page.locator('.ta-report').innerText()).includes('00000000-0000-0000-0000-000000000001')));
  await page.getByText('Xodimlar',{exact:true}).click();
  await page.getByText('Ommabop mahsulotlar',{exact:true}).click();
  assert.equal(await page.locator('.ta-list[open] b').textContent(),'Qahva');
  assert.equal(await page.getByText('Tannarx',{exact:true}).count(),0);
  await draw('black','en',{...report,totals:{sales:0,revenue:0,profit:null,cash:0,card:0},popular:[],slow:[],branches:[],operators:[]});
  assert.equal(await page.locator('.ta-donut').count(),0);
  assert.equal(await page.getByRole('status').textContent(),'No sales in this period.');
});

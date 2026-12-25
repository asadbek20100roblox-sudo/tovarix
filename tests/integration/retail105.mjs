import {chromium} from 'playwright';
import ExcelJS from 'exceljs';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import test from 'node:test';

test('Retail demo import, pricing and printing',async t=>{
 const server=await preview({configFile:false,preview:{host:'127.0.0.1',port:4353,strictPort:true}});
 t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/supabase\.co|generativelanguage\.googleapis/.test(r.url()))errors.push('external API')});
 await page.goto(server.resolvedUrls.local[0]+'?mode=demo&test=1');
 const nav=page.locator('.bottom-navigation button');
 await page.locator('.menu-button').click();
 await page.locator('.menu-drawer .navigation-settings').click();
 await page.locator('[data-setting="10"]').click();
 const setup=page.locator('.print-setup');
 await setup.locator(':scope > select').selectOption('58');
 await setup.locator('.primary-button').click();
 await setup.locator('output').waitFor();
 await setup.locator('summary').click();
 assert.equal(await setup.getByRole('combobox',{name:'mm',exact:true}).count(),1);
 if(process.env.TVX_SHOTS)await page.screenshot({path:process.env.TVX_SHOTS+'/printer.png'});
 await nav.nth(2).click();
 const tools=page.locator('.retail-tools');
 const form=tools.locator('details').first();
 await form.locator('summary').click();
 const download=page.waitForEvent('download');
 await form.locator('button').first().click();
 const book=new ExcelJS.Workbook();
 await book.xlsx.readFile(await (await download).path());
 const sheet=book.worksheets[0];
 assert.deepEqual(sheet.getRow(1).values.slice(1),['name','barcode','price','cost','category','unit','stock']);
 sheet.addRow(['Tea','000033',2000,1000,'Food','kg',1.225]);
 await form.locator('input[type=file]').setInputFiles({name:'test.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:await book.xlsx.writeBuffer()});
 await form.locator('button').nth(1).click();
 await form.locator('li').filter({hasText:/000033.*1.225 kg/}).waitFor();
 await form.locator('input[type=file]').setInputFiles({name:'retail.csv',mimeType:'text/csv',buffer:Buffer.from('name,barcode,price,cost,stock,unit,category\nRetail105,000105,12000,9000,2,dona,Tea')});
 await form.locator('button').nth(1).click();
 await form.getByText(/Retail105/).waitFor();
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:800});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,String(width));
  if(process.env.TVX_SHOTS&&width===390){await form.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.TVX_SHOTS+'/import.png'})}
 }
 await form.locator('button').last().click();
 await page.locator('.product-row').filter({hasText:'Retail105'}).waitFor();
 const prices=tools.locator('details').last();
 await prices.locator('summary').click();
 const line=prices.locator('label').filter({hasText:'Retail105'});
 // Localized display adds group separators; verify the exact before/after values
 // in the browser's default Uzbek demo locale, not an unformatted substring.
 const priceChange=await page.evaluate(()=>[12000,10800].map(n=>n.toLocaleString('uz')).join(' → ')+' UZS');
 assert.ok((await line.innerText()).includes(priceChange));
 await line.locator('input').check();
 page.once("dialog",d=>d.dismiss());
 await prices.locator("button").last().click();
 assert.equal(await line.locator("input").isChecked(),true);
 page.once("dialog",d=>d.accept());
 await prices.locator('button').last().click();
 await prices.locator('p').filter({hasText:/1/}).waitFor();
 await page.setViewportSize({width:390,height:844});
 await nav.nth(1).click();
 await page.locator('.product-row').filter({hasText:'Retail105'}).locator('.add-product').click();
 await page.locator('.cart-panel .primary-button').click();
 await page.emulateMedia({media:'print'});
 const slip=page.locator('.receipt');
 await slip.waitFor();
 assert.ok(Math.abs(await slip.evaluate(n=>n.getBoundingClientRect().width)-58*96/25.4)<2);
 assert.match(await slip.innerText(),/Fiskal chek emas/);
 assert.match(await slip.innerText(),/Retail105/);
 if(process.env.TVX_SHOTS)await slip.screenshot({path:process.env.TVX_SHOTS+'/receipt.png'});
 assert.deepEqual(errors,[]);
});

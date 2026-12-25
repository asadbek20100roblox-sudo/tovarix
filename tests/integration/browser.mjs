import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { chromium } from 'playwright';
import { confirmationLink } from './mail.mjs';

test('mobile Supabase checkout, persisted offline request, and real retry', { timeout: 120000 }, async () => {
  const base = process.env.TOVARIX_TEST_WEB;
  assert.ok(base && new URL(base).hostname==='127.0.0.1', 'Use a loopback preview against disposable local Supabase only');
  const browser = await chromium.launch({ executablePath: process.env.TOVARIX_CHROMIUM || undefined, args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    const failures=[];
    const exceptions=[];
    page.on('pageerror',error=>{failures.push(error.message);exceptions.push(error.message);});
    page.on('requestfailed',request=>failures.push(request.url().split('?')[0]+' '+request.failure()?.errorText));
    await page.goto(base);
    assert.equal(await page.locator('html').getAttribute('lang'), 'uz');
    await page.getByRole('combobox', { name: 'Language' }).selectOption('ru');
    await page.getByRole('button', { name: 'Войти', exact: true }).waitFor();
    await page.getByRole('combobox', { name: 'Language' }).selectOption('en');
    await page.getByRole('button', { name: 'Register for free', exact: true }).click();
    await page.getByRole('textbox', { name: 'First name', exact: true }).fill('Synthetic');
    await page.getByRole('textbox', { name: 'Last name', exact: true }).fill('Cashier');
    await page.getByRole('textbox', { name: 'Contact phone (unverified)', exact: true }).fill('+998901234567');
    await page.getByLabel('Repeat password',{exact:true}).fill('Disposable-Tovarix-2026!');
    await page.getByRole('checkbox', { name: 'I accept the pilot terms' }).check();
    const email='cashier-' + Date.now() + '@example.com';
    await page.getByRole('textbox', { name: 'Email' }).fill(email);
    await page.getByLabel('Password', { exact:true }).fill('Disposable-Tovarix-2026!');
    await page.getByRole('button', { name: 'Register', exact: true }).click();
    if(process.env.TOVARIX_TEST_MAIL) {
      await page.getByText('Confirm your email',{exact:true}).waitFor();
      await page.goto(await confirmationLink(email));
    }
    await page.locator('summary').filter({ hasText: 'Create business' }).click();
    await page.getByRole('textbox', { name: 'Business', exact: true }).fill('Integration test');
    await page.getByRole('textbox', { name: 'Location', exact: true }).fill('Main');
    await page.getByRole('button', { name: 'Create business', exact: true }).click();
    const noOverflow = async label => {
      for (const width of [320,360,390,430,768,1024]) {
        await page.setViewportSize({width,height:844});
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true,`${label} overflow at ${width}px`);
      }
      await page.setViewportSize({width:390,height:844});
    };
    await page.locator('.app-bar .menu-button').waitFor();
    await noOverflow('overview');
    assert.equal(await page.locator('.brand-strip').count(),0);
    assert.equal(await page.locator('.app-bar').count(),1);
    for(const [width,height] of [[320,390],[360,800],[384,832],[390,844],[412,915],[768,1024]]){
      await page.setViewportSize({width,height});
      await page.locator('.app-bar .menu-button').click();
      const drawer=page.locator('.menu-drawer[open]');
      const sizes=await drawer.locator('.drawer-links button').evaluateAll(rows=>rows.map(row=>row.offsetHeight));
      assert.equal(sizes.length,8);
      assert.ok(sizes.every(h=>h>=44&&h<=60),String(sizes));
      assert.ok(await drawer.evaluate(d=>d.scrollWidth<=d.clientWidth&&document.documentElement.scrollWidth<=innerWidth));
      await page.keyboard.press('Escape');
      await drawer.waitFor({state:'hidden'});
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('.bottom-navigation').getByRole('button',{name:'More',exact:true}).click();
    await page.getByRole('dialog',{name:'All tools'}).getByRole('button',{name:'My business',exact:true}).click();
    const picker=page.getByRole('dialog',{name:'My business'});
    await picker.locator('select').first().waitFor();
    await picker.getByRole('button',{name:'Close',exact:true}).click();
    const menuTab = async name => {
      if(name==='Settings'){
        await page.locator('.app-bar').getByRole('button',{name:'Menu',exact:true}).click();
        await page.getByRole('dialog',{name:'Menu'}).getByRole('button',{name,exact:true}).click();
      }else{
        await page.locator('.bottom-navigation').getByRole('button',{name:'More',exact:true}).click();
        await page.getByRole('dialog',{name:'All tools'}).getByRole('button',{name,exact:true}).click();
      }
    };
    const screenshot = async name => {
      const directory = process.env.TOVARIX_SCREENSHOTS;
      if (!directory) return;
      await mkdir(directory, { recursive: true });
      await page.screenshot({ path: join(directory, name + '.png'), animations: 'disabled' });
    };
    await page.locator('.bottom-navigation').getByRole('button',{name:'Sales (Checkout)',exact:true}).click();
    await page.getByRole('spinbutton',{name:'Cash in drawer'}).fill('0');
    await page.getByRole('button',{name:'Open shift',exact:true}).click();
    await page.getByRole('button',{name:'Close shift',exact:true}).waitFor();
    await noOverflow('checkout');
    await menuTab('Customers');
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Synthetic Buyer');
    await page.locator('.bottom-navigation').getByRole('button',{name:'Home (Overview)',exact:true}).click();
    await menuTab('Customers');
    assert.equal(await page.getByRole('textbox',{name:'Name',exact:true}).inputValue(),'Synthetic Buyer');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText('Synthetic Buyer', { exact: true }).waitFor();
    await menuTab('Customer debts');
    await page.getByRole('button', { name: 'Add debt' }).click();
    const opening = page.getByRole('dialog', { name: 'Add debt' });
    await opening.getByRole('combobox').selectOption({ label: 'Synthetic Buyer' });
    await opening.getByLabel('Due date').fill('2020-01-01');
    await opening.getByLabel('Amount').fill('1000');
    await opening.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('button', { name: /Synthetic Buyer/ }).waitFor();
    await noOverflow('customer debts');
    await screenshot('customer-debts');
    await page.getByRole('button', { name: /Synthetic Buyer/ }).click();
    const debt = page.getByRole('dialog', { name: 'Synthetic Buyer' });
    await debt.getByLabel('Amount').fill('400');
    await debt.getByRole('button', { name: 'Record repayment' }).click();
    await page.getByRole('button', { name: /Synthetic Buyer.*600/ }).waitFor();
    await page.getByRole('button',{name:'Supplier debt',exact:true}).click();
    await page.getByRole('button',{name:'Add debt'}).click();
    const supplier = page.getByRole('dialog',{name:'Add debt'});
    await supplier.getByText('Add supplier',{exact:true}).click();
    await supplier.getByRole('textbox',{name:'Supplier debt',exact:true}).fill('Synthetic Supplier');
    await supplier.locator('details').getByRole('button',{name:'Save',exact:true}).click();
    await supplier.locator('.debt-form').getByRole('combobox').selectOption({label:'Synthetic Supplier'});
    await supplier.getByLabel('Due date').fill('2027-01-01');
    await supplier.getByLabel('Amount').fill('300');
    await supplier.locator('.debt-form').getByRole('button',{name:'Save',exact:true}).click();
    await page.getByRole('button',{name:/Synthetic Supplier.*300/}).waitFor();
    assert.equal(await page.getByRole('button',{name:/Synthetic Buyer.*600/}).count(),0);
    await page.getByRole('button',{name:'Customer debt',exact:true}).click();
    await page.getByRole('button',{name:/Synthetic Buyer.*600/}).waitFor();
    let quota = { enabled:false,remaining:0 };
    let failureMode = 'offline';
    let requests = 0;
    await page.route('**/rest/v1/rpc/ai_remaining', route => route.fulfill({ json:quota }));
    await page.route('**/functions/v1/tovarix-ai', route => {
      requests++;
      if (failureMode==='offline') return route.abort('internetdisconnected');
      if (failureMode==='unauthorized') return route.fulfill({status:401,json:{error:'Authentication required'}});
      return route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: '+JSON.stringify({delta:'Synthetic reply'})+'\n\ndata: '+JSON.stringify({
          done:{id:'00000000-0000-0000-0000-000000000001',answer:'| Value |\n|---|\n| Synthetic total |',chart:[{day:'2026-11-20',revenue:150,gross_profit:null}]},
        })+'\n\n',
      });
    });
    await menuTab('TOVARIX AI');
    await page.getByRole('heading', {name:'Let’s grow your business together.'}).waitFor();
    await page.getByText('AI is currently disabled.',{exact:true}).waitFor();
    await page.getByRole('button', {name:'Analyze today’s sales'}).click();
    const send=page.getByRole('button',{name:'Send',exact:true});
    assert.equal(await send.isDisabled(),true);
    quota={enabled:true,remaining:0};
    await page.getByRole('button',{name:'Check again'}).click();
    await page.getByText('Your daily AI limit has been reached.').waitFor();
    assert.equal(await send.isDisabled(),true);
    quota={enabled:true,remaining:2};
    await page.getByRole('button',{name:'Check again'}).click();
    await page.getByText(/Requests remaining today · 2/).waitFor();
    await page.getByRole('textbox',{name:'Ask a question'}).press('Enter');
    await page.getByText('Message not sent. Try again.').waitFor();
    failureMode='unauthorized';
    await send.click();
    await page.getByText('Your session ended. Sign in again.').waitFor();
    failureMode='none';
    await send.click();
    await page.getByRole('cell',{name:'Synthetic total'}).waitFor();
    assert.equal(requests,3);
    await screenshot('ai-chat');
    page.once('dialog',dialog=>void dialog.accept('Weekly report'));
    await page.getByRole('button',{name:'Rename chat'}).click();
    await page.getByRole('button',{name:'Chat history'}).click();
    await page.getByRole('button',{name:'Weekly report',exact:true}).waitFor();
    await page.getByRole('dialog',{name:'Chat history'}).getByRole('button',{name:'Cancel',exact:true}).click();
    page.once('dialog',dialog=>void dialog.accept());
    await page.getByRole('button',{name:'Delete chat'}).click();
    await page.getByRole('heading', {name:'Let’s grow your business together.'}).waitFor();
    await menuTab('Settings');
    await noOverflow('settings');
    await page.locator('[data-setting="9"]').click();
    await page.getByLabel('Short name',{exact:true}).fill('savat');
    await page.locator('.retail-page').getByRole('button',{name:'Add',exact:true}).click();
    await page.getByText('savat · Remove',{exact:true}).waitFor();
    await page.locator('.settings-back').click();
    await page.locator('[data-setting="10"]').click();
    await page.locator('summary').filter({hasText:'Hardware'}).click();
    await page.getByRole('combobox',{name:'mm',exact:true}).selectOption('58');
    assert.equal(await page.getByRole('combobox',{name:'mm',exact:true}).inputValue(),'58');
    await page.locator('.settings-back').click();
    await page.locator('[data-setting="5"]').click();
    const subscriptions = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Subscription requests' }) });
    const requestButton=subscriptions.getByRole('button',{name:'Submit request'});
    const approvals=[];
    for(const submit of [false,true]){
      page.once('dialog',async d=>{
        approvals.push(d.message());
        if(submit)await d.accept();else await d.dismiss();
      });
      await requestButton.click();
      if(!submit)assert.equal(await subscriptions.getByText(/UZS · Pending/).count(),0);
    }
    assert.equal(approvals.length,2);
    assert.ok(approvals.every(message=>message.includes('START')));
    await subscriptions.getByText(/UZS · Pending/).waitFor();
    assert.equal(await subscriptions.getByRole('link', { name: 'Contact us on Telegram' }).getAttribute('href'), 'https://t.me/uzPixelForge');
    await screenshot('subscription-requests');
    await menuTab('Products');
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Tea');
    await page.getByRole('button', { name: 'Generate code' }).click();
    const teaCode = await page.getByRole('textbox', { name: 'Barcode', exact: true }).inputValue();
    await page.getByRole('spinbutton', { name: 'Price', exact: true }).fill('5000');
    await page.getByRole('spinbutton', { name: 'Cost', exact: true }).fill('3000');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText('Tea', { exact: true }).filter({visible:true}).waitFor();
    await page.getByRole('button',{name:'Filters',exact:true}).click();
    const filters=page.getByRole('dialog',{name:'Filters'});
    await filters.getByLabel('Sort').selectOption('priceDown');
    await filters.getByRole('button',{name:'Apply'}).click();
    await page.getByRole('button',{name:'Filters · 1'}).click();
    assert.equal(await filters.getByLabel('Sort').inputValue(),'priceDown');
    await filters.getByLabel('Sort').selectOption('');
    await filters.locator('[name=code]').fill('missing-code');
    await filters.getByRole('button',{name:'Apply'}).click();
    await page.locator('.inventory-card .catalog-edit').waitFor({state:'hidden'});
    await page.getByRole('button',{name:'Filters · 1'}).click();
    await filters.getByRole('button',{name:'Reset'}).click();
    const productEditor = page.locator('.catalog-edit');
    await productEditor.getByText('Edit product', { exact: true }).click();
    await productEditor.getByRole('textbox', { name: 'Category', exact: true }).fill('Drinks');
    await productEditor.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText('Category: Drinks', { exact: true }).waitFor();
    await page.getByRole('checkbox',{name:'Print labels · Tea'}).check();
    await page.getByRole('button',{name:'Generate missing barcodes',exact:true}).click();
    await page.getByRole('button',{name:'Remove additional code',exact:true}).waitFor();
    await page.getByRole('button',{name:'Print labels',exact:true}).click();
    const barcodeImage = page.locator('.label-print img');
    await barcodeImage.waitFor();
    assert.ok(await barcodeImage.evaluate(image => image.naturalWidth > 0));
    assert.equal(await barcodeImage.getAttribute('alt'),teaCode);
    await page.getByRole('checkbox',{name:'Internal code',exact:true}).check();
    const alias=await barcodeImage.getAttribute('alt');
    assert.match(alias,/^T[0-9]{10}$/);
    assert.notEqual(alias,teaCode);
    await noOverflow('barcode studio');
    await screenshot('label-studio');
    const studio=page.locator('.label-print');
    const template=studio.getByLabel('Template',{exact:false});
    await template.selectOption('pack');
    await studio.getByLabel('Quantity',{exact:true}).fill('6');
    await studio.locator('.price-tag b').filter({hasText:/6 dona/}).waitFor();
    await template.selectOption('promo');
    await studio.getByLabel('Former price').fill('10000');
    await studio.locator('.price-tag small').filter({hasText:/50%/}).waitFor();
    await template.selectOption('basic');
    await studio.locator('input[type=number]').fill('2');
    assert.equal(await studio.locator('.price-tag').count(),2);
    const downloaded=page.waitForEvent('download');
    await studio.getByRole('button',{name:'PDF',exact:true}).click();
    const pdf=await PDFDocument.load(await readFile(await (await downloaded).path()));
    assert.equal(pdf.getPageCount(),2);
    assert.ok(Math.abs(pdf.getPage(0).getWidth()*25.4/72-50)<0.01);
    assert.ok(Math.abs(pdf.getPage(0).getHeight()*25.4/72-30)<0.01);
    await studio.locator('.label-actions button').last().click();
    await page.getByRole('button',{name:'Label',exact:true}).click();
    await barcodeImage.waitFor();
    assert.equal(await barcodeImage.getAttribute('alt'),teaCode);
    await studio.locator('.label-actions button').last().click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export Excel', exact: true }).click();
    assert.equal((await download).suggestedFilename(), 'tovarix-catalog.xlsx');
    await menuTab('Inventory');
    await page.getByRole('spinbutton', { name: 'Change' }).fill('2');
    await page.getByRole('textbox', { name: 'Reason' }).fill('Initial stock');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText(/Stock 2/).filter({visible:true}).waitFor();

    await page.locator('.bottom-navigation').getByRole('button', { name: 'Sales (Checkout)', exact: true }).click();
    await page.getByRole('button', { name: 'Close shift', exact: true }).waitFor();
    await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption({ label: 'Drinks' });
    await page.getByRole('button', { name: 'Favorite product: Tea', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'Favorite product: Tea' }).getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: 'Favorites', exact: true }).click();
    await page.getByRole('button', { name: '+Tea', exact: true }).click();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    });
    assert.equal(await page.evaluate(async () => {
      const manifest=await (await fetch('/manifest.webmanifest')).json();
      const keys=await caches.keys();
      const cached=(await Promise.all(keys.map(async key=>(await (await caches.open(key)).keys()).map(request=>request.url)))).flat();
      return manifest.display==='standalone' && manifest.icons.some(icon=>icon.sizes==='192x192')
        && manifest.icons.some(icon=>icon.sizes==='512x512')
        && cached.every(url=>!/(?:\/auth|\/rest|\/functions)\/v1\//.test(url));
    }),true,'PWA cache must contain no private API responses');
    await page.reload();
    await page.locator('.bottom-navigation').getByRole('button', { name: 'Sales (Checkout)', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'Favorite product: Tea' }).getAttribute('aria-pressed'), 'true');
    const scanInput = page.getByRole('textbox',{name:'Name / Barcode',exact:true});
    // Denial must leave HID/manual search available. This is not a camera hardware test.
    await page.evaluate(()=>{
      Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,
        value:async()=>{throw new DOMException('Denied','NotAllowedError');}});
    });
    await page.getByRole('button',{name:'Camera',exact:true}).click();
    await page.getByText('Allow camera access or enter a code manually',{exact:true}).waitFor();
    await page.evaluate(()=>{delete navigator.mediaDevices.getUserMedia;});
    await page.getByRole('combobox',{name:'Repeat protection'}).selectOption('2000');
    await scanInput.pressSequentially('unknown-001');
    await scanInput.press('Enter');
    await page.getByRole('button',{name:'Create product'}).waitFor();
    await scanInput.fill('');
    // HID-like key events and a second hit via the primary code.
    await scanInput.pressSequentially(alias);
    await scanInput.press('Enter');
    await scanInput.pressSequentially(teaCode);
    await scanInput.press('Enter');
    assert.equal(await page.locator('.cart-line input').first().inputValue(),'1');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.getByRole('button',{name:'Hold cart',exact:true}).click();
    assert.equal(await page.getByRole('button',{name:'Submit sale'}).isDisabled(),true);
    await page.reload();
    await page.locator('.bottom-navigation').getByRole('button',{name:'Sales (Checkout)',exact:true}).click();
    await page.getByRole('button',{name:'Restore held cart',exact:true}).click();
    assert.equal(await page.getByRole('button',{name:'Submit sale'}).isEnabled(),true);

    await context.setOffline(true);
    // Two taps in the same browser task must create one durable intent.
    await page.evaluate(() => {
      const submit = [...document.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Submit sale');
      if (!submit) throw new Error('Checkout button unavailable');
      submit.click();
      submit.click();
    });
    await page.getByRole('status').filter({hasText:/^Sale awaiting confirmation \(1\)/}).waitFor();
    await page.getByText('Synchronization history',{exact:true}).click();
    await page.getByText('Awaiting server confirmation',{exact:true}).waitFor();
    await page.getByText('Synchronization history',{exact:true}).click();
    assert.equal(await page.evaluate(() => new Promise((resolve,reject) => {
      const open=indexedDB.open('tovarix-sales',1);open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{const db=open.result,tx=db.transaction('sales','readonly'),get=tx.objectStore('sales').getAll();
        get.onsuccess=()=>{resolve(get.result.filter(row=>row.status==='pending').length);db.close();};};
    })),1,'rapid double tap must queue only one sale');
    for (const count of [2, 3]) {
      await page.getByRole('button', { name: '+Tea', exact: true }).click();
      await page.getByRole('button', { name: 'Submit sale' }).click();
      await page.getByRole('status').filter({hasText:new RegExp('^Sale awaiting confirmation \\(' + count + '\\)')}).waitFor();
    }
    const persisted=await page.evaluate(()=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('tovarix-sales',1);open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{const db=open.result,tx=db.transaction('sales','readonly'),get=tx.objectStore('sales').getAll();get.onsuccess=()=>{resolve(get.result.filter(row=>row.status==='pending').length);db.close();};};
    }));
    assert.equal(persisted,3,'All three pending sales are durable before reloading');
    assert.equal(await page.getByText('Internal receipt', { exact: true }).count(), 0);
    await page.reload();
    try { await page.getByText('Sale awaiting confirmation', { exact: false }).waitFor(); }
    catch(error) {
      await writeFile('/tmp/tovarix-beta-offline-failure.txt',JSON.stringify({body:await page.locator('body').innerText(),failures,cache:await page.evaluate(async()=>({controller:!!navigator.serviceWorker.controller,keys:await caches.keys(),entries:await Promise.all((await caches.keys()).map(async key=>(await(await caches.open(key)).keys()).map(r=>r.url)))}))},null,2));
      await page.screenshot({path:'/tmp/tovarix-beta-offline-failure.png'});
      throw error;
    }

    await context.setOffline(false);

    await page.getByRole('heading', { name: 'Internal receipt' }).waitFor();
    const receipt=page.locator('.receipt');
    await page.evaluate(() => {
      Object.defineProperty(navigator,'share',{configurable:true,value:async ({text}) => {
        document.documentElement.dataset.sharedReceipt=text;
      }});
    });
    await receipt.getByRole('button',{name:'Share receipt',exact:true}).click();
    const sharedReceipt=await page.evaluate(()=>document.documentElement.dataset.sharedReceipt);
    assert.match(sharedReceipt,/Non-fiscal receipt/);
    assert.match(sharedReceipt,/Tea/);
    assert.match(sharedReceipt,/Total: .*UZS/);
    for (const width of [58,80]) {
      await receipt.getByRole('combobox',{name:'mm',exact:true}).selectOption(String(width));
      await page.emulateMedia({media:'print'});
      assert.ok(Math.abs(await receipt.evaluate(node=>node.getBoundingClientRect().width)-width*96/25.4)<2);
      assert.equal(await receipt.getByRole('combobox',{name:'mm',exact:true}).isVisible(),false);
      assert.equal(await receipt.getByText('Non-fiscal receipt',{exact:true}).isVisible(),true);
      await page.emulateMedia({media:'screen'});
    }
    await menuTab('Inventory');
    await page.getByText(/Stock 0/).filter({visible:true}).waitFor();
    await page.getByText('Synchronization history', { exact: true }).click();
    assert.equal(await page.getByText('Confirmed', { exact: true }).count(), 2);
    try {await page.getByText('Needs review', { exact: true }).waitFor({timeout:25000});}
    catch(error){
      const queued=await page.evaluate(()=>new Promise((resolve,reject)=>{
        const open=indexedDB.open('tovarix-sales',1);
        open.onerror=()=>reject(open.error);
        open.onsuccess=()=>{const db=open.result,tx=db.transaction('sales','readonly'),get=tx.objectStore('sales').getAll();get.onsuccess=()=>{resolve(get.result);db.close();};};
      }));
      await writeFile('/tmp/tovarix-beta-sync-failure.txt',JSON.stringify({body:await page.locator('body').innerText(),queued,failures},null,2));throw error;
    }
    await page.getByText('Insufficient stock', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Restore cart', exact: true }).click();
    await page.getByRole('button', { name: 'Cancel correction', exact: true }).click();
    await menuTab('Inventory');
    assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('tovarix.outbox.')).length), 0);
    await page.getByRole('spinbutton',{name:'Change'}).fill('1');
    await page.getByRole('textbox',{name:'Reason'}).fill('Credit sale fixture');
    await page.getByRole('button',{name:'Save',exact:true}).click();
    await page.getByText(/Stock 1/).filter({visible:true}).waitFor();
    await page.locator('.bottom-navigation').getByRole('button',{name:'Sales (Checkout)',exact:true}).click();
    await page.getByRole('button',{name:'+Tea',exact:true}).click();
    await page.getByRole('button',{name:'Sell on account',exact:true}).click();
    await page.getByRole('combobox',{name:'Customers',exact:true}).selectOption({label:'Synthetic Buyer'});
    await page.getByRole('textbox',{name:'Due date',exact:true}).fill('2027-01-01');
    await page.getByRole('button',{name:'Submit sale',exact:true}).click();
    await page.getByRole('heading',{name:'Internal receipt'}).waitFor();
    await page.locator('.receipt').getByText('Sell on account',{exact:true}).waitFor();
    await page.setViewportSize({width:1280,height:900});
    await page.locator('.desktop-navigation').getByRole('button',{name:'Finance',exact:true}).click();
    await page.getByRole('dialog',{name:'Finance'}).getByRole('button',{name:'Customer debts',exact:true}).click();
    await page.getByRole('heading',{name:'Customer debts',exact:true,level:2}).waitFor();
    await page.getByRole('button',{name:/Synthetic Buyer.*5,000/}).waitFor();
    await page.locator('.desktop-navigation').getByRole('button',{name:'Sales',exact:true}).click();
    await page.getByRole('dialog',{name:'Sales'}).getByRole('button',{name:'Sales',exact:true}).click();
    const creditForm=page.locator('.tvx-credit-return');
    await creditForm.locator('summary').filter({hasText:/^Credit sale return$/}).waitFor();
    await creditForm.locator('summary').click();
    assert.equal(await creditForm.getByRole('combobox',{name:'Credit sale return',exact:true}).inputValue(),'full');
    await creditForm.getByRole('textbox',{name:'Reason',exact:true}).fill('Synthetic return');
    await creditForm.getByRole('button',{name:'Confirm',exact:true}).click();
    await creditForm.getByText('Server confirmed the return. Stock and debt have been updated.').waitFor();
    await page.locator('.desktop-navigation').getByRole('button',{name:'Products',exact:true}).click();
    await page.getByRole('dialog',{name:'Products'}).getByRole('button',{name:'Purchases',exact:true}).click();
    await page.getByRole('combobox',{name:'Suppliers',exact:true}).selectOption({label:'Synthetic Supplier'});
    await page.getByRole('textbox',{name:'Document reference',exact:true}).fill('UI-PAYABLE');
    await page.getByRole('checkbox',{name:'Supplier payable',exact:true}).check();
    await page.getByLabel('Payment due',{exact:true}).fill('2027-01-01');
    await page.getByRole('combobox',{name:'Products 1',exact:true}).selectOption({label:'Tea'});
    await page.getByRole('spinbutton',{name:'Quantity 1',exact:true}).fill('2');
    await page.getByRole('spinbutton',{name:'Purchase amount 1',exact:true}).fill('700');
    await page.getByRole('button',{name:'Save',exact:true}).click();
    await page.getByText('UI-PAYABLE',{exact:true}).waitFor();
    await page.getByRole('combobox',{name:'Suppliers',exact:true}).selectOption({label:'Synthetic Supplier'});
    await page.getByRole('textbox',{name:'Document reference',exact:true}).fill('UI-PAID');
    await page.getByRole('checkbox',{name:'Supplier payable',exact:true}).uncheck();
    await page.getByRole('combobox',{name:'Products 1',exact:true}).selectOption({label:'Tea'});
    await page.getByRole('spinbutton',{name:'Quantity 1',exact:true}).fill('1');
    await page.getByRole('spinbutton',{name:'Purchase amount 1',exact:true}).fill('350');
    await page.getByRole('button',{name:'Save',exact:true}).click();
    await page.getByText('UI-PAID',{exact:true}).waitFor();
    await page.getByText('Purchase orders',{exact:true}).click();
    const purchaseOrders=page.locator('details').filter({has:page.getByText('Purchase orders',{exact:true})});
    await purchaseOrders.getByLabel('Supplier',{exact:true}).selectOption({label:'Synthetic Supplier'});
    await purchaseOrders.getByLabel('Document number',{exact:true}).fill('UI-ORDER');
    await purchaseOrders.getByLabel('Product',{exact:true}).selectOption({label:'Tea'});
    await purchaseOrders.getByLabel('Quantity',{exact:true}).fill('3');
    await purchaseOrders.getByLabel('Total (UZS)',{exact:true}).fill('100');
    await purchaseOrders.getByRole('button',{name:'Create order',exact:true}).click();
    const order=purchaseOrders.locator('.purchase-order-card').filter({has:page.getByRole('heading',{name:'UI-ORDER',exact:true})});
    const line=order.locator('.purchase-order-line').filter({has:page.getByText('Tea',{exact:true})});
    const values=line.locator('.purchase-line-quantities dd');
    await order.locator('.purchase-status[data-status="open"]').waitFor();
    assert.deepEqual(await values.allTextContents(),['3','0','3']);
    await line.locator('summary').click();
    await line.getByLabel('Quantity',{exact:true}).fill('1');
    await line.getByRole('button',{name:'Receive',exact:true}).click();
    await order.locator('.purchase-status[data-status="partial"]').waitFor();
    assert.deepEqual(await values.allTextContents(),['3','1','2']);
    assert.equal(await order.locator('progress').getAttribute('value'),'0');
    // Receipt controls remount on confirmed refresh; explicitly reopen them.
    if(!await line.locator('details').evaluate(el=>el.open))await line.locator('summary').click();
    await line.getByLabel('Quantity',{exact:true}).fill('2');
    await line.getByRole('button',{name:'Receive',exact:true}).click();
    await order.locator('.purchase-status[data-status="complete"]').waitFor();
    assert.deepEqual(await values.allTextContents(),['3','3','0']);
    assert.equal(await order.locator('progress').getAttribute('value'),'1');
    assert.equal(await line.locator('details').count(),0);
    await page.locator('.desktop-navigation').getByRole('button',{name:'Finance',exact:true}).click();
    await page.getByRole('dialog',{name:'Finance'}).getByRole('button',{name:'Finance',exact:true}).click();
    await page.getByRole('spinbutton',{name:'Amount',exact:true}).fill('50');
    await page.getByRole('textbox',{name:'Description',exact:true}).fill('Beta cash expense');
    await page.getByRole('button',{name:'Save',exact:true}).click();
    await page.getByText(/Beta cash expense.*50/).waitFor();
    await page.locator('.desktop-navigation').getByRole('button',{name:'Sales',exact:true}).click();
    await page.getByRole('dialog',{name:'Sales'}).getByRole('button',{name:'Checkout',exact:true}).click();
    await page.getByRole('spinbutton',{name:'Cash in drawer',exact:true}).fill('10000');
    await page.getByRole('button',{name:'Close shift',exact:true}).click();
    await page.getByText(/Expected cash.*10,000/).waitFor();
    await page.getByText(/Variance.*0/).waitFor();

    for(const width of [320,390,768,1440]) {
      await page.setViewportSize({width,height:900});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Overflow at '+width);
    }
    assert.deepEqual(exceptions,[],'No uncaught browser exceptions');
    await page.locator('.desktop-navigation .navigation-settings').click();
    await page.locator('[data-setting="3"]').click();
    for(const lang of ['uz','ru','en']) {
      await page.getByRole('combobox',{name:'Language'}).selectOption(lang);
      assert.equal(await page.locator('html').getAttribute('lang'),lang);
    }
    await screenshot('beta-shift-reconciled');
    await page.locator('.settings-back').click();
    await page.locator('[data-setting="2"]').click();
    await page.getByRole('button',{name:'Dark theme',exact:true}).click();
    await page.locator('.workspace.dark').waitFor();
    for(const width of [320,390,768,1440]) {
      await page.setViewportSize({width,height:900});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Dark overflow at '+width);
    }
    await screenshot('beta-shift-dark');
    await page.getByRole('button',{name:'Light theme',exact:true}).click();
    await page.locator('.workspace.light').waitFor();
    await page.locator('.settings-back').click();
    await page.locator('[data-setting="5"]').click();
    const carousel = page.getByRole('region', {name:'Plans', exact:true});
    const track = carousel.locator('.plan-track');
    const current = carousel.locator('.plan-dot[aria-current]');
    await carousel.getByRole('heading',{name:'FREE',exact:true}).waitFor();
    for (const width of [320,360,384,390,412,430,768,1024,1440,1920]) {
      await page.setViewportSize({width,height:900});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Plan overflow at '+width);
      if (width>=1100) {
        const layout=await track.evaluate(node=>{
          const cards=Array.from(node.children);
          const bounds=node.getBoundingClientRect();
          return {
            plans:cards.map(c=>c.getAttribute('aria-label')),
            columns:new Set(cards.map(c=>c.getBoundingClientRect().left)).size,
            rows:new Set(cards.map(c=>c.getBoundingClientRect().top)).size,
            fit:cards.every(c=>{
              const r=c.getBoundingClientRect();
              return r.width>0 && r.left>=bounds.left-1 && r.right<=bounds.right+1 && c.scrollWidth<=c.clientWidth+1;
            })
          };
        });
        assert.deepEqual(layout,{plans:['FREE','START','STANDARD','PLUS','PRO','PREMIUM'],columns:3,rows:2,fit:true});
        continue;
      }
      const centered = await track.evaluate(node=>{
        const first=node.children[0].getBoundingClientRect();
        const box=node.getBoundingClientRect();
        return Math.abs(first.left+first.width/2-box.left-box.width/2)<3 && node.children[1].getBoundingClientRect().left<box.right;
      });
      assert.ok(centered,'FREE centered with START visible at '+width);
    }
    await page.setViewportSize({width:390,height:844});
    await track.scrollIntoViewIfNeeded();
    const box=await track.boundingBox();
    const session=await context.newCDPSession(page);
    const touch=async(type,progress)=>session.send('Input.dispatchTouchEvent',{
      type,touchPoints:type==='touchEnd'?[]:[{x:box.x+box.width*(0.82-progress*0.64),y:box.y+45}],
    });
    await touch('touchStart',0);
    for(let i=1;i<=8;i++) {
      await touch('touchMove',i/8);
      await page.waitForTimeout(30);
    }
    await touch('touchEnd',1);
    await carousel.locator('.plan-dot[aria-current][aria-label="START"]').waitFor();
    await carousel.getByRole('button',{name:'Next plan'}).click();
    await carousel.locator('.plan-dot[aria-current][aria-label="STANDARD"]').waitFor();
    await carousel.getByRole('button',{name:/ · STANDARD$/}).click();
    assert.equal(await page.locator('select[name=plan]').inputValue(),'STANDARD');
    assert.ok(await page.locator('select[name=months]').evaluate(node=>node===document.activeElement));
    await track.focus();
    await track.press('End');
    await carousel.locator('.plan-dot[aria-current][aria-label="PREMIUM"]').waitFor();
    await track.press('Home');
    await carousel.locator('.plan-dot[aria-current][aria-label="FREE"]').waitFor();
    assert.equal(await current.count(),1);
    const scoped = await page.evaluate(() => Object.keys(localStorage).find(key => key.startsWith('tovarix.cache.') && key.endsWith('.businesses')));
    assert.ok(scoped,'online account has a scoped disposable cache');
    // The intentionally unresolved third offline sale must survive logout.
    const signOut=page.getByRole('button',{name:'Sign out',exact:true});
    const prompts=[];
    for(const accept of [false,true]){
      page.once('dialog',async dialog=>{
        prompts.push(dialog.message());
        if(accept)await dialog.accept();else await dialog.dismiss();
      });
      await signOut.click();
      assert.equal(prompts.at(-1),'Unsynced operations remain. Sign out?');
      if(!accept)await signOut.waitFor();
    }
    assert.equal(prompts.length,2);
    await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();
    assert.ok(await page.evaluate(()=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('tovarix-sales');
      open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{
        const db=open.result,get=db.transaction('sales').objectStore('sales').getAll();
        get.onsuccess=()=>{resolve(get.result.some(row=>row.status==='conflict'));db.close()};
      };
    })),'preserve unsynced conflict');
    assert.equal(await page.evaluate(user => Object.keys(localStorage).some(key =>
      key.startsWith('tovarix.cache.'+user+'.') || key.startsWith('tovarix.checkout-access.'+user+'.')),
      scoped.split('.')[2]),false,'sign-out clears this account’s disposable cache');

  } finally {
    await browser.close();
  }
});

import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { chromium, firefox } from 'playwright';

test('HTML opens offline from file with no adjacent assets', { timeout: 90000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'tovarix-single-'));
  const file = join(directory, 'TOVARIX.html');
  await copyFile('dist-single/TOVARIX.html', file);
  const useChromium = Boolean(process.env.TOVARIX_CHROMIUM);
  const browser = useChromium
    ? await chromium.launch({ executablePath: process.env.TOVARIX_CHROMIUM, args: ['--no-sandbox'] })
    : await firefox.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: useChromium, hasTouch: true, offline: true });
    const page = await context.newPage();
    const problems = [];
    const requests = [];
    page.on('pageerror', error => problems.push(error.message));
    page.on('console', entry => { if (entry.type() === 'error') problems.push(entry.text()); });
    page.on('request', request => requests.push(request.url()));
    await page.goto(pathToFileURL(file).href);
    await page.getByRole('heading', { name: 'Savdo ko‘rsatkichlari' }).waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), 'uz');

    const shots = process.env.TOVARIX_SCREENSHOTS;
    if (shots) await mkdir(shots, { recursive: true });
    const capture = async name => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (shots) await page.screenshot({ path: join(shots, name + '.png'), animations: 'disabled' });
    };
    const nav = page.locator('.bottom-navigation');
    await capture('dashboard');
    const colorChoices=[['Yashil','green'],['Ko‘k','blue'],['Qizil','red'],['Kulrang','gray'],['Qora','black']];

 async function choosePalette(name){
   assert.equal(await page.locator('.dashboard .client-palette-picker').count(),0);
   await page.locator('.menu-button').click();
   await page.locator('.menu-drawer .navigation-settings').click();
   await page.locator('[data-setting="2"]').click();
   await page.locator('.client-palette-picker').getByRole('button',{name,exact:true}).click();
   await page.locator('.bottom-navigation button').first().click();
   await page.getByRole('heading',{name:'Savdo ko‘rsatkichlari'}).waitFor();
 }
 for(const [name,id] of colorChoices){
      await choosePalette(name);
      await page.locator('main[data-palette="'+id+'"]').waitFor();
      assert.equal(await page.locator('main').evaluate(el=>el.classList.contains('dark')),id==='black');
      await page.reload();
      await page.locator('main[data-palette="'+id+'"]').waitFor();
      for(const width of [320,390,430,768,1440]){
        await page.setViewportSize({width,height:844});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`Palette overflow: ${id} at ${width}px`);
      }
      await page.setViewportSize({width:390,height:844});
    }
    await choosePalette('Yashil');
    await page.getByRole('button',{name:'Yangi savdo',exact:true}).click();
    await page.locator('.cart-panel').waitFor();
    await nav.getByRole('button', { name: 'Kassa', exact: true }).click();
    await page.getByRole('button', { name: '+Sut, 1 l', exact: true }).click();
    await page.getByRole('button', { name: 'Naqd', exact: true }).waitFor();
    await page.locator('.cart-jump').click();
    assert.ok(await page.locator('.cart-panel').evaluate(node => node === document.activeElement));
    await capture('checkout');
    await page.getByRole('button', { name: 'Mahalliy demo savdosini saqlash' }).click();
    await page.getByText('Demo savdosi saqlandi').waitFor();
    await nav.getByRole('button', { name: 'Yana', exact: true }).click();
    await page.getByRole('dialog',{name:'Barcha funksiyalar'}).getByRole('button',{name:'Ombor',exact:true}).click();
    await page.getByText('Qoldiq · 41 dona').filter({visible:true}).waitFor();
    await capture('inventory');
    await nav.getByRole('button', { name: 'Yana', exact: true }).click();
    const menu = page.getByRole('dialog', { name: 'Barcha funksiyalar' });
    await menu.waitFor();
    await capture('menu');
    await menu.getByRole('searchbox').fill('Xodimlar');
    await menu.getByRole('button',{name:'Saralanganlarga qo‘shish · Xodimlar',exact:true}).click();
    await menu.getByRole('button', { name: 'Xodimlar',exact:true }).click();
    await nav.getByRole('button',{name:'Yana',exact:true}).click();
    assert.equal(await menu.getByRole('heading',{name:'Saralangan',exact:true}).count(),1);
    await menu.getByRole('button',{name:'Yopish',exact:true}).click();
    await page.getByRole('heading', { name: 'Xodimlar ro‘yxati' }).waitFor();
    await capture('employees');
    async function settings(index) {
      await page.locator('.menu-button').click();
      await page.locator('.menu-drawer .navigation-settings').click();
      await page.locator('[data-setting="'+index+'"]').click();
    }
    async function employees(){
      await page.locator('.bottom-navigation button').last().click();
      await page.locator('.feature-hub[open]').getByRole('button',{name:/^(Сотрудники|Employees)$/}).first().click();
    }
    assert.equal(await page.locator('.brand-strip').count(),0);
    await settings(3);
    const language = page.getByRole('combobox', { name: 'Language' });
    await language.selectOption('ru');
    await employees();
    await page.getByRole('heading', { name: 'Список сотрудников' }).waitFor();
    await settings(2);
    await page.getByRole('button', { name: 'Тёмная' }).click();
    await page.locator('main.dark').waitFor();
    await page.locator('.settings-back').click();
    await page.locator('[data-setting="3"]').click();
    await language.selectOption('en');
    await employees();
    await page.getByRole('heading', { name: 'Employee directory' }).waitFor();
    await page.reload();
    await page.locator('main.dark').waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    await nav.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('dialog',{name:'All tools'}).getByRole('button',{name:'Inventory',exact:true}).click();
    await page.getByText('Stock · 41').waitFor();
    for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Dark inventory overflow at ${width}px`);
    }
    await page.setViewportSize({width:390,height:844});
    await settings(2);
    await page.getByRole('button', { name: 'Light theme' }).click();
    await nav.getByRole('button',{name:'More',exact:true}).click();
    await page.getByRole('dialog',{name:'All tools'}).getByRole('button',{name:'Inventory',exact:true}).click();
    await page.locator('main.light').waitFor();
    for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Light inventory overflow at ${width}px`);
    }
    assert.deepEqual(problems, []);
    assert.ok(requests.every(url => url === pathToFileURL(file).href), requests.join(', '));
  } finally {
    await browser.close();
    await rm(directory, { recursive: true, force: true });
  }
});

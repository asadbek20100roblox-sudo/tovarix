import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';

const base = new URL(process.env.TOVARIX_WEB_LAYOUT_URL ?? 'http://127.0.0.1:4199');
assert.equal(base.hostname, '127.0.0.1', 'Use a loopback Web build');
const browser = await chromium.launch({
  executablePath: process.env.TOVARIX_CHROMIUM || undefined, args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
try {
  const context = await browser.newContext({
    ...devices['Pixel 7'], viewport: { width: 320, height: 820 }, serviceWorkers: 'block',
  });
  const id = '00000000-0000-4000-8000-000000000001';
  const auth = 'https://privacy.supabase.co';
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const accessToken = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: id, exp: expires }) + '.c3ludGhldGlj';
  const user = { id, aud: 'authenticated', role: 'authenticated', email: 'privacy@example.test',
    app_metadata: {}, user_metadata: {}, created_at: '2026-12-11T00:00:00Z' };
  const session = { access_token: accessToken, refresh_token: 'synthetic', expires_at: expires,
    expires_in: 3600, token_type: 'bearer', user };
  const rpc = [];
  let state = { analytics: false, marketing: false, history: [], deletion: null };
  await context.addInitScript(value => localStorage.setItem('sb-privacy-auth-token', JSON.stringify(value)), session);
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === base.origin) {
      if (url.pathname === '/tovarix-config.json') return route.fulfill({ json: { url: auth, publishableKey: 'sb_publishable_synthetic' } });
      return route.continue();
    }
    assert.equal(url.origin, auth, 'Privacy routes should contact only the configured Auth API');
    const headers = { 'access-control-allow-origin': base.origin,
      'access-control-allow-headers': 'apikey, authorization, content-type, x-client-info, x-supabase-api-version, content-profile',
      'access-control-allow-methods': 'GET, POST, OPTIONS' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname === '/auth/v1/user') return route.fulfill({ headers, json: user });
    assert.equal(url.pathname, '/rest/v1/rpc/privacy_account');
    const args = request.postDataJSON();
    assert.equal(args.p_account, id);
    rpc.push(args.p_action);
    if (args.p_action === 'set_preferences') state = { ...state, analytics: args.p_analytics, marketing: args.p_marketing };
    if (args.p_action === 'request_deletion') state = { ...state, deletion: { id, reviewed_at: null } };
    return route.fulfill({ headers, json: args.p_action === 'export' ? { ...state, account: { id, email: user.email } } : state });
  });
  const page = await context.newPage();
  await page.goto(new URL('/settings/privacy?lang=en', base).href);
  const account = page.getByRole('group', { name: 'Consent preferences' });
  await account.waitFor();
  const browserPrivacy = page.getByRole('complementary', { name: 'Browser privacy' });
  await browserPrivacy.getByRole('button', { name: 'Reject all' }).click();
  await page.reload();
  await browserPrivacy.getByRole('button', { name: 'Change preferences' }).click();
  await browserPrivacy.getByRole('checkbox').check();
  await browserPrivacy.getByRole('button', { name: 'Save preferences' }).click();
  assert.equal(await page.evaluate(() => localStorage.getItem('tovarix-cookie-consent-v1')), 'allow');
  await account.getByRole('button', { name: 'Accept all' }).click();
  await page.waitForFunction(() => document.querySelector('fieldset input')?.checked === true);
  await account.getByRole('button', { name: 'Reject all' }).click();
  await page.waitForFunction(() => !document.querySelector('fieldset')?.querySelector('input')?.checked);
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download account data' }).click();
  assert.equal((await downloaded).suggestedFilename(), 'tovarix-account.json');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Request account deletion' }).click();
  await page.getByText('Your deletion request has been recorded.').waitFor();
  assert.deepEqual(rpc, ['read','read','set_preferences','set_preferences','export','request_deletion']);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const response = await page.goto(new URL('/legal-center.html', base).href);
  assert.equal(response.status(), 200);
  await page.getByRole('heading', { name: 'Huquqiy markaz', exact:true }).waitFor();
  const documents=await page.locator('.legal-grid a').evaluateAll(links=>links.map(link=>link.href));
  assert.equal(documents.length,13);
  for(const url of documents){
    assert.equal((await page.goto(url)).status(),200);
    await page.locator('.legal-prose[aria-busy=false]').waitFor();
    assert.ok((await page.locator('.legal-prose').innerText()).length>180);
  }
  await page.goto(new URL('/legal/privacy?lang=ru',base).href);
  await page.getByRole('heading',{name:'Политика конфиденциальности',exact:true}).waitFor();
  await page.getByRole('link',{name:'English',exact:true}).click();
  await page.getByRole('heading',{name:'Privacy policy',exact:true}).waitFor();
  await page.getByRole('button',{name:'Change theme'}).click();
  assert.equal(await page.locator('html').getAttribute('data-legal-theme'),'dark');
  await page.reload();
  await page.locator('.legal-shell.dark').waitFor();
  for(const width of [320,360,390,412,768,1440]){
    await page.setViewportSize({width,height:830});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await page.goto(new URL('/legal/release-checklist',base).href);
  await page.getByRole('heading',{name:'Hujjat topilmadi'}).waitFor();
  await page.goto(new URL('/legal?lang=uz',base).href);
  await page.getByRole('link',{name:'@uzPixelForge'}).waitFor();
  assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex,nofollow');
  await context.close();
  console.log('PASS mobile privacy preferences, export, request and draft legal page (mocked Auth/RPC)');
} finally {
  await browser.close();
}

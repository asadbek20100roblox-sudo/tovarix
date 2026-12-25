import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { chromium, devices } from 'playwright';
import { createClient } from '@supabase/supabase-js';

const backend = 'https://zocckgjhgzaxzqoggjfe.supabase.co';
const web = 'https://tovarix-cloud.vercel.app/';
const control = 'https://tovarix-cloud-control.vercel.app/';
const key = process.env.TOVARIX_TVX_PUBLISHABLE_KEY;
if (!key || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) throw new Error('Tvx publishable key required');
const retailOnly = process.argv.includes('--retail-only');
const fixture = JSON.parse(await readFile(process.env.TOVARIX_TVX_FIXTURE, 'utf8'));
const roles = retailOnly ? ['owner', 'other'] : ['owner', 'other', 'control'];
const [owner, other, admin] = roles.map(role => {
  const account = fixture.find(entry => entry.role === role);
  const prefix = retailOnly ? 'tvx(?:070|082)' : 'tvx070';
  assert.ok(new RegExp('^' + prefix + '-' + role + '-[a-f0-9]{8}@example\\.test$').test(account?.email ?? ''), 'synthetic account required');
  assert.ok(account.password.length >= 25);
  return account;
});
const client = () => createClient(backend, key, { auth: { persistSession: false, autoRefreshToken: false } });
if (!retailOnly) assert.match(admin.alias ?? '', /^TVX070[A-F0-9]{8}$/);
function result(response, operation) {
  if (response.error) throw new Error(operation + ': ' + (response.error.code ?? response.error.status ?? 'request failed'));
  return response.data;
}
const call = async (db, name, args) => result(await db.rpc(name, args), name);
const signIn = async (db, { email, password }) =>
  result(await db.auth.signInWithPassword({ email, password }), 'Hosted sign-in');

function totp(secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const char of secret.toUpperCase().replace(/=+$/, '')) {
    const index = alphabet.indexOf(char);
    assert.ok(index >= 0);
    bits += index.toString(2).padStart(5, '0');
  }
  const binary = Buffer.from((bits.match(/.{8}/g) ?? []).map(byte => Number.parseInt(byte, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac('sha1', binary).update(step).digest();
  return String((hash.readUInt32BE(hash.at(-1) & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

const ownerClient = client(), otherClient = client(), adminClient = client();
const browser = await chromium.launch({ executablePath: process.env.TOVARIX_CHROMIUM || undefined, args: ['--no-sandbox'] });
try {
  const ownerIdentity = await signIn(ownerClient, owner);
  const otherIdentity = await signIn(otherClient, other);
  assert.ok(ownerIdentity.user.email_confirmed_at && otherIdentity.user.email_confirmed_at);
  const run = randomUUID().slice(0, 8);
  const shop = 'TVX synthetic ' + run;
  const open = (db, p_name) => call(db, 'onboard_business', {
    p_request: randomUUID(), p_name, p_store: 'Main', p_type: 'grocery',
    p_address: '', p_unit: 'piece', p_register: 'Cash',
  });
  const business = await open(ownerClient, shop);
  const otherBusiness = await open(otherClient, 'TVX isolated ' + run);
  const store = result(await ownerClient.from('stores').select('id').eq('business_id', business).single(), 'Read branch').id;
  const product = result(await ownerClient.from('products').insert({
    business_id: business, name: 'TVX test tea', barcode: 'TVX-' + run, price: 12500, cost: 5000,
  }).select('id').single(), 'Create product').id;
  const contact = result(await ownerClient.from('contacts').insert({
    business_id: business, name: 'TVX test buyer', kind: 'customer',
  }).select('id').single(), 'Create customer').id;
  const stock = async db => result(await db.from('stock').select('quantity')
    .eq('business_id', business).eq('store_id', store).eq('product_id', product), 'Read stock');
  await call(ownerClient, 'adjust_stock', { p_business: business, p_store: store, p_product: product, p_delta: 42, p_reason: 'Synthetic opening stock' });
  assert.equal(Number((await stock(ownerClient))[0].quantity), 42);
  assert.deepEqual(await stock(otherClient), []);
  assert.notEqual(business, otherBusiness);
  assert.equal((await otherClient.rpc('control_eligible')).data, false);
  assert.ok((await otherClient.rpc('control_platform', { p_area: 'overview' })).error);

  const exceptions = [];
  const assetResponses = [];
  async function openWeb() {
    const context = await browser.newContext({ ...devices['Pixel 7'] });
    const page = await context.newPage();
    page.on('pageerror', error => exceptions.push(error.name));
    page.on('response', response => {
      if (new URL(response.url()).pathname.startsWith('/assets/')) assetResponses.push(response);
    });
    assert.equal((await page.goto(web)).status(), 200);
    await page.getByRole('combobox', { name: 'Language' }).selectOption('en');
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(owner.email);
    await page.getByLabel('Password', { exact: true }).fill(owner.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('combobox', { name: 'Business', exact: true }).selectOption({ label: shop });
    return page;
  }
  const page = await openWeb();
  const checkout = target => target.locator('.bottom-navigation').getByRole('button', { name: 'Sales (Checkout)', exact: true }).click();
  await checkout(page);
  await page.getByRole('spinbutton', { name: 'Cash in drawer' }).fill('0');
  await page.getByRole('button', { name: 'Open shift', exact: true }).click();
  await page.getByRole('button', { name: 'Close shift', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Favorite product: TVX test tea', exact: true }).click();
  await page.getByRole('button', { name: 'Favorites', exact: true }).click();
  await page.getByRole('button', { name: '+TVX test tea', exact: true }).click();
  await page.getByRole('button', { name: 'Submit sale', exact: true }).click();
  await page.getByText('Sale confirmed by the server', { exact: true }).waitFor();
  await page.getByRole('heading', { name: 'Internal receipt' }).waitFor();
  assert.equal(Number((await stock(ownerClient))[0].quantity), 41);
  const sales = () => ownerClient.from('sales_access').select('id,total,cash,card,credit').eq('business_id', business);
  const persisted = result(await sales(), 'Read sales');
  assert.equal(persisted.length, 1);
  assert.equal(Number(persisted[0].total), 12500);
  assert.equal(Number(persisted[0].cash), 12500);
  await page.reload();
  await page.getByRole('combobox', { name: 'Business', exact: true }).selectOption({ label: shop });
  await checkout(page);
  assert.equal(await page.getByRole('button', { name: 'Favorite product: TVX test tea' }).getAttribute('aria-pressed'), 'true');
  const separate = await openWeb();
  await checkout(separate);
  await separate.getByText(/Stock 41/).filter({ visible: true }).waitFor();
  const fetched = await separate.evaluate(async ({ backend, key, business }) => {
    const tokens = JSON.parse(localStorage.getItem('sb-zocckgjhgzaxzqoggjfe-auth-token') || 'null');
    if (!tokens?.access_token) return [];
    const response = await fetch(backend + '/rest/v1/sales_access?select=id,total&business_id=eq.' + business,
      { headers: { apikey: key, Authorization: 'Bearer ' + tokens.access_token } });
    return response.ok ? response.json() : [];
  }, { backend, key, business });
  assert.equal(fetched[0]?.id, persisted[0].id);
  assert.deepEqual(exceptions, []);
  assert.ok(assetResponses.some(response => /\.css$/.test(response.url()) && response.ok()));
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  }
  console.log('PASS hosted mobile checkout, local favorite, stock 42 → 41, reload and fresh browser session');

  const credit = {
    p_business: business, p_store: store, p_request: randomUUID(), p_lines: [{ product_id: product, quantity: 1, expected_price: 12500 }],
    p_cash: 0, p_card: 0, p_discount: 0, p_expected: 12500, p_customer: contact, p_due: '2027-06-01',
  };
  const creditSale = await call(ownerClient, 'checkout_on_account', credit);
  assert.equal(await call(ownerClient, 'checkout_on_account', credit), creditSale);
  const ledger = () => call(ownerClient, 'debt_book', {
    p_business: business, p_kind: 'customer', p_search: '', p_status: 'all', p_sort: 'due', p_offset: 0,
    p_from: new Date(Date.now() - 86_400_000).toISOString().slice(0, 10),
    p_until: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
  });
  const debt = (await ledger()).rows.find(row => Number(row.balance) === 12500);
  assert.ok(debt);
  const repayment = { p_business: business, p_store: store, p_request: randomUUID(), p_debt: debt.id, p_amount: 1000, p_note: 'Synthetic payment', p_method: 'cash' };
  const paid = await call(ownerClient, 'repay_debt_at_store', repayment);
  assert.equal(await call(ownerClient, 'repay_debt_at_store', repayment), paid);
  assert.equal(Number((await ledger()).rows.find(row => row.id === debt.id).balance), 11500);
  assert.ok((await otherClient.rpc('repay_debt_at_store', { ...repayment, p_request: randomUUID() })).error);
  const reversal = { p_business: business, p_sale: creditSale, p_request: randomUUID(), p_reason: 'Synthetic reversal', p_method: 'cash' };
  assert.deepEqual(await call(ownerClient, 'return_credit_sale', reversal), await call(ownerClient, 'return_credit_sale', reversal));
  assert.equal(Number((await stock(ownerClient))[0].quantity), 41);
  assert.equal(Number((await ledger()).rows.find(row => row.id === debt.id).balance), 0);
  const shift = await call(ownerClient, 'change_shift', { p_business: business, p_store: store, p_cash: 12500, p_close: true });
  const drawer = result(await ownerClient.from('shifts').select('expected_cash,cash_variance').eq('id', shift).single(), 'Read drawer reconciliation');
  assert.equal(Number(drawer.expected_cash), 12500);
  assert.equal(Number(drawer.cash_variance), 0);
  assert.deepEqual(await stock(otherClient), []);
  assert.deepEqual(result(await otherClient.from('sales_access').select('id').eq('business_id', business), 'Tenant sales isolation'), []);
  console.log('PASS hosted credit checkout, repayment and return replays, shift closure, tenant isolation');

  if (!retailOnly) {
    const controlPage = await browser.newPage({ ...devices['Pixel 7'] });
    assert.equal((await controlPage.goto(control)).status(), 200);
    await controlPage.getByRole('combobox', { name: 'Language' }).selectOption('en');
    await controlPage.getByRole('heading', { name: 'Administrator sign-in' }).waitFor();
    const edge = await fetch(backend + '/functions/v1/control-login', {
      method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json', Origin: new URL(control).origin },
      body: JSON.stringify({ login: admin.alias, password: admin.password }),
    });
    assert.equal(edge.status, 200, 'CONTROL alias authentication');
    const { access_token, refresh_token } = await edge.json();
    result(await adminClient.auth.setSession({ access_token, refresh_token }), 'Setup synthetic CONTROL session');
    assert.equal(await call(adminClient, 'control_eligible'), true);
    assert.ok((await adminClient.rpc('control_platform', { p_area: 'overview' })).error, 'AAL1 must be denied');
    const enrollment = result(await adminClient.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Synthetic launch ' + run }), 'TOTP enrollment');
    result(await adminClient.auth.mfa.challengeAndVerify({ factorId: enrollment.id, code: totp(enrollment.totp.secret) }), 'TOTP challenge');
    assert.equal(result(await adminClient.auth.mfa.getAuthenticatorAssuranceLevel(), 'AAL2').currentLevel, 'aal2');
    assert.ok(await call(adminClient, 'control_platform', { p_area: 'dashboard' }));
    console.log('PASS hosted CONTROL page, alias login, AAL1 denial, TOTP AAL2 access, ordinary user denial');
  }
} finally {
  await browser.close();
  await Promise.allSettled([ownerClient, otherClient, adminClient].map(db => db.auth.signOut({ scope: 'local' })));
}

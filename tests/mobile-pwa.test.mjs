import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { clearAccountCache } from '../src/account-cache.ts';
import config from '../vite.config.ts';

test('account change clears disposable snapshots but preserves unresolved financial intents', () => {
  const values = new Map([
    ['tovarix.cache.owner.business', 'catalog'],
    ['tovarix.checkout-access.owner.business', 'true'],
    ['tovarix.outbox.owner.business.store', 'pending'],
    ['tovarix.cache.other.business', 'other catalog'],
  ]);
  const storage = {
    get length() { return values.size; },
    key(index) { return [...values.keys()][index] ?? null; },
    removeItem(key) { values.delete(key); },
  };
  clearAccountCache(storage, 'owner');
  assert.deepEqual([...values.keys()], ['tovarix.outbox.owner.business.store','tovarix.cache.other.business']);
});

test('generated PWA worker accepts explicit updates and never intercepts private API requests', () => {
  let source = '';
  const plugin = config.plugins?.[0];
  assert.ok(plugin && typeof plugin === 'object' && 'generateBundle' in plugin);
  plugin.generateBundle.call({ emitFile(asset) { source = String(asset.source); } }, {}, {
    'assets/index.js': { type: 'chunk' },
  });
  assert.ok(source);
  const handlers = new Map();
  let skipped = 0;
  const worker = { addEventListener(name, handler) { handlers.set(name, handler); }, skipWaiting() { skipped++; }, clients: { claim() {} } };
  new Function('self','caches','location','fetch',source)(worker, {}, { origin:'https://example.test' }, () => {});
  handlers.get('message')({data:{type:'SKIP_WAITING'}});
  assert.equal(skipped,1);
  for (const path of ['/auth/v1/user','/rest/v1/sales','/functions/v1/tovarix-ai']) {
    let intercepted = false;
    handlers.get('fetch')({request:new Request('https://example.test'+path),respondWith(){intercepted=true;}});
    assert.equal(intercepted,false,path);
  }
  let intercepted = false;
  handlers.get('fetch')({request:new Request('https://example.test/assets/index.js',{
    headers:{Authorization:'Bearer synthetic-token'},
  }),respondWith(){intercepted=true;}});
  assert.equal(intercepted,false);
  assert.equal(readFileSync('public/manifest.webmanifest','utf8').includes('"display": "standalone"'),true);
});

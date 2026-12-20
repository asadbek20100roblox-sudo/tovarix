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
  const plugin = config.plugins?.find(item => item?.name === 'tovarix-offline-shell');
  assert.ok(plugin && typeof plugin === 'object' && 'generateBundle' in plugin);
  plugin.generateBundle.call({ emitFile(asset) { source = String(asset.source); } }, {}, {
    'assets/index.js': { type: 'chunk' },
  });
  assert.match(source, /const assets = \[[^\n]*"\/legal-center\.html"/);
  const handlers = new Map();
  let skipped = 0;
  const worker = { addEventListener(name, handler) { handlers.set(name, handler); }, skipWaiting() { skipped++; }, clients: { claim() {} } };
  new Function('self','caches','location','fetch',source)(worker, {}, { origin:'https://example.test' }, () => {});
  handlers.get('message')({data:{type:'SKIP_WAITING'}});
  assert.equal(skipped,1);
  for (const path of ['/tovarix-config.json?token=synthetic','/manifest.webmanifest?code=synthetic','/auth/v1/user','/rest/v1/sales','/functions/v1/tovarix-ai']) {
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

test('CONTROL never intercepts private routes and offline fallback contains no account data',async()=>{
  const events=new Map();
  const worker={location:{origin:'https://admin.test'},addEventListener:(key,fn)=>events.set(key,fn)};
  new Function('self','fetch',readFileSync('control-public/control-sw.js','utf8'))(worker,async()=>{throw Error('offline')});
  const navigate=async path=>{
    let result;
    events.get('fetch')({request:{method:'GET',mode:'navigate',url:worker.location.origin+path,headers:new Headers()},respondWith:r=>{result=r;}});
    return result;
  };
  for(const path of ['/api/control-device','/auth/v1/user','/rest/v1/stores'])assert.equal(await navigate(path),undefined);
  const fallback=await navigate('/?code=synthetic');
  assert.equal(fallback.status,503);
  assert.equal(fallback.headers.get('cache-control'),'no-store');
  assert.doesNotMatch(await fallback.text(),/synthetic/);
});

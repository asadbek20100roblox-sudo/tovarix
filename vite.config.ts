import { brandAssets } from './brand-assets.ts';
import { defineConfig, type Connect } from 'vite';

const legalRoutes: Connect.NextHandleFunction = (req,_res,next) => {
  if (/^\/legal(?:\/[^/?]*)?\/?(?:\?|$)/.test(req.url??'')) req.url='/legal-center.html';
  next();
};
const brand = brandAssets(false);
export default defineConfig({
  build: {rollupOptions:{input:{index:'index.html',legal:'legal-center.html'}}},
  plugins: [{
    name:'legal-routes',
    configureServer(server){server.middlewares.use(legalRoutes)},
    configurePreviewServer(server){server.middlewares.use(legalRoutes)},
  }, {
    name: 'tovarix-offline-shell',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle);
      const version = assets.filter(name => name.startsWith('assets/')).sort().join('-');
      // Optional 3D renderer is loaded only when a model detail opens; don't
      // download the WebGL bundle during offline shell installation.
      const offlineAssets = assets.filter(name=>!/^assets\/(?:ProductModelPanel|model-viewer|three[.-])/.test(name));
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `
          const namespace = 'tovarix-shell-';
          const cache = namespace + 'v4-${brand.revision}-' + ${JSON.stringify(version)};
          const assets = ${JSON.stringify(['/', '/legal-center.html', ...brand.urls, ...offlineAssets.map(name => '/' + name)])};
          self.addEventListener('install', event => event.waitUntil(caches.open(cache).then(store => store.addAll(assets))));
          self.addEventListener('message', event => {
            if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
          });
          self.addEventListener('activate', event => event.waitUntil((async () => {
            const keys = await caches.keys();
            // Other tabs can still run the preceding entry point after a user accepts
            // an update here. Keep exactly one previous public static shell so that
            // delayed imports from those tabs don't fail when the new worker claims them.
            const previous = keys.filter(key => key.startsWith(namespace) && key !== cache);
            await Promise.all(previous.slice(0, -1).map(key => caches.delete(key)));
            await self.clients.claim();
          })()));
          self.addEventListener('fetch', event => {
            const url = new URL(event.request.url);
            if (url.origin !== location.origin || event.request.method !== 'GET') return;
            if (event.request.headers.has('Authorization') || /^\\/(?:rest|auth|functions)\\/v1\\//.test(url.pathname)) return;
            if (url.pathname === '/tovarix-config.json' || url.pathname === '/manifest.webmanifest') {
              if (url.search) return;
              event.respondWith(fetch(event.request).then(async response => {
                if (response.ok && !response.redirected && !/private|no-store/i.test(response.headers.get('Cache-Control') || '') &&
                    /application\\/(manifest\\+)?json/i.test(response.headers.get('Content-Type') || '')) {
                  const copy = response.clone();
                  await caches.open(cache).then(store => store.put(url.pathname, copy)).catch(() => {});
                }
                return response;
              }).catch(() => caches.open(cache).then(store => store.match(url.pathname, { ignoreVary: true }))));
            } else if (event.request.mode === 'navigate') {
              event.respondWith(fetch(event.request).catch(() => caches.open(cache).then(store => store.match(/^\\/legal(?:[/-]|$)/.test(url.pathname) ? '/legal-center.html' : '/', { ignoreVary: true }))));
            } else if (assets.includes(url.pathname + url.search)) {
              event.respondWith(caches.open(cache).then(store => store.match(url.pathname + url.search, { ignoreVary: true })).then(res => res || fetch(event.request)));
            } else if (!url.search && /^\\/assets\\/[a-zA-Z0-9_.-]+-[a-zA-Z0-9_-]{8,}\\.(?:js|css)$/.test(url.pathname)) {
              // Only immutable, fingerprinted public JS/CSS: never API, HTML,
              // credentials, query strings, or arbitrary user data.
              event.respondWith((async () => {
                const previous = (await caches.keys()).filter(key => key.startsWith(namespace) && key !== cache).at(-1);
                if (previous) {
                  const result = await (await caches.open(previous)).match(url.pathname, {ignoreVary:true});
                  if (result) return result;
                }
                return fetch(event.request);
              })());
            }
          });
        `,
      });
    },
  },brand.plugin],
});

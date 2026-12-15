// The administrative origin has no offline app shell. Never store API or HTML responses.
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const r = event.request;
  const url = new URL(r.url);
  if (r.method !== 'GET' || r.mode !== 'navigate' || url.origin !== self.location.origin ||
      !['/', '/control.html'].includes(url.pathname) || r.headers.has('authorization')) return;
  event.respondWith(fetch(r, {cache:'no-store'}).catch(() => new Response(
    '<!doctype html><html lang="uz"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TOVARIX CONTROL</title><body><h1>TOVARIX CONTROL</h1><p>Internetga ulanib qayta urinib ko‘ring.</p><p lang="ru">Проверьте подключение к интернету и обновите страницу.</p><p lang="en">Reconnect and reload this page.</p><a href="/">Qayta urinish · Повторить · Retry</a></body></html>',
    {status:503, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'",'X-Robots-Tag':'noindex, nofollow'}}
  )));
});

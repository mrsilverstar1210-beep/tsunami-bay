const CACHE = 'tsg-v16';
const SHELL = ['./', 'index.html', 'style.css', 'themes.css', 'app.js', 'config.js', 'manifest.webmanifest',
  'icons/icon-192x192.png', 'icons/emblem.png', 'icons/wordmark.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/share')) { e.respondWith(takeShare(e.request)); return; }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Shell: network first so updates arrive at once; cache when offline
  e.respondWith(fetch(e.request.mode === 'navigate' ? e.request : new Request(e.request, { cache: 'no-cache' })).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});

async function takeShare(req) {
  try {
    const fd = await req.formData(); const c = await caches.open('tsg-share');
    for (const k of await c.keys()) await c.delete(k);
    const text = [fd.get('title'), fd.get('text'), fd.get('url')].filter(Boolean).join('\n');
    if (text) await c.put(new Request('./__text'), new Response(text));
    let i = 0;
    for (const f of fd.getAll('files')) {
      if (!f || !f.size) continue;
      await c.put(new Request(`./__f${i++}`), new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'fayl') } }));
    }
  } catch (err) { /* ignore */ }
  return Response.redirect(new URL('./?share=1', self.registration.scope).href, 303);
}
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data && e.data.text() }; }
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const isIos = /iPhone|iPad|iPod/.test(self.navigator.userAgent);
    // iOS revokes push access when a push shows nothing, so only other platforms skip it while the app is in front
    if (!isIos && wins.some((w) => w.visibilityState === 'visible' && w.focused)) return;
    if (self.navigator.setAppBadge && d.badge) self.navigator.setAppBadge(d.badge).catch(() => {});
    await self.registration.showNotification(d.title || 'TsunamiGram', {
      body: d.body || 'Yangi xabar', icon: 'icons/icon-192x192.png', badge: 'icons/favicon-64.png',
      tag: d.kind === 'call' ? 'call-' + d.call : (d.secret ? 'tsg-s' : (d.chat || 'tsg')), renotify: true, data: { chat: d.chat, call: d.call },
      requireInteraction: d.kind === 'call', vibrate: d.kind === 'call' ? [400, 200, 400, 200, 400, 200, 400] : undefined,
    });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const dd = e.notification.data || {};
  const url = new URL(dd.call ? './?call=' + encodeURIComponent(dd.call) : './?chat=' + encodeURIComponent(dd.chat || ''), self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) { if ('focus' in w) { w.postMessage(dd.call ? { openCall: dd.call } : { openChat: dd.chat }); return w.focus(); } }
    return self.clients.openWindow(url);
  })());
});

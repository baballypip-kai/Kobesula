// 成語島冒險（兒童版）離線快取：先抓最新版，沒網路時才用快取。只管 /kids/ 底下的頁面。
const CACHE = 'kids-v1';
const SHELL = ['./', 'index.html', 'css/kids.css', 'js/kids.js', 'data/stories.json', 'manifest.webmanifest', 'icon.svg',
  '../js/zhuyin.js', '../data/idioms.json', '../data/zhuyin.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // 只清掉兒童版自己的舊快取，不動舊版的
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('kids-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }))
  );
});

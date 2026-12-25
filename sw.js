// Service worker: mở app khi mất mạng. Ưu tiên bản mới từ mạng, lỗi mạng thì dùng bản đã lưu. Không bao giờ lưu /api.
const C = 'toeic7-v3';
const CORE = ['./', 'index.html', 'style.css', 'app.js', 'data.js', 'data-more.js', 'data-notes.js', 'data-vc-prep.js', 'data-vc-word.js', 'data-vc-gram.js', 'data-vc-short.js', 'manifest.webmanifest', 'icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
});

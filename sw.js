// オフライン対応：アプリのファイルを端末に保存し、通信がなくても動くようにする
// ファイルを更新したら CACHE の番号を上げる
const CACHE = 'gymlog-v0.6.0';
const fresh = () => ASSETS.map((u) => new Request(u, { cache: 'reload' })); // ブラウザ側の古い控えを使わずに取り直す
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './data.js',
  './logic.js',
  './figs.js',
  './views.js',
  './app.js',
  './manifest.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(fresh())));
});

// 新しい版への切り替えは、アプリを開いた直後に app.js から頼まれた時だけ行う
self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting(); });

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gymlog-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 保存済みのファイルを返す。更新は CACHE の番号を上げた時に、全ファイルまとめて入れ替える
// （1つずつ更新すると、新旧のファイルが混ざって動かなくなることがあるため）
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const key = req.mode === 'navigate' ? './index.html' : req;
      const cached = await cache.match(key, { ignoreSearch: true });
      if (cached) return cached;
      // 同じ公開先の別アプリにキャッシュを消された時は、全ファイルを入れ直す。一覧にないファイル（favicon.ico など）では行わない
      const url = req.url.split(/[?#]/)[0];
      if (req.mode === 'navigate' || ASSETS.some((a) => new URL(a, self.registration.scope).href === url)) e.waitUntil(cache.addAll(fresh()).catch(() => {}));
      return fetch(req);
    })
  );
});

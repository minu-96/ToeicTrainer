// 앱 파일을 바꾸면 이 버전을 올려야 휴대폰에서 새 버전으로 바뀐다.
const CACHE = 'toeic-trainer-v23';

const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/storage.js',
  './js/srs.js',
  './js/tts.js',
  './js/quiz.js',
  './js/session.js',
  './js/vocab.js',
  './js/stats.js',
  './js/charts.js',
  './js/engine.js',
  './js/omr.js',
  './fonts/exam-serif.woff2',
  './data/words-basic.json',
  './data/words-mid.json',
  './data/words-adv.json',
  './data/vocab-questions.json',
  './data/grammar-questions.json',
  './data/grammar-concepts.json',
  './data/part6.json',
  './data/part7.json',
  './data/listening.json',
  './js/listening.js',
  './js/plan.js',
  './js/analysis.js',
  './js/report.js',
  './data/exam-dates.json',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// 캐시를 먼저 보여주고, 뒤에서 네트워크로 갱신 (오프라인에서도 열림)
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});

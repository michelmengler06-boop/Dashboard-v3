const CACHE = 'life-os-v3-' + '__BUILD__'.replace('__BUILD__', '20260512b');
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './icon.svg',
  './js/utils.js',
  './js/state.js',
  './js/confetti.js',
  './js/onboarding.js',
  './js/system.js',
  './js/gestures.js',
  './js/goals.js',
  './js/character.js',
  './js/score.js',
  './js/hero.js',
  './js/agenda.js',
  './js/studio.js',
  './js/workout.js',
  './js/habits.js',
  './js/vita.js',
  './js/stats.js',
  './js/backup.js',
  './js/app.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // network-first per HTML/CSS/JS (così gli update arrivano subito); cache-first per il resto
  const url = new URL(e.request.url);
  const isAppShell = ASSETS.some(a => url.pathname.endsWith(a.replace('./', '/')) || url.pathname.endsWith(a.slice(2)));
  if (isAppShell) {
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'skip-waiting') self.skipWaiting();
});

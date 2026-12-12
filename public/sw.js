const CACHE_NAME = 'police-kallan-v1';

const PRECACHE_URLS = [
  '/',
  '/play',
  '/play/single',
  '/play/local',
  '/play/mixed',
  '/game',
  '/results',
  '/characters',
  '/rules',
  '/history',
  '/statistics',
  '/leaderboard',
  '/achievements',
  '/settings',
  '/about',
  '/privacy',
  '/offline',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/characters/king.svg',
  '/characters/queen.svg',
  '/characters/minister.svg',
  '/characters/commander.svg',
  '/characters/soldier.svg',
  '/characters/merchant.svg',
  '/characters/police.svg',
  '/characters/thief.svg',
  '/sounds/shuffle.wav',
  '/sounds/unfold.wav',
  '/sounds/click.wav',
  '/sounds/select.wav',
  '/sounds/police.wav',
  '/sounds/confirm.wav',
  '/sounds/caught.wav',
  '/sounds/escaped.wav',
  '/sounds/score.wav',
  '/sounds/victory.wav'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const offlineFallback = await caches.match('/offline');
          return offlineFallback || Response.error();
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => Response.error());
    })
  );
});

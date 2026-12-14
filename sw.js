/* Service Worker — نظام إدارة المخازن | ALJASSAR KSA
   يخزّن واجهة البرنامج (index.html و style.css و script.js والشعار)
   على الجهاز، فيفتح البرنامج من الشاشة الرئيسية على الآيفون حتى بدون إنترنت.
   بيانات الجرد نفسها لا تُخزَّن هنا أبداً: تبقى في Supabase وتُجلب من الشبكة دائماً.
*/
'use strict';

const CACHE_NAME = 'aljassar-wms-v10';
const SHELL_FILES = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './manifest.json',
  './logo.png',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // بيانات Supabase وملفات CDN: من الشبكة دائماً، ولا تُحفظ في الكاش.
  if (url.hostname.indexOf('supabase.co') !== -1 || url.hostname.indexOf('jsdelivr.net') !== -1) {
    event.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }

  // ملفات البرنامج نفسها (نفس المصدر): من الكاش أولاً، ثم الشبكة وتحديث الكاش.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
  }
});

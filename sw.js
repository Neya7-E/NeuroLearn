/* NeuroLearn service worker: offline app shell + runtime cache for fonts and libraries. */
const VERSION = "neurolearn-v7";
const SHELL = [
  "./", "index.html", "manifest.webmanifest", "icons/icon.svg", "css/app.css",
  "js/data.js", "js/store.js", "js/core.js", "js/i18n.js", "js/ai.js", "js/app.js",
  "js/views/dashboard.js", "js/views/tutor.js", "js/views/library.js", "js/views/universe.js", "js/views/twin.js",
  "js/views/planner.js", "js/views/focus.js", "js/views/exams.js", "js/views/memory.js", "js/views/reverse.js",
  "js/views/mistakes.js", "js/views/settings.js", "js/views/groups.js", "js/views/account.js",
  "js/firebase-config.js", "js/firebase.js", "js/cloud.js", "js/groups.js", "js/account.js", "js/fun.js", "js/views/challenges.js",
];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.hostname === "api.anthropic.com") return; // never cache AI calls
  const cacheable = url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net|esm\.sh/.test(url.hostname);
  if (!cacheable) return;
  // stale-while-revalidate
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(e.request, { ignoreSearch: url.origin === location.origin });
    const net = fetch(e.request).then((res) => { if (res.ok || res.type === "opaque") cache.put(e.request, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});

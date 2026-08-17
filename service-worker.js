/* ============================================================
   Reclaim Earth – Service Worker
   Cached alle Spieldateien, damit die App auch offline startet
   (nötig, damit "Zum Startbildschirm hinzufügen" wie eine echte
   App funktioniert statt nur ein Browser-Lesezeichen zu sein).
   ============================================================ */

const CACHE_NAME = "reclaim-earth-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./js/data.js",
  "./js/game.js",
  "./js/ui.js",
  "./js/main.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./assets/map-weltkarte.svg",
  "./assets/icons/building-01-kehrmaschine.svg",
  "./assets/icons/building-02-recyclinghof.svg",
  "./assets/icons/building-03-muellsortieranlage.svg",
  "./assets/icons/building-04-fabrik-filteranlage.svg",
  "./assets/icons/building-05-aufforstungsdrohnen.svg",
  "./assets/icons/building-06-ocean-cleanup.svg",
  "./assets/icons/building-07-co2-absorption.svg",
  "./assets/icons/building-08-satelliten-muellsammler.svg",
  "./assets/icons/generator-01-kohle.svg",
  "./assets/icons/generator-02-not-atom.svg",
  "./assets/icons/generator-03-solar.svg",
  "./assets/icons/generator-04-wind.svg",
  "./assets/icons/generator-05-wasserkraft.svg",
  "./assets/icons/generator-06-geothermie.svg",
  "./assets/icons/generator-07-fusionsreaktor.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Cache-first, mit Netzwerk-Fallback (und Netzwerk-Ergebnis wird nachträglich gecacht)
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return response;
        })
        .catch(() => cached);
    })
  );
});

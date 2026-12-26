const revision = 'ccf9948f5a87ebbe';
const files = [
  "index.html",
  "manifest.webmanifest",
  "game.js",
  "city-map.js",
  "city-frames.js",
  "town.js",
  "style.css",
  "progress.js",
  "post.js",
  "post.css",
  "assets/world.js",
  "assets/world.txt",
  "vendor/three.min.js",
  "vendor/three-LICENSE.txt",
  "vendor/jersey-LICENSE.txt",
  "assets/jersey.woff2",
  "wrap-run.js",
  "wrap-view.js",
  "wrap.js",
  "wrap.css",
  "ski-run.js",
  "ski-view.js",
  "ski.js",
  "golf-run.js",
  "golf-view.js",
  "golf.js",
  "golf.css",
  "chop-run.js",
  "chop-view.js",
  "chop.js",
  "chop.css",
  "fire-run.js",
  "fire-view.js",
  "fire.js",
  "fire.css",
  "assets/roadster.png",
  "assets/cruiser.png",
  "assets/city-homes.png",
  "assets/city-shops-a.png",
  "assets/city-shops-b.png",
  "assets/city-extras.png",
  "assets/icon-180.png",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/palm-springs.png",
  "assets/players.png",
  "assets/props.png",
  "assets/buildings.png",
  "assets/south.png",
  "assets/wrap-sprites.png",
  "assets/ski-sprites.png",
  "assets/ski-sunset.png",
  "assets/ski-tricks.png",
  "assets/chop-kallie.png",
  "assets/chop-sprites.png",
  "assets/rooftops.png",
  "assets/fire-sprites.png",
  "assets/fire-steve-gemini.png",
  "assets/fire-extras.png",
  "assets/fire-parcel.png",
  "assets/fire-climb.png",
  "assets/fire-landing.png"
];
// build-pages.cjs supplies files and revision. Other projects share this Pages origin.
const scope = self.registration.scope;
const prefix = 'cuter-than-christmas:' + scope + ':';
const cacheName = prefix + revision;
const urls = files.map(file => new URL(file, scope).href);
const index = new URL('index.html', scope).href;

// Activate only after the entire release is available. Each page reloads at the cast.
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // Keep older CDN copies of the controls and HTML out of the new cache.
    await cache.addAll(urls.map(url => new Request(
      /\.(html|js|css)$/.test(url) ? url + '?v=' + revision : url, { cache: 'no-cache' }
    )));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // Deep links such as ?ski use the same HTML and keep their query in the address bar.
  if (event.request.mode === 'navigate') url.search = '';
  const key = url.href === scope ? index : url.href;
  if (!urls.includes(key)) return;
  event.respondWith(caches.open(cacheName).then(cache => cache.match(key, { ignoreSearch: true }))
    .then(hit => hit || fetch(event.request)));
});

const cachePrefix = "finovix-app-";
const appCache = cachePrefix + "v7";
const shell = [
  "index.html",
  "login.html",
  "css/login.css",
  "js/login.js",
  "js/login-theme.js",
  "js/auth-guard.js",
  "manifest.webmanifest",
  "assets/icons/logo.svg",
  "assets/icons/finovix-192.png",
  "assets/icons/finovix-512.png",
  "css/global.css",
  "css/themes.css",
  "css/components.css",
  "css/dashboard.css",
  "css/responsive.css",
  "css/reference-layout.css",
  "js/chart.umd.js",
  "js/utils.js",
  "js/router.js",
  "js/analytics.js",
  "js/charts.js",
  "js/forecast.js",
  "js/storage.js",
  "js/transactions.js",
  "js/budgets.js",
  "js/savings.js",
  "js/investments.js",
  "js/copilot-language.js",
  "js/ai-engine.js",
  "js/pwa.js",
  "js/app.js",
].map((path) => new URL(path, self.registration.scope).href);
const shellUrls = new Set(shell);
const indexUrl = new URL("index.html", self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(appCache).then((cache) =>
    cache.addAll(shell.map((url) => new Request(url, { cache: "reload" }))),
  ));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(cachePrefix) && name !== appCache)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  url.search = "";
  const cacheUrl = request.mode === "navigate" && url.href === self.registration.scope
    ? indexUrl
    : url.href;
  if (!shellUrls.has(cacheUrl)) return;
  event.respondWith((async () => {
    const cache = await caches.open(appCache);
    return (await cache.match(cacheUrl)) || fetch(request);
  })());
});

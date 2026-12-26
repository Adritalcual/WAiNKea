// WiNKea v8.26: icono de garaje en la barra inferior (arranque rápido de v8.24).
// Antes era "red primero" sin caché HTTP: cada apertura esperaba a
// descargar todo el index.html antes de pintar (pantalla del logo varios
// segundos con mala cobertura). Ahora se sirve la copia guardada al
// instante y se actualiza en segundo plano; al publicar una versión nueva
// cambia CACHE_NAME, el service worker nuevo precarga el index nuevo al
// instalarse y la página se recarga una vez al tomar el control, así que
// las actualizaciones siguen llegando al cerrar y abrir. La copia
// guardada también sirve sin conexión.
const CACHE_NAME = "winkea-v826";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(["./", "./index.html"]))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const network = fetch(event.request, { cache: "reload" })
    .then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return response;
    });

  event.respondWith(
    caches.match(event.request).then((hit) => {
      if (hit) {
        // Copia al instante; la red actualiza la caché para la próxima vez.
        event.waitUntil(network.catch(() => {}));
        return hit;
      }
      return network.catch(() =>
        caches.match("./index.html").then((fallback) => fallback || Response.error())
      );
    })
  );
});

/* Service worker: tiene l'app in cache così funziona anche senza rete. */
const CACHE = "produzioni-202612021956";

const FILE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

/* Scarica i file uno per uno: se uno fallisce gli altri restano validi. */
async function precarica() {
  const c = await caches.open(CACHE);
  await Promise.allSettled(FILE.map(async (u) => {
    try {
      const r = await fetch(u, { cache: "reload" });
      if (r && r.ok) await c.put(u, r.clone());
    } catch (e) { /* riproverà al prossimo avvio */ }
  }));
}

self.addEventListener("install", (e) => {
  e.waitUntil(precarica().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => precarica())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== location.origin) return;

  e.respondWith(
    fetch(req)
      .then((res) => {
        // salva in cache solo risposte valide: mai una pagina di errore
        if (res && res.ok) {
          const copia = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copia)).catch(() => {});
          return res;
        }
        return fromCache(req).then((r) => r || res);
      })
      .catch(() => fromCache(req).then((r) => r || Response.error()))
  );
});

function fromCache(req) {
  return caches.match(req, { ignoreSearch: true })
    .then((r) => r || caches.match("./index.html"));
}

// Yocupo: guarda la página en el celular para que abra aunque no haya datos.
const CACHE = 'vj-v17';
const BASE = ['./', 'index.html', 'aviso.html', 'manifest.json', 'rubik-vj.woff2', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'portada/hamburguesa.webp', 'portada/sushi.webp', 'portada/tacos.webp'];
// Versiones viejas: sus páginas no se actualizan solas, así que al cambiar a esta se recargan una vez.
const VIEJAS = ['vj-v1', 'vj-v2', 'vj-v3', 'vj-v4', 'vj-v5'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' }))))   // copias recién bajadas, no las del navegador
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    const recargar = ks.some(k => VIEJAS.includes(k));
    await Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
    if (recargar) {
      const cs = await self.clients.matchAll({ type: 'window' });
      // Sin esperar: la recarga necesita que esta versión ya esté activa.
      cs.forEach(c => c.navigate(c.url).catch(() => {}));
    }
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;   // la hoja de Google y las letras van directo
  if (u.pathname.endsWith('version.json')) return;                  // siempre se pregunta a internet
  if (r.mode === 'navigate' || /(\.html|\/)$/.test(u.pathname)) { e.respondWith(primeroRed(e, r, u)); return; }
  // Fotos e íconos: primero la copia guardada; por detrás se baja la nueva.
  const red = fetch(r).then(res => guardar(r, res));
  e.respondWith(caches.match(r).then(c => c || red));
  e.waitUntil(red.catch(() => {}));
});

function guardar(r, res) {
  if (!res.ok) return res;
  const cp = res.clone();
  return caches.open(CACHE).then(c => c.put(r, cp)).then(() => res, () => res);
}

// Páginas: intenta la red, pero si tarda más de 4 segundos o no hay señal, abre la copia guardada.
// Aunque se muestre la copia, la página nueva se termina de bajar y queda lista para la próxima vez.
function primeroRed(e, r, u) {
  const copia = () => caches.match(r, { ignoreSearch: true })
    .then(c => c || (u.pathname === '/' || u.pathname.endsWith('/index.html') ? caches.match('index.html') : null));
  const red = fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => guardar(r, res));   // no usa la copia vieja del navegador
  e.waitUntil(red.catch(() => {}));
  return new Promise(resolve => {
    let listo = false;
    const fin = res => { if (!listo && res) { listo = true; resolve(res); } };
    const t = setTimeout(() => copia().then(fin), 4000);
    red.then(res => { clearTimeout(t); fin(res); })
      .catch(() => { clearTimeout(t); copia().then(c => fin(c || Response.error())); });
  });
}

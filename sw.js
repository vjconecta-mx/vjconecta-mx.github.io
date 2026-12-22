// VJ Conecta: guarda la página en el celular para que abra aunque no haya datos.
const CACHE = 'vj-v5';
const BASE = ['./', 'index.html', 'aviso.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;   // la hoja de Google y las letras van directo
  if (u.pathname.endsWith('version.json')) return;                  // siempre se pregunta a internet
  if (r.mode === 'navigate' || /(\.html|\/)$/.test(u.pathname)) { e.respondWith(primeroRed(r, u)); return; }
  e.respondWith(caches.match(r).then(c => {
    const red = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(cc => cc.put(r, cp)); } return res; });
    return c || red;
  }));
});

// Páginas: intenta la red, pero si tarda más de 4 segundos o no hay señal, abre la copia guardada.
function primeroRed(r, u) {
  const copia = () => caches.match(r, { ignoreSearch: true })
    .then(c => c || (u.pathname === '/' || u.pathname.endsWith('/index.html') ? caches.match('index.html') : null));
  return new Promise(resolve => {
    let listo = false;
    const fin = res => { if (!listo && res) { listo = true; resolve(res); } };
    const t = setTimeout(() => copia().then(fin), 4000);
    fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {   // no usa la copia vieja del navegador
      clearTimeout(t);
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
      fin(res);
    }).catch(() => {
      clearTimeout(t);
      copia().then(c => fin(c || Response.error()));
    });
  });
}

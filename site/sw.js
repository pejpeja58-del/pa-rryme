// Kur ndalet rryma, shpesh ndalet edhe interneti. Ky skedar e mban në telefon faqen që u hap herën e fundit, që të hapet
// edhe atëherë. Kur ka internet, vlejnë gjithmonë të dhënat e reja. Provohet te sw.test.js.

const KUJTESA = 'pa-rryme-1';
const PRITJA = 4000; // pas kaq milisekondash, te interneti i dobët del faqja e ruajtur

/** Adresa pa pjesën pas #. "/" dhe "/index.html" janë e njëjta faqe. */
function adresa(k) {
  const u = new URL(k.url ?? k);
  return u.origin + u.pathname.replace(/\/$/, '/index.html') + u.search;
}

async function ngaRrjeti(k, a) {
  const p = await fetch(k);
  if (p.ok && p.type === 'basic') await (await caches.open(KUJTESA)).put(a, p.clone()).catch(() => {});
  return p;
}

/** Skedari me version nuk ndryshon kurrë, prandaj merret nga telefoni. Çdo gjë tjetër merret nga rrjeti. */
async function pergjigju(e, a) {
  const c = await caches.open(KUJTESA);
  const meVersion = /\?v=|\/shkronjat\//.test(a);
  const kemi = meVersion && (await c.match(a));
  if (kemi) return kemi;
  const rrjeti = ngaRrjeti(e.request, a);
  e.waitUntil(rrjeti.catch(() => {})); // edhe kur del faqja e ruajtur, e reja merret për herën tjetër
  // Pa internet vlejnë edhe të dhënat e një versioni më të vjetër, por jo kodi, sepse nuk do të shkonte me këtë faqe.
  const eRuajtur = () => c.match(a, { ignoreSearch: !/\.js\?/.test(a) });
  try {
    if (meVersion) return await rrjeti;
    return (await Promise.race([rrjeti, new Promise((po) => setTimeout(po, PRITJA)).then(eRuajtur)])) ?? (await rrjeti);
  } catch {
    return (await eRuajtur()) ?? Response.error();
  }
}

// Shkarkimet janë të mëdha. te-dhenat.json i ka të njëjtat të dhëna si vetë faqja, dhe kur nuk vjen, faqja e di që s'ka internet.
const ruhet = (a) => a.startsWith(self.location.origin) && !/\/shkarko\/|\/te-dhenat\.json/.test(a);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  const pastro = async () => {
    // Te e njëjta adresë mund të ketë edhe projekte të tjera. Ato kanë kujtesën e vet.
    for (const emri of await caches.keys()) if (emri.startsWith('pa-rryme-') && emri !== KUJTESA) await caches.delete(emri);
    await self.clients.claim();
  };
  e.waitUntil(pastro());
});
self.addEventListener('fetch', (e) => {
  const a = adresa(e.request);
  if (e.request.method === 'GET' && ruhet(a)) e.respondWith(pergjigju(e, a));
});
// Faqja e thotë vetë çka ka marrë, sepse herën e parë hapet para këtij skedari. Kur ajo po punon me një version, të vjetrit nuk
// duhen më.
self.addEventListener('message', (e) => {
  const ruajKete = async (a) => {
    const c = await caches.open(KUJTESA);
    if (!(await c.match(a))) await ngaRrjeti(a, a).catch(() => {});
    if (a.includes('?v=') && (await c.match(a))) for (const k of await c.keys(a, { ignoreSearch: true })) if (k.url !== a) await c.delete(k);
  };
  e.waitUntil(Promise.all(e.data.map(adresa).filter(ruhet).map(ruajKete)));
});

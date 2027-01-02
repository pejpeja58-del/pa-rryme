// Rrjeti dhe kujtesa e telefonit këtu janë të shpikura: dy liste me adresa dhe tekste.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const KODI = await readFile(new URL('./sw.js', import.meta.url), 'utf8');
const BAZA = 'https://shembull.test/pa-rryme/';

/** Një telefon me këtë skedar. `rrjeti`: { adresa: teksti }, ose null kur nuk ka internet. */
function telefoni(rrjeti) {
  const kujtesat = new Map();
  const kerkesat = [];
  const pergjigjja = (teksti, ok = true) => ({ teksti, ok, type: 'basic', clone: () => pergjigjja(teksti, ok) });
  const hap = (emri) => {
    if (!kujtesat.has(emri)) kujtesat.set(emri, new Map());
    const m = kujtesat.get(emri);
    const njesoj = (a, si) => [...m.keys()].filter((k) => (si?.ignoreSearch ? k.split('?')[0] === a.split('?')[0] : k === a));
    return {
      match: async (a, si) => m.get(njesoj(a, si)[0])?.clone(),
      keys: async (a, si) => njesoj(a, si).map((url) => ({ url })),
      put: async (a, p) => m.set(a, p),
      delete: async ({ url }) => m.delete(url),
    };
  };
  const tel = { rrjeti, ngadale: false, kerkesat, kujtesat };
  const degjojne = {};
  const self = { location: new URL(`${BAZA}sw.js`), skipWaiting() {}, clients: { claim() {} }, addEventListener: (ngjarja, f) => (degjojne[ngjarja] = f) };
  runInNewContext(KODI, {
    self,
    URL,
    Response: { error: () => pergjigjja(null, false) },
    caches: { open: async (emri) => hap(emri), keys: async () => [...kujtesat.keys()], delete: async (emri) => kujtesat.delete(emri) },
    setTimeout: (f) => setTimeout(f, tel.ngadale ? 0 : 1000).unref(),
    async fetch(k) {
      const a = (k.url ?? k).replace(/(index\.html)?(#.*)?$/, '');
      kerkesat.push(a);
      if (tel.ngadale) await new Promise(() => {});
      if (!tel.rrjeti) throw new TypeError('Failed to fetch');
      return a in tel.rrjeti ? pergjigjja(tel.rrjeti[a]) : pergjigjja('404', false);
    },
  });
  const prit = async (ngjarja, si) => {
    let premtimi;
    degjojne[ngjarja]({ ...si, waitUntil: (p) => (premtimi ??= p), respondWith: (p) => (premtimi = p) });
    return premtimi;
  };
  return Object.assign(tel, {
    hap: async (adresa, method = 'GET') => (await prit('fetch', { request: { url: new URL(adresa, BAZA).href, method } }))?.teksti,
    nis: () => prit('activate'),
    thuaj: (...adresat) => prit('message', { data: adresat.map((a) => new URL(a, BAZA).href) }),
    ruajtur: () => [...(kujtesat.get('pa-rryme-1')?.keys() ?? [])].map((a) => a.replace(BAZA, '')).sort(),
  });
}

test('me internet vlen faqja e re, pa internet ajo e ruajtur', async () => {
  const tel = telefoni({ [BAZA]: 'e para', [`${BAZA}sr/`]: 'prva' });
  assert.equal(await tel.hap(''), 'e para');
  tel.rrjeti[BAZA] = 'e dyta';
  assert.equal(await tel.hap('#prizren'), 'e dyta');
  tel.rrjeti = null;
  for (const a of ['', 'index.html', '#prizren/ortakoll', '?nga=dikush']) assert.equal(await tel.hap(a), 'e dyta', a);
  assert.equal(await tel.hap('sr/'), null); // kjo nuk u hap kurrë
});

test('skedari me version merret vetëm një herë, dhe i vjetri fshihet kur faqja punon me të riun', async () => {
  const tel = telefoni({ [`${BAZA}faqja.js?v=1`]: 'kodi 1', [`${BAZA}faqja.js?v=2`]: 'kodi 2' });
  for (const a of ['faqja.js?v=1', 'faqja.js?v=1', 'faqja.js?v=2', 'faqja.js?v=2']) assert.equal(await tel.hap(a), `kodi ${a.slice(-1)}`);
  assert.equal(tel.kerkesat.length, 2);
  assert.deepEqual(tel.ruajtur(), ['faqja.js?v=1', 'faqja.js?v=2']); // faqja e ruajtur mund të jetë ende ajo e para
  await tel.thuaj('faqja.js?v=2');
  assert.deepEqual(tel.ruajtur(), ['faqja.js?v=2']);
});

test('pa internet vlejnë të dhënat e një versioni më të vjetër, por jo kodi', async () => {
  const tel = telefoni({ [`${BAZA}faqja.js?v=1`]: 'kodi', [`${BAZA}historia/2026/istog.json?v=1`]: 'historia' });
  for (const a of ['faqja.js?v=1', 'historia/2026/istog.json?v=1']) await tel.hap(a);
  tel.rrjeti = null;
  assert.equal(await tel.hap('historia/2026/istog.json?v=2'), 'historia');
  assert.equal(await tel.hap('faqja.js?v=2'), null);
  await tel.thuaj('faqja.js?v=2'); // versioni i ri nuk arriti, prandaj i vjetri mbetet
  assert.equal(await tel.hap('faqja.js?v=1'), 'kodi');
});

test('te interneti i dobët del faqja e ruajtur, pa pritur pa fund', async () => {
  const tel = telefoni({ [BAZA]: 'e para' });
  await tel.hap('');
  tel.ngadale = true;
  assert.equal(await tel.hap(''), 'e para');
});

test('gabimi i serverit nuk ruhet', async () => {
  const tel = telefoni({});
  assert.equal(await tel.hap('historia/2030/istog.json?v=1'), '404');
  assert.deepEqual(tel.ruajtur(), []);
});

test('shkarkimet, të dhënat e reja dhe faqet e tjera nuk kalojnë këtej', async () => {
  const tel = telefoni({});
  for (const a of ['shkarko/pa-rryme-2026.xlsx', 'te-dhenat.json', 'sr/te-dhenat.json', 'https://tjeter.test/']) await tel.hap(a);
  await tel.hap('', 'POST');
  assert.deepEqual(tel.kerkesat, []);
});

test('ruhet edhe ajo që faqja e kishte marrë para se të niste ky skedar', async () => {
  const tel = telefoni({ [BAZA]: 'faqja', [`${BAZA}stili.css?v=1`]: 'stili', [`${BAZA}te-dhenat.json`]: '{}' });
  await tel.thuaj('#prizren', 'stili.css?v=1', 'te-dhenat.json', 'nuk-eshte.js');
  assert.deepEqual(tel.ruajtur(), ['index.html', 'stili.css?v=1']);
  await tel.thuaj('stili.css?v=1');
  assert.equal(tel.kerkesat.filter((a) => a.includes('stili')).length, 1);
});

test('kujtesa e vjetër fshihet, ajo e projekteve të tjera jo', async () => {
  const tel = telefoni({});
  for (const emri of ['pa-rryme-0', 'pa-rryme-1', 'projekt-tjeter']) tel.kujtesat.set(emri, new Map());
  await tel.nis();
  assert.deepEqual([...tel.kujtesat.keys()], ['pa-rryme-1', 'projekt-tjeter']);
});

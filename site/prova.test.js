import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { get } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { hape, nderto, serveri } from './prova.js';

/** Rruga dërgohet ashtu si është shkruar, sepse fetch do ta ndreqte vetë "..". */
const kerko = (port, path) =>
  new Promise((gati, gabim) => {
    get({ host: '127.0.0.1', port, path }, async (p) => {
      let teksti = '';
      for await (const pjesa of p) teksti += pjesa;
      gati({ kodi: p.statusCode, lloji: p.headers['content-type'], ku: p.headers.location, teksti });
    }).on('error', gabim);
  });

test('faqja e provës ndërtohet nga shembulli dhe hapet në të tri gjuhët', async (t) => {
  const dosja = await mkdtemp(join(tmpdir(), 'pa-rryme-'));
  const s = serveri(join(dosja, 'faqja'), join(dosja, 'arkivi'));
  t.after(async () => {
    s.close();
    await rm(dosja, { recursive: true });
  });
  const { mire, teksti } = await nderto(dosja);
  assert.ok(mire, teksti);
  await writeFile(join(dosja, 'jashte.txt'), 'kjo nuk duhet të dalë');

  const porta = await hape(s, 0);
  // Me historinë e shpikur ndërtohen edhe faqet që nuk dalin nga një ditë e vetme.
  for (const [rruga, gjuha] of [['/', 'sq'], ['/sr/', 'sr-Latn'], ['/en/?dicka=1', 'en'], ['/viti-2026.html', 'sq'], ['/shkarko.html', 'sq']]) {
    const faqja = await kerko(porta, rruga);
    assert.equal(faqja.lloji, 'text/html; charset=utf-8');
    assert.ok(faqja.teksti.includes(`<html lang="${gjuha}"`), rruga);
    assert.equal(faqja.teksti.match(/<p class="prova">/g)?.length, 1, rruga); // numrat e shpikur nuk guxojnë të duken të vërtetë
  }
  assert.equal((await kerko(porta, '/gjuha.js?v=1')).lloji, 'text/javascript; charset=utf-8');
  assert.deepEqual((({ kodi, ku }) => [kodi, ku])(await kerko(porta, '/sr')), [301, '/sr/']);
  for (const rruga of ['/nuk-ka.html', '/../jashte.txt', '/..%2fjashte.txt', '/..%5cjashte.txt', '/%']) assert.equal((await kerko(porta, rruga)).kodi, 404, rruga);

  // Raporti i formularit shkon te arkivi i provës, dhe me të dytin ndërprerja del te faqja.
  const dergo = async (raporti) => (await fetch(`http://127.0.0.1:${porta}/kutia`, { method: 'POST', headers: { origin: `http://127.0.0.1:${porta}` }, body: new URLSearchParams(raporti) })).status;
  const raporti = { vendi: 'peje/vitomirice', data: '2026-12-18', nga: '08:00', deri: '09:30' };
  assert.deepEqual([await dergo(raporti), await dergo({ ...raporti, nga: '08:10' }), await dergo({ ...raporti, nga: '12:30' })], [200, 200, 400]);
  assert.equal((await kerko(porta, '/raportet.json')).kodi, 404);
  await nderto(dosja);
  assert.deepEqual(JSON.parse((await kerko(porta, '/raportet.json')).teksti), { 'peje/vitomirice': [{ data: '2026-12-18', nga: '08:00', deri: '09:30', sa: 2 }] });

  // Kur porta është e zënë, hapet një tjetër.
  const tjetri = serveri(dosja);
  t.after(() => tjetri.close());
  assert.notEqual(await hape(tjetri, porta), porta);
});

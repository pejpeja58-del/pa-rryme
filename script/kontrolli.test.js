// Rekordet këtu prishen me qëllim. Emrat, numrat dhe kodet janë të shpikur.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { arsyetENdaljes, kontrollo, mungesat } from './kontrolli.js';

const skema = JSON.parse(await readFile(new URL('../data/skema.json', import.meta.url), 'utf8'));
const shembulli = JSON.parse(await readFile(new URL('../data/shembuj/2026-12-18.json', import.meta.url), 'utf8'));
const rekordi = () => ({
  id: '2027-03-12-51112222-0900',
  rajoni: 'Pejë',
  lloji: 'siguria',
  stacioni: 'TS 110/35/10 kV Gama',
  daljet: [{ emri: 'Lugu', kodi: '51112222', tensioni: '10 kV' }],
  shtrirja: 'dalja',
  trafostacionet: [],
  oraret: [{ nga: '09:00', deri: '12:00' }],
  vendet: ['Alfa', 'Rr. Filan Fisteku', '12 Maji', 'Dardania 2'],
  komunat: [],
  arsyeja: 'Punime në TS 110/35/10 kV sipas PEE 1234, kodi 51112222003',
  shenimet: [],
  gjendja: 'planifikuar',
  ndryshimet: [],
});

test('rekordi i mirë kalon, edhe të gjithë ata të 18 dhjetorit', () => {
  assert.deepEqual(arsyetENdaljes(rekordi(), skema), []);
  for (const r of shembulli.nderprerjet) assert.deepEqual(arsyetENdaljes(r, skema), [], r.id);
});

test('rekordi i prishur ndalet vetë, me arsyen', () => {
  for (const [arsyeja, prish] of [
    ['pa orar', (r) => (r.oraret = [])],
    ['orar i dyshimtë', (r) => Object.assign(r, { oraret: [], shenimet: ['orar_i_dyshimte'] })],
    ['lista e vendeve nuk u lexua', (r) => Object.assign(r, { vendet: [], shenimet: ['pa_vende', 'lista_e_palexuar'] })],
    ['pa vend dhe pa kod', (r) => Object.assign(r, { vendet: [], daljet: [{ emri: 'Lugu', kodi: null, tensioni: null }] })],
    ['numër i gjatë', (r) => (r.arsyeja = 'Thirr 044 123 456')],
    ['numër i gjatë', (r) => r.vendet.push('Alfa 044/123-456')],
    ['numër i gjatë', (r) => (r.daljet[0].emri = 'Lugu +38344123456')],
    ['numër i gjatë', (r) => (r.arsyeja = 'Konsumatori 0112223334')],
    ['shifër konsumatori', (r) => (r.arsyeja = 'Matësi DPZ-9123')],
    ['adresë interneti ose e-mail', (r) => (r.arsyeja = 'Shkruaj te filan@shembull.com')],
    ['firmë te vendet', (r) => r.vendet.push('Gazi Pronari SH.P.K.')],
    ['hyrje, kat ose lokal te vendet', (r) => r.vendet.push('Rr. Filan Fisteku Hy.3')],
    ['hyrje, kat ose lokal te vendet', (r) => r.vendet.push('Alfa Lokali B')],
    ['tekst i prishur te vendet', (r) => r.vendet.push('V+A26:I26alfa')],
    ['numër i gjatë', (r) => r.ndryshimet.push({ lexuar: '2027-03-11T09:17:00Z', fusha: 'arsyeja', para: 'Thirr 044123456', pas: 'Punime' })],
  ]) {
    const r = rekordi();
    prish(r);
    assert.deepEqual(arsyetENdaljes(r, skema), [arsyeja], arsyeja);
  }
  const r = rekordi();
  r.daljet[0].kodi = '5111222';
  assert.match(arsyetENdaljes(r, skema)[0], /^skema /);
});

test('i ndaluari del nga lista, të tjerët mbeten, dhe dita e thotë', () => {
  const keq = { ...rekordi(), id: '2027-03-12-51113333-paore', daljet: [{ emri: 'Kodra', kodi: '51113333', tensioni: null }], oraret: [] };
  const dita = { data: '2027-03-12', nderprerjet: [rekordi(), keq] };
  const r = kontrollo(dita, { Pejë: 'Dalja me kod 51112222 dhe dalja me kod 51113333' }, skema);
  assert.deepEqual(r.dita.nderprerjet.map((x) => x.id), ['2027-03-12-51112222-0900']);
  assert.equal(r.dita.ne_kontroll, 1);
  assert.deepEqual(r.dyshimta, [{ celesi: '2027-03-12-51113333-paore: pa orar', rajoni: 'Pejë', arsyet: ['pa orar'], rekordi: keq }]);
});

test('çka e ka parë dikush nuk pret më kontroll', () => {
  const pa = { ...rekordi(), id: '2027-03-12-51113333-paore', oraret: [], shenimet: ['orar_i_dyshimte'] };
  const celesi = '2027-03-12-51113333-paore: orar i dyshimtë';
  const provo = (r, shqyrtuar, njoftimet = {}) => {
    const { dita, dyshimta } = kontrollo({ data: '2027-03-12', nderprerjet: [r] }, njoftimet, skema, shqyrtuar);
    return [dita.nderprerjet.length, dita.ne_kontroll, dyshimta.length];
  };
  assert.deepEqual(provo(pa, {}), [0, 1, 1]);
  assert.deepEqual(provo(pa, { [celesi]: { pse: 'KEDS-i nuk e tha orën', prano: true } }), [1, 0, 0]);
  assert.deepEqual(provo(pa, { [celesi]: { pse: 'Njoftimi është i papërfunduar' } }), [0, 0, 0]);
  // Vendimi nuk vlen kur del një arsye tjetër, dhe të dhënat private nuk pranohen me vendim.
  assert.deepEqual(provo({ ...pa, arsyeja: 'Thirr 044 123 456' }, { [celesi]: { pse: '', prano: true } }), [0, 1, 1]);
  assert.deepEqual(provo({ ...rekordi(), arsyeja: 'Thirr 044 123 456' }, { '2027-03-12-51112222-0900: numër i gjatë': { pse: '', prano: true } }), [0, 1, 1]);
  assert.deepEqual(provo(rekordi(), { '2027-03-12 Pejë: njoftim pa tekst': { pse: 'KEDS-i e la bosh' } }, { Pejë: '' }), [1, 0, 0]);
});

test('çka është në njoftim, por jo te rekordet, nuk humb pa u parë', () => {
  assert.deepEqual(mungesat('', []), ['njoftim pa tekst']);
  assert.deepEqual(mungesat('Njoftim në një formë të re', []), ['njoftim me tekst, por pa asnjë ndërprerje']);
  assert.deepEqual(mungesat('Dalja me kod 51112222\nDalja me kod 51119999\nKa BRRE, kodi 51118888', [rekordi()]), ['kodi 51119999 është në njoftim, por jo te rekordet']);
  // Trafostacioni që arsyeja vetëm e përmend, kur dalja e tij është te rekordet.
  assert.deepEqual(mungesat('Arsyeja: Energjizimi i TS 2-51112222009', [rekordi()]), []);
  assert.equal(mungesat('Arsyeja: Energjizimi i TS 2-51119999009', [rekordi()]).length, 1);
  assert.equal(mungesat('TS Lugu 51112222009', [rekordi()]).length, 1);
});

test('kodi i një rajoni tjetër nuk e ndal rekordin, por shënohet', () => {
  const { dita, dyshimta } = kontrollo({ nderprerjet: [{ ...rekordi(), rajoni: 'Gjilan' }] }, {}, skema);
  assert.deepEqual(dyshimta, []);
  assert.deepEqual(dita.nderprerjet[0].shenimet, ['rajon_tjeter']);
});

test('komanda e kthen krejt arkivin dhe i ndan të ndaluarat', async (t) => {
  const dosja = await mkdtemp(join(tmpdir(), 'pa-rryme-'));
  t.after(() => rm(dosja, { recursive: true }));
  const blloku = (kodi, orari) => `<p>Nga TS 35/10 kV Gama do të ndërpritet${orari}</p><p>Dalja 10 kV Lugu me kod ${kodi}</p><p>Vendet: Alfa, Gazi Pronari</p><p>Arsyeja: Punime</p>`;
  const ruaj = async (data, html) => {
    const lexuar = '2027-03-10T09:17:00Z';
    await mkdir(join(dosja, '2027'), { recursive: true });
    await writeFile(join(dosja, '2027', `${data}.json`), JSON.stringify({ data, rajonet: { Pejë: { gjendja: 'njoftim', lexuar, versionet: [{ lexuar, pergjigjja: { Description: { Description: html } } }] } } }));
  };
  const nis = async () => (await promisify(execFile)('node', [fileURLToPath(new URL('ktheje.js', import.meta.url)), '--dosja', dosja])).stdout;
  const lexo = async (...rruga) => JSON.parse(await readFile(join(dosja, ...rruga), 'utf8'));
  await ruaj('2027-03-12', blloku('51112222', ': nga ora 09:00 deri 12:00'));
  await ruaj('2027-03-13', blloku('51112222', ': nga ora 09:00 deri 12:00') + blloku('51113333', ''));

  assert.match(await nis(), /^2 ditë: 2 ndërprerje të pastruara, 1 në kontroll, 1 emra të panjohur\.\nKontroll: 2027-03-13 Pejë: pa orar\n$/);
  assert.equal((await lexo('pastruar', '2027', '2027-03-13.json')).ne_kontroll, 1);
  assert.deepEqual((await lexo('dyshimta', '2027', '2027-03-13.json')).map((x) => x.arsyet), [['pa orar']]);
  assert.deepEqual(await lexo('pritje', '2027', '2027-03-12.json'), [{ rajoni: 'Pejë', emri: 'Gazi Pronari' }]);
  await assert.rejects(lexo('dyshimta', '2027', '2027-03-12.json'), { code: 'ENOENT' });

  // Një ditë e prishur nuk i ndal të tjerat.
  await writeFile(join(dosja, '2027', '2027-03-11.json'), JSON.stringify({ data: '2027-03-11', rajonet: { Pejë: { gjendja: 'njoftim', lexuar: '2027-03-10T09:17:00Z', versionet: [{ lexuar: 'kurrë', pergjigjja: { Description: { Description: '<p>x</p>' } } }] } } }));
  await assert.rejects(nis(), (e) => e.code === 1 && /2 ndërprerje të pastruara/.test(e.stdout) && /2027-03-11: skripti dështoi/.test(e.stdout));
  await rm(join(dosja, '2027', '2027-03-11.json'));

  // Kur KEDS-i e ndreq njoftimin, dita del nga lista e dyshimtë.
  await ruaj('2027-03-13', blloku('51112222', ': nga ora 09:00 deri 12:00'));
  assert.match(await nis(), /0 në kontroll/);
  await assert.rejects(lexo('dyshimta', '2027', '2027-03-13.json'), { code: 'ENOENT' });
});

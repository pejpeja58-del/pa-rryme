// Ndërprerjet këtu janë të shpikura, edhe emrat, edhe kodet. Numrat e pritur janë llogaritur me dorë.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { RAJONET } from '../site/faqja.js';
import { komunatPaNderprerje, lexoVitin, statistikat, teksti } from './statistikat.js';

const KOMANDA = fileURLToPath(new URL('./statistikat.js', import.meta.url));
const oraret = (t) => t.split(' ').filter(Boolean).map((o) => ({ nga: o.slice(0, 5), deri: o.slice(6) }));
const nderprerja = (t, ndryshe = {}) => ({ rajoni: 'Pejë', lloji: 'siguria', stacioni: 'TS 110/10 kV Gama', komunat: ['Istog'], daljet: [{ emri: 'Lugu', kodi: '51112222' }], oraret: oraret(t), gjendja: 'planifikuar', ...ndryshe });
const dalja = (...kodet) => ({ daljet: kodet.map((kodi) => ({ emri: null, kodi })) });
const dita = (data, nderprerjet = [], rajonet = {}) => ({ data, rajonet: { ...Object.fromEntries(RAJONET.map((q) => [q, 'pa_njoftim'])), ...rajonet }, nderprerjet });

const VITI = [
  dita('2026-01-29'),
  dita('2026-01-30', [
    nderprerja('09:00-12:00'),
    nderprerja('11:00-14:00', { lloji: 'investimi', komunat: ['Istog', 'Klinë'] }), // e njëjta dalje: 11:00 deri 12:00 u numërua tashmë
    nderprerja('10:00-11:00', { ...dalja('51113333', '51114444'), rajoni: 'Gjakovë' }), // dy dalje, nga një orë
    nderprerja('08:00-09:30', { daljet: [] }), // bie krejt stacioni
    nderprerja('08:00-16:00', { gjendja: 'hequr' }),
  ]),
  dita('2026-01-31', [nderprerja('09:00-10:00', { daljet: [{ emri: 'Kodra', kodi: null }], lloji: null })], { Gjilan: 'njoftim_bosh' }),
  // 1 shkurti nuk është te arkivi
  dita('2026-02-02', [nderprerja('', { rajoni: 'Gjakovë' }), nderprerja('08:00-09:00 10:00-18:00', { rajoni: 'Gjakovë' }), nderprerja('09:00-10:00', { komunat: [] })]),
];

test('ora e një daljeje numërohet një herë, dhe pjesët e japin shumën', () => {
  const s = statistikat(VITI);
  assert.deepEqual([s.nga, s.deri, s.dite, s.dite_me_nderprerje], ['2026-01-29', '2026-02-02', 4, 3]);
  // 3 + 2 + 2 + 1,5 + 1 + 0 + 9 + 1 orë. Daljet me kod janë tri: 51112222 me 15 orë, 51113333 dhe 51114444 me nga një.
  assert.deepEqual(s.gjithsej, { nderprerje: 8, minuta: 1170, mesatarja: 167, dalje: 3, minuta_per_dalje: 390, pa_orar: 1, pa_komune: 1, mesorja: 90, gjate: 1, mesorja_e_daljes: 60 });
  assert.deepEqual(s.muajt, [
    { emri: '01', nderprerje: 5, minuta: 570, mesatarja: 114 },
    { emri: '02', nderprerje: 3, minuta: 600, mesatarja: 300 },
  ]);
  // 51112222 del tri herë te Peja dhe dy herë te Gjakova, prandaj numërohet te daljet e Pejës.
  assert.deepEqual(s.rajonet, [
    { emri: 'Pejë', nderprerje: 5, minuta: 510, mesatarja: 114, dalje: 1, minuta_per_dalje: 510 },
    { emri: 'Gjakovë', nderprerje: 3, minuta: 660, mesatarja: 300, dalje: 2, minuta_per_dalje: 330 },
  ]);
  assert.deepEqual(s.llojet, [
    { emri: 'siguria', nderprerje: 6, minuta: 990, mesatarja: 186 },
    { emri: 'investimi', nderprerje: 1, minuta: 120, mesatarja: 180 },
    { emri: null, nderprerje: 1, minuta: 60, mesatarja: 60 },
  ]);
  for (const f of ['nderprerje', 'minuta']) for (const ndarja of ['muajt', 'rajonet', 'llojet', 'pjeset']) assert.equal(s[ndarja].reduce((n, x) => n + x[f], 0), s.gjithsej[f], `${ndarja}, ${f}`);
  assert.deepEqual(s.pa_lexuar, [{ data: '2026-01-31', rajoni: 'Gjilan' }, ...RAJONET.map((rajoni) => ({ data: '2026-02-01', rajoni }))]);
});

test('komuna numërohet sikur të kishte vetëm ndërprerjet e saj', () => {
  const { komunat } = statistikat(VITI);
  assert.equal(komunat.length, 38);
  // Ndërprerja e dytë i përmend të dyja komunat. Klinës i takojnë krejt tri orët e saj, edhe pse një orë e mbulon e para.
  assert.deepEqual(komunat.filter((k) => k.nderprerje), [
    { emri: 'Istog', nderprerje: 7, minuta: 1110, mesatarja: 185, dalje: 3, minuta_per_dalje: 370 },
    { emri: 'Klinë', nderprerje: 1, minuta: 180, mesatarja: 180, dalje: 1, minuta_per_dalje: 180 },
  ]);
  assert.deepEqual(komunat.find((k) => k.emri === 'Junik'), { emri: 'Junik', nderprerje: 0, minuta: 0, mesatarja: null, dalje: 0, minuta_per_dalje: null });
  assert.deepEqual(komunatPaNderprerje(VITI.flatMap((d) => d.nderprerjet)), komunat.filter((k) => !k.nderprerje).map((k) => k.emri));
  assert.ok(komunatPaNderprerje([nderprerja('', { gjendja: 'hequr' })]).includes('Istog'));
});

test('kur ndalet krejt stacioni, secila komunë i merr vetëm daljet e veta', () => {
  const s = statistikat([
    dita('2026-01-01', [nderprerja('08:00-11:00', { ...dalja('51112222'), komunat: ['Istog'] }), nderprerja('08:00-09:00', { ...dalja('51113333'), komunat: ['Klinë'] })]),
    // Njoftimi i rendit të tri daljet dhe të tri komunat bashkë. Dalja e tretë nuk del kurrë vetëm, prandaj i takon komunës së parë.
    dita('2026-01-02', [nderprerja('08:00-10:00', { ...dalja('51112222', '51113333', '51114444'), komunat: ['Klinë', 'Istog', 'Junik'] })]),
  ]);
  const komuna = (emri) => s.komunat.filter((k) => k.emri === emri).flatMap((k) => [k.nderprerje, k.minuta / 60, k.dalje]);
  assert.deepEqual(komuna('Istog'), [2, 5, 1]);
  assert.deepEqual(komuna('Klinë'), [2, 5, 2]);
  assert.deepEqual(komuna('Junik'), [1, 2, 0]); // asnjë dalje nuk dihet që e furnizon, prandaj numërohet stacioni
  assert.equal(s.gjithsej.minuta / 60, 10);
});

test('18 dhjetori i ka 23 ndërprerje, sa te shembulli me dorë', async () => {
  const s = statistikat([JSON.parse(await readFile(new URL('../data/shembuj/2026-12-18.json', import.meta.url), 'utf8'))]);
  assert.equal(s.gjithsej.nderprerje, 23);
  assert.deepEqual(s.rajonet.map((x) => [x.emri, x.nderprerje]), [['Prishtinë', 7], ['Pejë', 2], ['Prizren', 2], ['Ferizaj', 5], ['Mitrovicë', 3], ['Gjakovë', 3], ['Gjilan', 1]]);
});

test('komanda i jep të njëjtët numra si tekst dhe si JSON, pa ditët që nuk kanë kaluar', async (t) => {
  const dosja = await mkdtemp(join(tmpdir(), 'statistikat-'));
  t.after(() => rm(dosja, { recursive: true }));
  await mkdir(join(dosja, 'pastruar/2026'), { recursive: true });
  for (const d of VITI) await writeFile(join(dosja, 'pastruar/2026', `${d.data}.json`), JSON.stringify(d));
  const nis = (...a) => promisify(execFile)(process.execPath, [KOMANDA, '--dosja', dosja, '--viti', '2026', ...a]).then((x) => x.stdout.trim());

  assert.deepEqual(JSON.parse(await nis('--json')), statistikat(VITI));
  assert.equal(await nis(), teksti(statistikat(VITI)));
  assert.equal(JSON.parse(await nis('--json', '--deri', '2026-01-30')).gjithsej.nderprerje, 4);
  assert.equal((await lexoVitin(dosja, '2026', '2026-01-31')).length, 3);

  const shkruar = await nis();
  assert.match(shkruar, /^Viti 2026, 29 janar deri 2 shkurt: 8 ndërprerje në 3 nga 4 ditë\./);
  assert.match(shkruar, /\njanar +5 +10 +1 orë e 54 minuta\n/);
  assert.match(shkruar, /\nGjakovë +3 +11 +5 orë +2 +6\n/);
  assert.match(shkruar, /\nGjysma e ndërprerjeve zgjatën deri në 1 orë e 30 minuta\. 1 zgjatën 8 orë ose më shumë\. 1 nuk kanë orar të qartë\.\nGjysma e daljeve u ndalën 1 orë ose më pak\./);
  assert.match(shkruar, /\nPa njoftim të lexuar: 31 janar Gjilan, 1 shkurt Prishtinë, .*, 1 shkurt Gjilan\.\n/);
  assert.match(shkruar, /\nIstog +7 +19 +3 orë e 5 minuta +3 +6\nKlinë +1 +3 +3 orë +1 +3\nTe 1 ndërprerje njoftimi nuk e tregon komunën\.\n/);
  assert.match(shkruar, /\nKomuna pa asnjë ndërprerje te njoftimet: .*Leposaviq/);
  await assert.rejects(promisify(execFile)(process.execPath, [KOMANDA, '--dosja', dosja, '--viti', '2026', '--deri', '2025-12-31']), { code: 1 });
  await assert.rejects(promisify(execFile)(process.execPath, [KOMANDA]), { code: 2 });
});

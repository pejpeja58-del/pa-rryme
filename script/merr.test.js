// Testet pyesin një server të vogël në vend të KEDS-it. Njoftimet këtu janë të shpikura.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { kalimi } from './kalimi.js';
import { RAJONET, dataLokale, shtoDite } from './keds.js';

const TANI = new Date('2027-03-10T09:17:00Z');
const repoja = dirname(dirname(fileURLToPath(import.meta.url)));
let serveri, faqja, dosja, kerkesat, pergjigju;

/** Njoftim si i KEDS-it, me datën në mesnatën e Kosovës. */
const njoftim = (rajoni, data, teksti = 'Vendet: Fshati A, Fshati B') => ({
  RegionId: { ID: RAJONET[rajoni] },
  Date: `/Date(${new Date(`${data}T00:00:00+01:00`).getTime()})/`,
  Description: { Description: `<p>${teksti}</p>` },
  ID: 7,
});

before(async () => {
  serveri = createServer(async (req, res) => {
    let trupi = '';
    for await (const pjesa of req) trupi += pjesa;
    const fushat = Object.fromEntries(new URLSearchParams(trupi));
    kerkesat.push({ metoda: req.method, rruga: req.url, koka: req.headers, fushat, koha: performance.now() });
    const { kodi = 200, teksti = '' } = pergjigju(fushat, kerkesat.length) ?? {};
    res.writeHead(kodi).end(teksti);
  });
  await new Promise((gati) => serveri.listen(0, '127.0.0.1', gati));
  faqja = `http://127.0.0.1:${serveri.address().port}`;
});
after(() => serveri.close());
beforeEach(async () => {
  dosja = await mkdtemp(join(tmpdir(), 'pa-rryme-'));
  kerkesat = [];
  pergjigju = () => ({});
});

const nis = (shtesa = {}) => kalimi({ dosja, faqja, hapi: 0, pritjet: [0, 0], tani: () => TANI, ...shtesa });
const lexo = async (data) => JSON.parse(await readFile(join(dosja, data.slice(0, 4), `${data}.json`), 'utf8'));
const vetem = (rajoni, data, teksti) => (f) =>
  f.district == RAJONET[rajoni] && f.month == +data.slice(5, 7) && f.day == +data.slice(8)
    ? { teksti: JSON.stringify(njoftim(rajoni, data, teksti)) }
    : {};

test('shtatë rajone dhe pesë ditë janë 35 kërkesa, me fushat që i pret KEDS-i', async () => {
  const p = await nis();
  assert.equal(p.kerkesa, 35);
  assert.equal(p.pa_njoftim, 35);
  const [e_para] = kerkesat;
  assert.equal(e_para.metoda, 'POST');
  assert.equal(e_para.rruga, '/NetworkWorksFront/GetNetworkWorksByFilters');
  assert.equal(e_para.koka['x-requested-with'], 'XMLHttpRequest');
  assert.match(e_para.koka['user-agent'], /pa-rryme/);
  assert.deepEqual(e_para.fushat, { district: '1', day: '10', month: '3', languageId: '1' });
  assert.deepEqual([...new Set(kerkesat.map((k) => k.fushat.day))], ['10', '11', '12', '13', '14']);
});

test('njoftimi ruhet i paprekur', async () => {
  pergjigju = vetem('Pejë', '2027-03-11');
  const p = await nis();
  assert.equal(p.i_ri, 1);
  const { rajonet } = await lexo('2027-03-11');
  assert.equal(rajonet.Pejë.gjendja, 'njoftim');
  assert.deepEqual(rajonet.Pejë.versionet, [
    { lexuar: TANI.toISOString(), pergjigjja: njoftim('Pejë', '2027-03-11') },
  ]);
  assert.equal(rajonet.Gjilan.gjendja, 'pa_njoftim');
});

test('i njëjti njoftim ruhet një herë, ndryshimi dhe heqja shënohen', async () => {
  pergjigju = vetem('Gjakovë', '2027-03-12');
  await nis();
  assert.equal((await nis()).njesoj, 1);
  pergjigju = vetem('Gjakovë', '2027-03-12', 'Vendet: Fshati C');
  assert.equal((await nis()).ndryshoi, 1);
  pergjigju = () => ({});
  assert.equal((await nis()).u_hoq, 1);
  assert.equal((await nis()).pa_njoftim, 35);
  const { Gjakovë: r } = (await lexo('2027-03-12')).rajonet;
  assert.equal(r.gjendja, 'pa_njoftim');
  assert.deepEqual(r.versionet.map((v) => v.pergjigjja?.Description.Description ?? null), [
    '<p>Vendet: Fshati A, Fshati B</p>',
    '<p>Vendet: Fshati C</p>',
    null,
  ]);
});

test('gabimi kalimtar provohet prapë', async () => {
  pergjigju = (f, n) => (n <= 2 ? { kodi: 503 } : {});
  const p = await nis();
  assert.equal(p.gabim, 0);
  assert.equal(p.kerkesa, 37);
});

test('faqja me gabim nuk merret si ditë pa njoftim', async () => {
  for (const [pergjigjja, gabimi] of [
    [{ kodi: 500 }, 'HTTP 500'],
    [{ teksti: '<html>Mirëmbajtje</html>' }, 'përgjigjja nuk është JSON'],
    [{ teksti: '{"Date":null}' }, 'formati i përgjigjes ka ndryshuar'],
  ]) {
    pergjigju = (f) => (f.district == 8 ? pergjigjja : {});
    const p = await nis();
    assert.deepEqual(p.gabimet, { [gabimi]: 5 });
    await rm(join(dosja, '2027'), { recursive: true });
  }
});

test('kur faqja bie krejt, skripti ndalet pas pak kërkesave', async () => {
  pergjigju = () => ({ kodi: 500 });
  const p = await nis();
  assert.equal(p.gabim, 35);
  assert.equal(p.kerkesa, 5);
});

test('gabimi nuk e prish leximin e mirë të mëparshëm', async () => {
  pergjigju = vetem('Ferizaj', '2027-03-10');
  await nis();
  pergjigju = () => ({ kodi: 500 });
  await nis();
  const { Ferizaj: r } = (await lexo('2027-03-10')).rajonet;
  assert.equal(r.gjendja, 'njoftim');
  assert.equal(r.versionet.length, 1);
});

test('dita me gabim dhe dita e humbur lexohen prapë më vonë', async () => {
  pergjigju = () => ({ kodi: 500 });
  await nis();
  pergjigju = vetem('Prizren', '2027-03-10');
  const p = await nis({ tani: () => new Date('2027-03-17T09:17:00Z') });
  // 5 ditë të reja, 5 me gabim (10–14 mars) dhe 2 që skripti nuk i pa kurrë (15 dhe 16 mars)
  assert.equal(p.kerkesa, 12 * 7);
  assert.equal(p.gabim, 0);
  const { Prizren: r } = (await lexo('2027-03-10')).rajonet;
  assert.equal(r.gjendja, 'njoftim');
  assert.equal(r.gabimi, undefined);
});

test('njoftimi i një viti tjetër nuk ruhet', async () => {
  pergjigju = (f) =>
    f.district == 1 && f.day == 10 ? { teksti: JSON.stringify(njoftim('Prishtinë', '2026-03-10')) } : {};
  const p = await nis();
  assert.equal(p.vit_tjeter, 1);
  assert.deepEqual((await lexo('2027-03-10')).rajonet.Prishtinë.versionet, []);
});

test('pas Vitit të Ri, përgjigjja e zbrazët nuk vlen për vitin e kaluar', async () => {
  const p = await nis({ nga: '2026-12-31', dite: 2 });
  assert.equal(p.gabim, 7);
  assert.equal(p.pa_njoftim, 7);
});

test('mes dy kërkesave kalon së paku një sekondë', async () => {
  await kalimi({ dosja, faqja, dite: 1, tani: () => TANI });
  const hapat = kerkesat.slice(1).map((k, n) => k.koha - kerkesat[n].koha);
  assert.ok(Math.min(...hapat) > 980, `hapi më i shkurtër: ${Math.min(...hapat)} ms`);
});

test('çdo kalim lë një rresht me kohën e kontrollit', async () => {
  await nis();
  await nis();
  const rreshtat = (await readFile(join(dosja, 'kalimet', '2027.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse);
  assert.deepEqual(rreshtat.map((r) => r.koha), [TANI.toISOString(), TANI.toISOString()]);
});

test('data është e Kosovës, jo e serverit', () => {
  assert.equal(dataLokale(new Date('2026-12-31T23:30:00Z')), '2027-01-01');
  assert.equal(dataLokale(new Date('2027-07-01T21:59:00Z')), '2027-07-01');
  assert.equal(shtoDite('2028-02-28', 2), '2028-03-01');
});

test('komanda nuk i ruan origjinalet te repoja publike', async () => {
  const komanda = (...a) => promisify(execFile)(process.execPath, [join(repoja, 'script', 'merr.js'), ...a]);
  await assert.rejects(komanda('--dosja', join(repoja, 'data'), '--faqja', faqja), { code: 2 });
  await assert.rejects(komanda('--dosja', repoja, '--faqja', faqja), { code: 2 });
  await assert.rejects(komanda('--faqja', faqja), { code: 2 });
  await assert.rejects(komanda('--dosja', dosja, '--nga', '2027-02-30', '--faqja', faqja), { code: 2 });
  assert.equal(kerkesat.length, 0);
});

// Shembulli i shkruar me dorë është masa: skripti duhet t'i nxjerrë po ato 23 ndërprerje.

import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { ktheDiten } from './ktheje.js';
import { gabimet } from './skema.js';

const lexo = async (rruga) => JSON.parse(await readFile(new URL(`../data/${rruga}`, import.meta.url), 'utf8'));
const skema = await lexo('skema.json');
const shembulli = await lexo('shembuj/2026-12-18.json');

const TITUJT = {
  siguria: 'Punime të domosdoshme për sigurinë e sistemit',
  investimi: 'Punime sipas projekteve investive',
  pala_e_trete: 'Punime nga pala e tretë',
};

/** E shkruan një rekord ashtu si i shkruan njoftimet KEDS-i. */
function siNjoftim(r, i) {
  const [d] = r.daljet;
  const orari = r.oraret.map((o) => `nga ora ${o.nga} deri në ${o.deri}`).join(' dhe ');
  const stacioni = i % 2 ? r.stacioni.replace(/^TS (\S+) kV/, 'TS TS $1kV') : r.stacioni;
  const koka = r.trafostacionet.length
    ? [`Nga ${stacioni}`, `Në daljen ${d.tensioni} ${d.emri} do të ndërpritet: ${orari}`, ...r.trafostacionet.map((k) => `TS 10/0.4 kV ${k}-TS Emri`)]
    : [`Nga ${stacioni} do të ndërpritet: ${orari}`, `Dalja ${d.tensioni} ${d.emri} me kod ${d.kodi}`];
  // Emri që skripti nuk e njeh është te njoftimi, por jo te rekordi.
  const vendet = r.shenimet.includes('emra_te_panjohur') ? [...r.vendet, 'Gazi Pronari'] : r.vendet;
  return [...koka, `Vendet: ${vendet.join(', ')}`, `Arsyeja: ${r.arsyeja}`];
}

test('çdo shembull e kalon skemën', async () => {
  for (const skedari of await readdir(new URL('../data/shembuj/', import.meta.url))) assert.deepEqual(gabimet(await lexo(`shembuj/${skedari}`), skema), [], skedari);
});

test('ngjarjet kanë burime dhe radhë', async () => {
  const ngjarjet = await lexo('ngjarjet.json');
  const koha = (c) => `${c.data} ${c.ora ?? '00:00'}`;
  for (const n of ngjarjet) {
    assert.deepEqual(gabimet(n, skema.$defs.ngjarja, skema), [], n.id);
    assert.ok(n.id.startsWith(n.nga.data), n.id);
    assert.ok(!n.deri || koha(n.nga) <= koha(n.deri), n.id);
    assert.ok(new Set(n.burimet.map((b) => b.emri)).size > 1, `${n.id}: një burim nuk mjafton`);
  }
  assert.deepEqual(ngjarjet.map((n) => n.id), [...new Set(ngjarjet.map((n) => n.id))].sort());
});

test('njoftimi i zbrazët shënohet veç', () => {
  const lexuar = '2027-03-10T09:17:00Z';
  const { dita, dyshimta } = ktheDiten('2027-03-12', { Pejë: { gjendja: 'njoftim', lexuar, versionet: [{ lexuar, html: '<p>&nbsp;</p>' }] } }, {});
  assert.deepEqual([dita.rajonet, dita.nderprerjet], [{ Pejë: 'njoftim_bosh' }, []]);
  assert.deepEqual(dyshimta.map((d) => d.celesi), ['2027-03-12 Pejë: njoftim pa tekst']);
  assert.deepEqual(gabimet(dita, skema), []);
});

test('rajoni që nuk u përgjigj në leximin e fundit shënohet me kohën e vet', () => {
  const me = (lexuar) => ({ gjendja: 'pa_njoftim', lexuar, versionet: [] });
  const burimi = (rajonet) => ktheDiten('2027-03-12', rajonet, {}).dita.burimi;
  const vonuar = burimi({ Pejë: me('2027-03-12T05:37:09Z'), Gjilan: me('2027-03-12T17:23:41Z'), Ferizaj: { gjendja: 'gabim', lexuar: null, versionet: [] } });
  assert.deepEqual([vonuar.lexuar, vonuar.vonuar], ['2027-03-12', { Pejë: '2027-03-12T05:37:09Z' }]);
  assert.deepEqual(gabimet({ data: '2027-03-12', burimi: vonuar, rajonet: { Pejë: 'pa_njoftim' }, ne_kontroll: 0, nderprerjet: [] }, skema), []);
  // Rajonet lexohen njëri pas tjetrit, prandaj pak minuta nuk janë vonesë.
  assert.ok(!('vonuar' in burimi({ Pejë: me('2027-03-12T17:23:09Z'), Gjilan: me('2027-03-12T17:41:02Z') })));
});

test('18 dhjetori: 22 dalje dhe 23 ndërprerje dalin njësoj si me dorë', () => {
  const rajonet = Object.fromEntries(
    Object.keys(shembulli.rajonet).map((rajoni) => {
      let lloji;
      const rreshtat = shembulli.nderprerjet
        .filter((r) => r.rajoni === rajoni)
        .flatMap((r, i) => [...(r.lloji === lloji ? [] : [TITUJT[(lloji = r.lloji)]]), ...siNjoftim(r, i)]);
      const html = rreshtat.map((r) => `<p>${r.replace(/&/g, '&amp;').replace(/ë/g, '&euml;')}</p>`).join('\r\n\r\n');
      return [rajoni, { gjendja: 'njoftim', lexuar: '2026-12-30T17:48:12.098Z', versionet: [{ lexuar: '2026-12-30T17:48:12.098Z', html }] }];
    }),
  );
  const { dita, pritje, dyshimta } = ktheDiten('2026-12-18', rajonet, { miratuar: shembulli.nderprerjet.flatMap((r) => r.vendet) });
  assert.equal(dita.nderprerjet.length, 23);
  assert.equal(new Set(dita.nderprerjet.map((r) => r.daljet[0].kodi)).size, 22);
  assert.deepEqual(dita, shembulli);
  assert.deepEqual(new Set(pritje.map((p) => p.emri)), new Set(['Gazi Pronari']));
  assert.deepEqual(dyshimta, []);
});

test('skema i ndal rekordet e prishura', () => {
  for (const [emri, prish] of [
    ['kod me 7 shifra', (r) => (r.daljet[0].kodi = '1510000')],
    ['ora 25:00', (r) => (r.oraret[0].nga = '25:00')],
    ['emër te trafostacioni', (r) => r.trafostacionet.push('15100007267-Emri')],
    ['trafostacion te vendet', (r) => r.vendet.push('TS e KEDS-it')],
    ['numër i gjatë te vendet', (r) => r.vendet.push('Alfa 9000000')],
    ['vend dy herë', (r) => r.vendet.push(r.vendet[0])],
    ['fushë e panjohur', (r) => (r.telefoni = '044')],
    ['rajon i gabuar', (r) => (r.rajoni = 'Suharekë')],
    ['pa arsye fare', (r) => delete r.arsyeja],
    ['-pjese te krejt dalja', (r) => (r.id += '-pjese')],
    ['lloj i panjohur', (r) => (r.lloji = 'tjetër')],
  ]) {
    const kopja = structuredClone(shembulli);
    prish(kopja.nderprerjet[0]);
    assert.notDeepEqual(gabimet(kopja, skema), [], emri);
  }
});

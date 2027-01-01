// Njoftimet dhe emrat këtu janë të shpikur.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { dalja, nxirr, oraret, stacioni } from './fushat.js';
import { ktheDiten } from './ktheje.js';
import { mbuloEmrat, ndajVendet, paNumra, rrugetNga } from './vendet.js';

const nga = (rreshtat, vendimet = {}) => nxirr({ lloji: 'siguria', stacioni: null, rreshtat }, { data: '2027-03-10', rajoni: 'Pejë', vendimet }).map((x) => x.rekordi);
const FUNDI = ['Vendet: Alfa, Beta', 'Arsyeja: Testimi i mbrojtjes.'];

test('bllok i zakonshëm', () => {
  assert.deepEqual(nga(['Nga TS TS 110/10(20)kV Alfa do të ndërpritet: nga ora 09:00 deri në 14:00', 'Dalja 10 kV J02 Fusha I me kod 11112222', ...FUNDI]), [
    {
      id: '2027-03-10-11112222-0900',
      rajoni: 'Pejë',
      lloji: 'siguria',
      stacioni: 'TS 110/10(20) kV Alfa',
      daljet: [{ emri: 'J02 Fusha I', kodi: '11112222', tensioni: '10 kV' }],
      shtrirja: 'dalja',
      trafostacionet: [],
      oraret: [{ nga: '09:00', deri: '14:00' }],
      vendet: ['Alfa', 'Beta'],
      komunat: [],
      arsyeja: 'Testimi i mbrojtjes',
      shenimet: [],
    },
  ]);
});

test('oraret e shkruara ndryshe', () => {
  for (const t of ['nga ora 9:00 deri në ora 10:30', 'prej orës 09:00 deri 10:30', 'nga ora 09:00-10:30', 'nga 09.00 – 10.30', 'ora (09:00 deri ne ora 10:30)']) assert.deepEqual(oraret(t), [{ nga: '09:00', deri: '10:30' }], t);
  assert.equal(oraret('nga ora 10:00 deri 10:15 dhe nga ora 13:45 deri 14:00').length, 2);
  assert.deepEqual(oraret('nga ora 9:0 deri 16:0'), [{ nga: '09:00', deri: '16:00' }]);
  assert.deepEqual(oraret('nga ora 9:00 deri 16:3'), []);
});

test('stacioni shkruhet gjithmonë njësoj', () => {
  for (const [para, pas] of [
    ['Nga TS TS 35/10 KV Gama do të ndërpritet:', 'TS 35/10 kV Gama'],
    ['NS Gama III 35/10[kV] Nga dalja 10 kV J07', 'TS 35/10 kV Gama III'],
    ['Nga NS 110/35/10 [kV] Gama 1 (H07) do të ndërprehet:', 'TS 110/35/10 kV Gama 1'],
    ['Nga 110/10(20)[kV] Gama 2 do të ndërpritet:', 'TS 110/10(20) kV Gama 2'],
    ['Nga stabilimenti Gama 10 [kV] do të ndërpritet:', 'TS 10 kV Gama'],
    ['Nga TS 35/10 kV Gama (Delta) do të ndërpritet: nga ora 10:00', 'TS 35/10 kV Gama (Delta)'],
  ]) assert.equal(stacioni(para), pas);
});

test('dalja dhe kodi i shkruar ndryshe', () => {
  for (const [t, emri, kodi] of [
    ['Dalja 10[kV] Kodra (kodi: 11112222) nga ora 09:00', 'Kodra', '11112222'],
    ['LP 10 kV J10 Lugu me Kod 11112222nga ora 10:00', 'J10 Lugu', '11112222'],
    ['Dalja 20 kV Dalja e 5-it (me kod:11112222)', 'Dalja e 5-it', '11112222'],
    ['Dalja 10kV J04 Lugu në stabilimentin Delta do të ndërpritet', 'J04 Lugu', null],
  ]) {
    const d = dalja(t);
    assert.deepEqual([d.emri, d.kodi], [emri, kodi], t);
  }
});

test('dy kode nën një emër janë dy dalje', () => {
  const [r, ...tjera] = nga(['Nga TS 35/20kV Gama do të ndërpritet:', 'Dalja 10kV J10 Lugu-Kodra (kodi: 11112222 & 11113333 ) prej orës 10:00 deri në ora 15:30', ...FUNDI]);
  assert.deepEqual(r.daljet.map((d) => [d.emri, d.kodi]), [['J10 Lugu-Kodra', '11112222'], ['J10 Lugu-Kodra', '11113333']]);
  assert.deepEqual([r.id, tjera.length], ['2027-03-10-11112222-1000', 0]);
});

test('kodi që mungon nxirret nga trafostacionet', () => {
  const [r] = nga(['Nga TS 35/10kV Gama', 'Në daljen 10 kV J03 Lugu do të ndërpritet: nga ora 10:30 deri në 11:30', 'TS 10/0.4 kV 11112222001-TS Një', 'NS 10/04[kV] Dy (kodi: 11112222002)', ...FUNDI]);
  assert.equal(r.id, '2027-03-10-11112222-1030-pjese');
  assert.deepEqual(r.trafostacionet, ['11112222001', '11112222002']);
  assert.deepEqual(r.shenimet, ['kod_nga_trafostacioni']);
});

test('dalje me orar të njëjtë janë një rekord, me orare të ndryshme janë disa', () => {
  const koka = 'Nga TS 35/10 kV Gama do të ndërpritet:';
  const bashke = nga([koka, 'Dalja 10 kV A1 me Kod 11112222', 'Dalja 10 kV B1 me Kod 11113333 nga ora 09:00 deri 10:00', ...FUNDI]);
  assert.deepEqual(bashke.map((r) => r.daljet.map((d) => d.kodi)), [['11112222', '11113333']]);
  const rresht = nga(['Nga TS 35/10 kV Gama do të ndërpritet: nga ora 09:00 deri 10:00Dalja 10 kV A1 me Kod 11112222 Dalja 10 kV B1 me Kod 11113333', ...FUNDI]);
  assert.deepEqual(rresht.map((r) => r.daljet.map((d) => d.kodi)), [['11112222', '11113333']]);
  const ndaras = nga([koka, 'Dalja 10 kV A1 (kodi: 11112222) nga ora 09:00 deri 10:00', 'Dalja 10 kV B1 (kodi: 11113333) nga ora 10:00 deri 11:00', ...FUNDI]);
  assert.deepEqual(ndaras.map((r) => r.id), ['2027-03-10-11112222-0900', '2027-03-10-11113333-1000']);
});

test('orari i pamundshëm nuk korrigjohet me hamendje', () => {
  const [r] = nga(['Nga TS 35/10 kV Gama do të ndërpritet:', 'Dalja 10 kV Lugu (kodi: 11112222) nga ora 14:45 deri 5:00', ...FUNDI]);
  assert.deepEqual([r.oraret, r.shenimet, r.id], [[], ['orar_i_dyshimte'], '2027-03-10-11112222-paore']);
});

test('pika e shkurtesës te arsyeja mbetet', () => {
  assert.equal(nga(['Nga TS 35/10 kV Gama', 'Dalja 10 kV Lugu', 'Arsyeja: Vendosja e shtyllave të T.M.'])[0].arsyeja, 'Vendosja e shtyllave të T.M.');
});

test('numrat e rrugës dhe të shtëpisë hiqen, datat mbeten', () => {
  for (const [para, pas] of [['156. Rr. Filan Fisteku 12', 'Rr. Filan Fisteku'], ['608 Filan Fisteku (3 konsumatorë)', 'Filan Fisteku'], ['Alfa p.n.', 'Alfa'], ['12 Maji', '12 Maji'], ['24. Maji', '24. Maji'], ['Rr. Filan Fisteku Hyr-A 2 -B-12', 'Rr. Filan Fisteku'], ['Alfa 2', 'Alfa 2']]) assert.equal(paNumra(para).v, pas, para);
});

test('vendet ndahen nga emrat e njerëzve', () => {
  const lista = ['Alfa, Alfa e Epërme, Rr. Filan Fisteku, TS e KEDS-it, TS-privat, Gazi Pronari, "ABC" SH.P.K. Gazi Pronari, Lagjja Re - Alfa, 12 Maji dhe Beta'];
  assert.deepEqual(ndajVendet(lista), { vendet: ['Alfa', 'Alfa e Epërme', 'Rr. Filan Fisteku', 'Lagjja Re - Alfa', '12 Maji', 'Beta'], pritje: ['Gazi Pronari', '"ABC" SH.P.K. Gazi Pronari'] });
});

test('emri pa "Rr." kalon vetëm kur dihet se është rrugë ose kur është miratuar', () => {
  assert.deepEqual(ndajVendet(['Filan Fisteku']).pritje, ['Filan Fisteku']);
  const rruget = new Set(rrugetNga(['156. Rr. Filan Fisteku 12, Rrugët: Dy Emra (një pjesë)']));
  assert.deepEqual(ndajVendet(['Filan Fisteku, Dy Emra'], { rruget }).vendet, ['Filan Fisteku', 'Dy Emra']);
  assert.deepEqual(ndajVendet(['TS-privat, Filan Fisteku'], { rruget }).vendet, []);
  assert.deepEqual(ndajVendet(['Filan Fisteku, Hoteli Gazi Pronari'], { miratuar: new Set(['filan fisteku']), ndreqje: new Map([['hoteli gazi pronari', 'Hoteli']]) }).vendet, ['Filan Fisteku', 'Hoteli']);
});

test('emrat te arsyeja dhe te dalja mbulohen', () => {
  assert.deepEqual(mbuloEmrat('Kyçja e konsumatorit Gazi Pronari në TS Alfa'), { teksti: 'Kyçja e konsumatorit […] në TS Alfa', pritje: ['Gazi Pronari'] });
  assert.equal(mbuloEmrat('Testimi i Mbrojtjes Rele në Fushë Kosova II').teksti, 'Testimi i Mbrojtjes Rele në Fushë Kosova II');
});

test('klienti, iniciali dhe personi përgjegjës nuk dalin te arsyeja', () => {
  const rruget = new Set(['shaban filani']);
  for (const [para, pas] of [
    ['Energjizimi i TS-it të ri për klientin Gazi mbi Pronari me PEE 1234', 'Energjizimi i TS-it të ri për klientin […] me PEE 1234'],
    ['Kyçja e klientit gazi pronari.', 'Kyçja e klientit […].'],
    ['Kyçja e klientit të ri', 'Kyçja e klientit të ri'],
    ['Testimi në stabilimentin G. Pronari', 'Testimi në stabilimentin […]'],
    ['Testimi në stabilimentin GPronari', 'Testimi në stabilimentin […]'],
    ['Testimi në stabilimentin Gazi P', 'Testimi në stabilimentin […]'],
    ['Kyçja e Gazi P. Pronari në TS', 'Kyçja e […] në TS'],
    // Shkurtesat e rrjetit, emrat e njohur dhe numrat romakë mbeten.
    ['Përforcimi i rrjetit T.M. Eliminimi i defekteve', 'Përforcimi i rrjetit T.M. Eliminimi i defekteve'],
    ['J11 Z. Industriale 2', 'J11 Z. Industriale 2'],
    ['J09 Sh. Filani', 'J09 Sh. Filani'],
    ['Zhvendosja e ormanit Tip A', 'Zhvendosja e ormanit Tip A'],
    ['TS Gjakova I', 'TS Gjakova I'],
  ]) assert.equal(mbuloEmrat(para, { rruget }).teksti, pas);
  const arsyeja = (t) => nga(['Nga TS 35/10 kV Gama', 'Dalja 10 kV Lugu', `Arsyeja: ${t}`])[0].arsyeja;
  assert.equal(arsyeja('Energjizimi i TS-it. - Personi përgjegjës Gazi Pronari me tel. 044 000 000'), 'Energjizimi i TS-it');
  assert.equal(arsyeja('Pastrim traseje,'), 'Pastrim traseje');
});

test('shifrat e konsumatorit dhe telefonat hiqen, kodet e rrjetit mbeten', () => {
  for (const [para, pas] of [
    ['Kyçja e konsumatorit DPZ - 9000000, sipas kërkesës', 'Kyçja e konsumatorit […], sipas kërkesës'],
    ['Konsumatori me shifër DGJ9000000 kërkoi ndërprerje', 'Konsumatori me […] kërkoi ndërprerje'],
    ['Kontakti 044 000 000', 'Kontakti […]'],
    ['Kyçja nr. 9000000', 'Kyçja nr. […]'],
    ['Punime në TS me kod 11112222001 të daljes 11112222', 'Punime në TS me kod 11112222001 të daljes 11112222'],
    ['ZT Nr. 10317 me dat. 09.07.2026, 1x240 mm2, M.26.01.028', 'ZT Nr. 10317 me dat. 09.07.2026, 1x240 mm2, M.26.01.028'],
  ]) assert.equal(mbuloEmrat(para).teksti, pas);
  assert.deepEqual(ndajVendet(['Alfa, Beta 044 000 000, DGJ9000000']).vendet, ['Alfa']);
});

test('dita e plotë: gjendjet, ID-të unike dhe skema', async () => {
  const html = ['Punime nga pala e tretë', 'Nga TS 35/10 kV Gama do të ndërpritet:', 'Dalja 10 kV Lugu (kodi: 11112222) nga ora 09:00 deri 10:00', ...FUNDI].map((r) => `<p>${r}</p>`).join('');
  const { dita } = ktheDiten('2027-03-10', { Gjilan: { gjendja: 'njoftim', lexuar: '2027-03-09T10:00:00Z', versionet: [{ lexuar: '2027-03-09T10:00:00Z', html: html + html }] }, Pejë: { gjendja: 'pa_njoftim', lexuar: '2027-03-09T10:00:05Z', versionet: [] } });
  assert.deepEqual(dita.rajonet, { Pejë: 'pa_njoftim', Gjilan: 'njoftim' });
  assert.deepEqual(dita.nderprerjet.map((x) => x.id), ['2027-03-10-11112222-0900']);
  const skema = JSON.parse(await readFile(new URL('../data/skema.json', import.meta.url), 'utf8')).$defs.nderprerja;
  for (const r of dita.nderprerjet) {
    assert.deepEqual(Object.keys(r).sort(), [...skema.required].sort());
    assert.match(r.id, new RegExp(skema.properties.id.pattern));
  }
});

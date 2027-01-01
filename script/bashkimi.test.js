// Njoftimet këtu janë të shpikura.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { ktheDiten } from './ktheje.js';
import { gabimet } from './skema.js';

const skema = JSON.parse(await readFile(new URL('../data/skema.json', import.meta.url), 'utf8'));
const DITA = '2027-03-12';
const KOHET = ['2027-03-10T09:17:00Z', '2027-03-10T17:17:00Z', '2027-03-11T09:17:00Z'];

const blloku = ({ kodi = '51112222', emri = 'Lugu', orari = 'nga ora 09:00 deri 12:00', vendet = 'Alfa, Beta', arsyeja = 'Ndërrimi i shtyllës', stacioni = 'Gama', lista = [] } = {}) =>
  [
    `Nga TS 35/10 kV ${stacioni}${lista.length ? '' : ` do të ndërpritet: ${orari}`}`,
    lista.length ? `Në daljen 10 kV ${emri} do të ndërpritet: ${orari}` : `Dalja 10 kV ${emri} me kod ${kodi}`,
    ...lista.map((k) => `TS 10/0.4 kV ${k}-TS Emri`),
    `Vendet: ${vendet}`,
    `Arsyeja: ${arsyeja}`,
  ]
    .map((r) => `<p>${r}</p>`)
    .join('');
const html = (...b) => `<p>Punime nga pala e tretë</p>${b.map(blloku).join('')}`;
const versionet = (...v) => v.map((h, i) => ({ lexuar: KOHET[i], html: h }));
const dita = (rajonet) => {
  const r = Object.fromEntries(Object.entries(rajonet).map(([k, v]) => [k, { gjendja: 'njoftim', lexuar: KOHET[v.length - 1], versionet: v }]));
  const d = ktheDiten(DITA, r).dita;
  assert.deepEqual(gabimet(d, skema), []);
  return d.nderprerjet;
};

test('dy kalime mbi të njëjtin njoftim japin një rekord, pa asnjë ndryshim', () => {
  const r = dita({ Pejë: versionet(html({}), html({})) });
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].ndryshimet, []);
});

test('e njëjta ndërprerje dy herë në njoftim është një rekord me vendet e të dyjave', () => {
  const r = dita({ Pejë: versionet(html({}, { vendet: 'Beta, Delta', arsyeja: 'Arsye e shkruar ndryshe' })) });
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].vendet, ['Alfa', 'Beta', 'Delta']);
});

test('i njëjti vend i shkruar ndryshe nuk është ndryshim, dhe komunat llogariten pas bashkimit', () => {
  const me = (vendet) => ({ stacioni: 'Mazgiti', vendet });
  const [r] = dita({ Pejë: versionet(html(me('Hade')), html(me('Fsh. Hade'))) });
  assert.deepEqual([r.vendet, r.komunat, r.ndryshimet], [['Hade'], ['Obiliq'], []]);
  const [b] = dita({ Pejë: versionet(html(me('Hade, Prugovc'), { ...me('Hade, Prugoci, Barileva'), arsyeja: 'Arsye tjetër' })) });
  assert.deepEqual([b.vendet, b.komunat], [['Hade', 'Prugoc', 'Barilevë'], ['Prishtinë', 'Obiliq']]);
});

test('e njëjta ndërprerje nën dy rajone mbetet te rajoni i vet', () => {
  const r = dita({ Prishtinë: versionet(html({})), Pejë: versionet(html({})) });
  assert.deepEqual(r.map((x) => x.rajoni), ['Pejë']);
});

test('dy ndalje të së njëjtës dalje janë një rekord me dy orare', () => {
  const r = dita({ Pejë: versionet(html({ orari: 'nga ora 15:45 deri 16:00' }, { orari: 'nga ora 09:00 deri 09:15' })) });
  assert.deepEqual(r.map((x) => [x.id, x.oraret.length]), [[`${DITA}-51112222-0900`, 2]]);
});

test('dy stacione që bien në të njëjtën kohë mbeten dy rekorde', () => {
  const bie = (emri, vendet) => `<p>Nga TS 110/35/10 kV Gama do të ndërpritet:</p><p>NS 35/10 kV ${emri} dhe pa tension mbesin të gjitha daljet 10 kV prej orës 10:00 deri 15:00</p><p>Vendet: ${vendet}</p><p>Arsyeja: Mirëmbajtje</p>`;
  const r = dita({ Pejë: versionet(html() + bie('Alfa I', 'Zeta, Eta') + bie('Alfa II', 'Teta, Jota') + bie('Alfa II', 'Teta, Jota')) });
  assert.deepEqual(r.map((x) => [x.stacioni, x.daljet.length, x.vendet.join()]), [
    ['TS 35/10 kV Alfa I', 0, 'Zeta,Eta'],
    ['TS 35/10 kV Alfa II', 0, 'Teta,Jota'],
  ]);
});

test('ndërprerjet e ndryshme nuk bashkohen', () => {
  const r = dita({
    Pejë: versionet(
      html(
        {},
        { kodi: '51113333', emri: 'Kodra' },
        { orari: 'nga ora 11:00 deri 15:00', arsyeja: 'Punë tjetër' },
        { lista: ['51112222001'] },
        { lista: ['51112222002'] },
        // i njëjti kod, i shkruar gabim te një dalje krejt tjetër
        { emri: 'Mali', stacioni: 'Omega', vendet: 'Zeta' },
      ),
    ),
  });
  assert.equal(r.length, 6);
  assert.equal(new Set(r.map((x) => x.id)).size, 6);
});

test('ndryshimi i orarit e mban ID-në dhe shënohet', () => {
  const [r, ...tjera] = dita({ Pejë: versionet(html({}), html({ orari: 'nga ora 10:00 deri 12:00' })) });
  assert.deepEqual(tjera, []);
  assert.equal(r.id, `${DITA}-51112222-0900`);
  assert.deepEqual(r.oraret, [{ nga: '10:00', deri: '12:00' }]);
  assert.deepEqual(r.ndryshimet, [{ lexuar: KOHET[1], fusha: 'oraret', para: [{ nga: '09:00', deri: '12:00' }], pas: [{ nga: '10:00', deri: '12:00' }] }]);
});

test('ndërprerja e hequr mbetet e shënuar, dhe kthimi e rikthen', () => {
  const b = { kodi: '51113333', emri: 'Kodra' };
  const hequr = dita({ Pejë: versionet(html({}, b), html({})) });
  assert.deepEqual(hequr.map((x) => x.gjendja), ['planifikuar', 'hequr']);
  const kthyer = dita({ Pejë: versionet(html({}, b), html({}), html({}, b)) });
  assert.deepEqual(kthyer.map((x) => x.gjendja), ['planifikuar', 'planifikuar']);
  assert.deepEqual(kthyer[1].ndryshimet.map((n) => n.pas), ['hequr', 'planifikuar']);
});

test('çka zhduket para se të kalojë dita është hequr, çka zhduket më vonë jo', () => {
  const b = { kodi: '51113333', emri: 'Kodra' };
  const pasDites = (h) => ({ lexuar: '2027-03-14T09:17:00Z', html: h });
  assert.equal(dita({ Pejë: versionet(html({}), null) })[0].gjendja, 'hequr');
  assert.equal(dita({ Pejë: [...versionet(html({})), pasDites(null)] })[0].gjendja, 'planifikuar');
  assert.deepEqual(dita({ Pejë: [...versionet(html({}, b)), pasDites(html({}))] }).map((x) => [x.gjendja, x.ndryshimet.length]), [['planifikuar', 0], ['planifikuar', 0]]);
});

test('teksti që nuk lexohet më nuk quhet i hequr', () => {
  const b = { kodi: '51113333', emri: 'Kodra' };
  const paKuptim = '<p>Njoftim i ri në një formë që skripti nuk e njeh.</p>';
  assert.equal(dita({ Pejë: versionet(html({}), paKuptim) })[0].gjendja, 'planifikuar');
  const gjysme = `${html({})}<p>Kodra (51113333) po ashtu pa rrymë paradite.</p>`;
  assert.deepEqual(dita({ Pejë: versionet(html({}, b), gjysme) }).map((x) => x.gjendja), ['planifikuar', 'planifikuar']);
  assert.equal(dita({ Pejë: versionet(html({}), '<p>&nbsp;</p>') })[0].gjendja, 'hequr');
});

test('rekordi i ri nuk ia ndërron ID-në të vjetrit, as kur del nën rajon tjetër', () => {
  const gabim = html({ emri: 'Mali', stacioni: 'Omega', vendet: 'Zeta' });
  const para = dita({ Pejë: versionet(html({})) });
  const pas = dita({ Pejë: versionet(html({})), Prishtinë: [{ lexuar: KOHET[2], html: gabim }] });
  assert.equal(pas.length, 2);
  assert.equal(pas.find((x) => x.rajoni === 'Pejë').id, para[0].id);
  assert.equal(pas.find((x) => x.rajoni === 'Prishtinë').id, `${para[0].id}-2`);
});

test('pa kod, ID-ja e merr rajonin e vet, por nuk ndërron pasi është publikuar', () => {
  const pa = '<p>Nga TS 110/35/10 kV Prizreni 9 do të ndërpritet:</p><p>L.P 35kV H08 Alfa prej orës 10:00 deri 14:30</p><p>Vendet: Alfa</p><p>Arsyeja: Punime</p>';
  const ne = (koha) => [{ lexuar: koha, html: pa }];
  const id = (r) => r.map((x) => [x.id, x.rajoni]);
  assert.deepEqual(id(dita({ Prishtinë: ne('2027-03-10T09:17:00Z'), Prizren: ne('2027-03-10T09:17:09Z') })), [[`${DITA}-pakod-prizren-1000`, 'Prizren']]);
  assert.deepEqual(id(dita({ Prishtinë: ne('2027-03-10T09:17:00Z'), Prizren: ne('2027-03-10T17:17:00Z') })), [[`${DITA}-pakod-prishtine-1000`, 'Prizren']]);
});

test('njoftimi që kalon nga një rajon te tjetri mbetet një rekord i planifikuar', () => {
  const r = dita({ Prishtinë: versionet(html({}), null), Pejë: versionet(html({})) });
  assert.deepEqual(r.map((x) => [x.rajoni, x.gjendja]), [['Pejë', 'planifikuar']]);
});

test('lista që zgjerohet është ndryshim, lista krejt tjetër është ndërprerje tjetër', () => {
  const a = { lista: ['51112222001', '51112222002'] };
  const zgjeruar = dita({ Pejë: versionet(html(a), html({ lista: [...a.lista, '51112222003'] })) });
  assert.deepEqual(zgjeruar.map((x) => [x.gjendja, x.ndryshimet.map((n) => n.fusha)]), [['planifikuar', ['trafostacionet']]]);
  const tjeter = dita({ Pejë: versionet(html(a), html({ lista: ['51112222009'], orari: 'nga ora 13:00 deri 15:00' })) });
  assert.deepEqual(tjeter.map((x) => x.gjendja), ['hequr', 'planifikuar']);
});

test('kur lista ndahet në dy orare, pjesa me orarin e vjetër e mban ID-në', () => {
  const a = html({ lista: ['51112222001', '51112222002'] });
  const b = html({ lista: ['51112222001'], orari: 'nga ora 09:30 deri 12:00' }, { lista: ['51112222002'] });
  const r = dita({ Pejë: versionet(a, b) });
  assert.deepEqual(r.map((x) => [x.id, x.oraret[0].nga, x.trafostacionet]), [
    [`${DITA}-51112222-0900-pjese`, '09:00', ['51112222002']],
    [`${DITA}-51112222-0930-pjese`, '09:30', ['51112222001']],
  ]);
});

test('emri që pret miratim numërohet një herë, edhe kur del në dy versione', () => {
  const h = html({ vendet: 'Gazi Pronari' });
  const v = versionet(h, html({ vendet: 'Gazi Pronari', arsyeja: 'Arsye tjetër' }));
  const { dita: d, pritje } = ktheDiten(DITA, { Pejë: { gjendja: 'njoftim', lexuar: KOHET[1], versionet: v } });
  assert.deepEqual(pritje, [{ rajoni: 'Pejë', emri: 'Gazi Pronari' }]);
  assert.ok(!JSON.stringify(d).includes('Gazi Pronari'));
});

test('ndërprerja që shtohet më vonë është rekord i ri', () => {
  const r = dita({ Pejë: versionet(html({}), html({}, { kodi: '51113333', emri: 'Kodra' })) });
  assert.deepEqual(r.map((x) => [x.id, x.ndryshimet.length]), [[`${DITA}-51112222-0900`, 0], [`${DITA}-51113333-0900`, 0]]);
});

// Ndërprerjet këtu janë të shpikura, edhe emrat, edhe kodet.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { RAJONET as RAJONET_E_KEDSIT } from '../script/keds.js';
import { RAJONET, eRadhes, esc, etiketa, grupet, kurU, listaHtml, mesazhet, neKosove, pershkruaj, propozimi, rreshti, shtoDite } from './faqja.js';

const nderprerja = (ndryshe = {}) => ({
  id: '2027-03-12-51112222-0900',
  rajoni: 'Pejë',
  stacioni: 'TS 110/10 kV Gama',
  daljet: [{ emri: 'Lugu', kodi: '51112222' }],
  oraret: [{ nga: '09:00', deri: '12:00' }],
  vendet: ['Alfa', 'Beta e Epërme', 'Rr. Filan Fisteku', 'Çelta', 'Dardania 2'],
  komunat: ['Istog'],
  arsyeja: 'Punime në linjë',
  shenimet: [],
  gjendja: 'planifikuar',
  ndryshimet: [],
  ...ndryshe,
});
const krejtLexuar = (ndryshe = {}) => ({ data: '2027-03-12', rajonet: { ...Object.fromEntries(RAJONET.map((q) => [q, 'pa_njoftim'])), ...ndryshe }, ne_kontroll: 0, nderprerjet: [] });

test('rajonet janë po ato që i lexon skripti', () => {
  assert.deepEqual([...RAJONET].sort(), Object.keys(RAJONET_E_KEDSIT).sort());
});

test('ora është ajo e Kosovës, dimër e verë, edhe kur ndërrohet viti', () => {
  assert.deepEqual(neKosove(new Date('2026-12-31T23:30:00Z')), { data: '2027-01-01', ora: '00:30' });
  assert.deepEqual(neKosove(new Date('2027-07-01T10:05:00Z')), { data: '2027-07-01', ora: '12:05' });
  assert.equal(shtoDite('2026-12-31', 1), '2027-01-01');
  assert.equal(shtoDite('2028-02-28', 1), '2028-02-29');
});

test('ndërprerja e njëjtë thotë tjetër gjë para, gjatë dhe pas orarit', () => {
  const r = nderprerja();
  const si = (ora, eshteSot = true) => Object.values(pershkruaj(r, eshteSot, ora));
  assert.deepEqual(si('08:59'), ['vone', 'ndalet', '09:00', 'deri në 12:00']);
  assert.deepEqual(si('09:00'), ['tani', 'kthehet', '12:00', 'pa rrymë që nga 09:00']);
  assert.deepEqual(si('11:59'), ['tani', 'kthehet', '12:00', 'pa rrymë që nga 09:00']);
  assert.deepEqual(si('12:00'), ['mbaroi', 'deri në', '12:00', 'ishte pa rrymë që nga 09:00']);
  // Nesër nuk ka "tani", sado që të jetë ora.
  assert.deepEqual(si('10:00', false), ['vone', 'ndalet', '09:00', 'deri në 12:00']);
});

test('kur rryma ndalet dy herë, thuhet edhe hera tjetër', () => {
  const r = nderprerja({ oraret: [{ nga: '13:45', deri: '14:00' }, { nga: '09:00', deri: '09:15' }] });
  const si = (ora) => Object.values(pershkruaj(r, true, ora)).slice(0, 4).join(' | ');
  assert.equal(si('08:00'), 'vone | ndalet | 09:00 | deri në 09:15, pastaj 13:45 deri 14:00');
  assert.equal(si('09:05'), 'tani | kthehet | 09:15 | pa rrymë që nga 09:00, pastaj 13:45 deri 14:00');
  assert.equal(si('11:00'), 'vone | ndalet | 13:45 | deri në 14:00');
  assert.equal(si('15:00'), 'mbaroi | deri në | 14:00 | ishte pa rrymë që nga 13:45');
});

test('e hequra, e ndryshuara dhe ajo pa orar dallohen', () => {
  assert.deepEqual(Object.values(pershkruaj(nderprerja({ gjendja: 'hequr' }), true, '10:00')), ['hequr', 'u hoq', '09:00', 'KEDS-i e hoqi nga njoftimi. Orari ishte 09:00 deri 12:00']);
  assert.equal(pershkruaj(nderprerja({ oraret: [] }), true, '10:00').grupi, 'paOrar');
  const ndryshuar = nderprerja({ ndryshimet: [{ fusha: 'oraret', para: [{ nga: '08:00', deri: '11:00' }] }] });
  assert.match(pershkruaj(ndryshuar, true, '10:00').teksti, /Orari ndryshoi, më parë ishte 08:00 deri 11:00$/);
});

test('grupet dalin sipas asaj që duhet më shumë', () => {
  const me = (nga, deri, t = {}) => nderprerja({ oraret: [{ nga, deri }], ...t });
  const g = grupet([me('06:00', '07:00'), me('15:00', '16:00'), me('09:00', '13:00'), me('09:00', '12:30'), me('08:00', '10:00'), me('09:00', '14:00', { gjendja: 'hequr' }), nderprerja({ oraret: [] })], true, '12:00');
  assert.deepEqual(
    g.map((x) => [x.titulli, ...x.rreshtat.map((y) => y.koha)]),
    [['Tani pa rrymë', '12:30', '13:00'], ['Orari nuk dihet', '?'], ['Më vonë sot', '15:00'], ['Orari mbaroi', '10:00', '07:00'], ['KEDS-i i hoqi', '09:00']],
  );
  assert.deepEqual(grupet([me('09:00', '13:00')], false, '12:00').map((x) => x.titulli), ['Pa rrymë këtë ditë']);
  assert.deepEqual(grupet([], true, '12:00'), []);
});

test('rreshti e vë vendin e kërkuar të parin dhe i jep të tjerat kur hapet', () => {
  const x = { r: nderprerja(), ...pershkruaj(nderprerja(), true, '10:00') };
  assert.match(rreshti(x), /<b>Alfa, Beta e Epërme, Rr\. Filan Fisteku<\/b> <span>dhe 2 vende të tjera, pa rrymë që nga 09:00<\/span>/);
  assert.match(rreshti(x, { kerkuar: (v) => v.startsWith('Dardania'), meRajon: true }), /<b>Dardania 2, Alfa, Beta e Epërme<\/b>.*<span>Komuna: Istog<\/span>/);
  assert.match(rreshti({ ...x, r: nderprerja({ komunat: ['Istog', 'Klinë'] }) }), /Komunat: Istog, Klinë/);
  assert.match(rreshti({ ...x, r: nderprerja({ komunat: [] }) }, { meRajon: true }), /Rajoni: Pejë/);
  assert.doesNotMatch(rreshti({ ...x, r: nderprerja({ komunat: [] }) }), /Rajoni|Komuna/);
  assert.match(rreshti(x), /Dalja Lugu, kodi 51112222\. Stacioni Gama\./);
  const me4 = { ...x, r: nderprerja({ vendet: ['A1', 'B2', 'C3', 'D4'] }) };
  assert.match(rreshti(me4), /dhe 1 vend tjetër,/);
});

test('rreshti pa vende thotë çka dihet', () => {
  const me = (ndryshe) => rreshti({ r: nderprerja({ vendet: [], ...ndryshe }), ...pershkruaj(nderprerja(), true, '10:00') });
  assert.match(me(), /<b>Dalja Lugu<\/b>/);
  assert.match(me({ daljet: [] }), /<b>Stacioni Gama<\/b>.*Ndalet krejt stacioni Gama\./);
  assert.match(me({ daljet: [], stacioni: null }), /<b>Vend i pashkruar<\/b>/);
  assert.match(me({ shenimet: ['emra_te_panjohur'] }), /Kjo listë mund të mos jetë e plotë/);
});

test('teksti i huaj nuk bëhet kod i faqes', () => {
  const keq = '<img src=x onerror=alert(1)>"\'&';
  assert.doesNotMatch(esc(keq), /[<>"']/);
  const r = nderprerja({ vendet: [keq], arsyeja: keq, stacioni: keq, daljet: [{ emri: keq, kodi: keq }], oraret: [{ nga: keq, deri: 'z' }] });
  for (const html of [listaHtml(grupet([r], false, ''), { meRajon: true, kerkuar: () => true }), propozimi({ emri: keq, komunat: [keq], shkrimi: keq }, 0, true, keq), ...mesazhet(krejtLexuar(), { kerkimi: keq, eshteSot: true, gjetur: 0 }), ...mesazhet(krejtLexuar(), { vendi: { emri: keq, komunat: [keq] }, eshteSot: true, gjetur: 0, pastaj: keq, neKomune: 1 })]) assert.doesNotMatch(html, /<img/);
});

test('kur lista është bosh, faqja nuk thotë që rryma ka', () => {
  const m = (dita, si) => mesazhet(dita, { eshteSot: true, gjetur: 0, ...si }).join('\n');
  assert.match(m(krejtLexuar()), /nuk ka njoftuar asnjë ndërprerje për sot\..*defekt.*0800 791 00/);
  assert.match(m(krejtLexuar(), { rajoni: 'Gjilan' }), /për sot në rajonin Gjilan/);
  assert.match(m(krejtLexuar(), { eshteSot: false }), /për nesër\.<\/b> Njoftimi mund të dalë edhe më vonë/);
  assert.match(m(undefined), /Për sot nuk kemi të dhëna/);
  assert.match(m(krejtLexuar(), { kerkimi: 'Omega' }), /„Omega“ nuk del te ndërprerjet e njoftuara për sot.*Provo me lagjen, me fshatin ose me komunën/);
  assert.match(m(krejtLexuar(), { kerkimi: 'Omega', pastaj: 'nesër' }), /Por del nesër\./);
  assert.equal(m(krejtLexuar(), { gjetur: 3 }), '');
});

test('për vendin e zgjedhur thuhet kur del, ose ku shikohet më tej', () => {
  const vendi = { emri: 'Alfa', komunat: ['Istog'] };
  const m = (si) => mesazhet(krejtLexuar(), { vendi, kerkimi: 'Alfa, Istog', eshteSot: true, gjetur: 0, ...si }).join('\n');
  assert.match(m(), /„Alfa, Istog“ nuk del te ndërprerjet e njoftuara për sot\.<\/b> Nëse nuk ke rrymë, mund të jetë defekt/);
  assert.match(m({ eshteSot: false }), /për nesër\.<\/b> Njoftimi mund të dalë edhe më vonë/);
  assert.match(m({ pastaj: 'nesër nga 09:00 deri në 12:00' }), /Por del nesër nga 09:00 deri në 12:00\./);
  assert.match(m({ neKomune: 3 }), /<button type="button" data-komuna="Istog">Shiko krejt komunën Istog \(3\)<\/button>/);
  assert.doesNotMatch(m(), /<button/);
  assert.match(m({ vendi: { emri: 'Istog', komunat: ['Istog'], krejt: true } }), /<b>Komuna Istog nuk del/);
  assert.equal(m({ gjetur: 1 }), '');
  // Komuna që njoftimet nuk e përmendin kurrë: as "defekt", as numri i KEDS-it.
  const veri = { emri: 'Leposaviq', komunat: ['Leposaviq'], krejt: true, paNjoftim: true };
  assert.equal(m({ vendi: veri }), '<p><b>Komuna Leposaviq: nuk dimë kur ndalet rryma.</b> Njoftimet e KEDS-it nuk e përmendin këtë komunë.</p>');
  assert.match(m({ vendi: veri, pastaj: 'nesër nga 09:00 deri në 12:00' }), /Por del nesër/);
  // Kur njoftimi i rajonit të vet nuk u lexua, nuk guxon të thuhet që është defekt.
  const paLexuar = (rajoni) => mesazhet(krejtLexuar({ Pejë: 'gabim' }), { vendi: { ...vendi, rajoni }, eshteSot: true, gjetur: 0 }).join('\n');
  assert.match(paLexuar('Pejë'), /„Alfa, Istog“ nuk del te ndërprerjet e njoftuara për sot, por lista nuk është e plotë/);
  assert.doesNotMatch(paLexuar('Pejë'), /defekt/);
  assert.match(paLexuar('Gjilan'), /defekt/);
});

test('propozimi e thotë komunën, shkrimin që u gjet dhe ndërprerjen e radhës', () => {
  const ditet = [
    { data: '2027-03-11', nderprerjet: [nderprerja({ oraret: [{ nga: '06:00', deri: '07:00' }] })] },
    { data: '2027-03-12', nderprerjet: [nderprerja({ gjendja: 'hequr' }), nderprerja({ oraret: [{ nga: '13:00', deri: '14:00' }] }), nderprerja()] },
    { data: '2027-03-13', nderprerjet: [nderprerja()] },
    { data: '2027-03-15', nderprerjet: [nderprerja({ vendet: ['Omega'], oraret: [] })] },
  ];
  const alfa = { emri: 'Alfa', tjera: [], komunat: ['Istog'] };
  const radha = (ora, h = alfa) => eRadhes(ditet, h, '2027-03-12', ora)?.teksti;
  assert.equal(radha('08:00'), 'sot nga 09:00 deri në 12:00');
  assert.equal(radha('10:00'), 'pa rrymë deri në 12:00');
  assert.equal(radha('12:00'), 'sot nga 13:00 deri në 14:00');
  assert.equal(radha('15:00'), 'nesër nga 09:00 deri në 12:00');
  assert.equal(radha('15:00', { ...alfa, emri: 'Omega' }), 'më 15 mars, pa orar të qartë');
  assert.equal(radha('15:00', { ...alfa, emri: 'Gama' }), undefined);
  assert.match(propozimi({ ...alfa, shkrimi: 'Alfakeq' }, 2, false, 'nesër'), /^<li role="option" id="p2" aria-selected="false"><b>Alfa<\/b> <span>Istog, edhe „Alfakeq“, nesër<\/span><\/li>$/);
  assert.match(propozimi({ emri: 'Istog', komunat: ['Istog'], krejt: true }, 0, true), /<b>Istog<\/b> <span>krejt komuna<\/span>/);
  assert.match(propozimi({ emri: 'Te Ura', komunat: [], rajoni: 'Pejë' }, 0, true), /<span>rajoni Pejë<\/span>/);
  assert.equal(etiketa(alfa), 'Alfa, Istog');
  assert.equal(etiketa({ emri: 'Te Ura', komunat: [], rajoni: 'Pejë' }), 'Te Ura, Pejë');
});

test('leximi i paplotë tregohet, edhe kur ka ndërprerje të tjera', () => {
  const m = (dita, si) => mesazhet(dita, { eshteSot: true, gjetur: 2, ...si }).join('\n');
  assert.match(m(krejtLexuar({ Pejë: 'gabim', Gjilan: 'gabim' })), /Nuk u lexuan njoftimet për: Pejë, Gjilan/);
  // Kur rajoni nuk u lexua, nuk guxon të thuhet që nuk ka ndërprerje.
  const pejë = m(krejtLexuar({ Pejë: 'gabim' }), { gjetur: 0, rajoni: 'Pejë' });
  assert.match(pejë, /Nuk u lexuan njoftimet për: Pejë/);
  assert.doesNotMatch(pejë, /nuk ka njoftuar/);
  assert.equal(m(krejtLexuar({ Pejë: 'gabim' }), { rajoni: 'Gjilan' }), '');
  assert.match(m(krejtLexuar({ Pejë: 'njoftim_bosh' })), /pa tekst për: Pejë/);
  // As kur njoftimi doli bosh, as kur një ndërprerje pret kontrollin.
  for (const dita of [krejtLexuar({ Pejë: 'njoftim_bosh' }), krejtLexuar({ Pejë: 'njoftim' }), { ...krejtLexuar(), ne_kontroll: 1 }]) {
    const t = m(dita, { gjetur: 0, rajoni: 'Pejë' });
    assert.match(t, /lista nuk është e plotë/);
    assert.doesNotMatch(t, /nuk ka njoftuar/);
  }
  assert.match(m({ ...krejtLexuar(), ne_kontroll: 1 }), /Një pjesë e njoftimeve për këtë ditë nuk u lexua dot/);
  // Pejën e lexuam në mëngjes, kurse mbrëmë nuk u përgjigj.
  const vonuar = { ...krejtLexuar(), vonuar: { Pejë: '2027-03-12T05:37:00Z' } };
  const tani = new Date('2027-03-12T18:00:00Z');
  const t = m(vonuar, { gjetur: 0, rajoni: 'Pejë', tani });
  assert.match(t, /nuk u përgjigj për: Pejë \(lexuar sot në 06:37\)/);
  assert.doesNotMatch(t, /nuk ka njoftuar/);
  assert.doesNotMatch(m(vonuar, { gjetur: 0, tani }), /nuk ka njoftuar/);
  assert.match(m(vonuar, { gjetur: 0, rajoni: 'Gjilan', tani }), /nuk ka njoftuar asnjë ndërprerje për sot në rajonin Gjilan/);
  // Faqja e ruajtur para disa ditësh nuk e di çka doli më vonë.
  for (const rajoni of [null, 'Gjilan']) assert.match(m({ ...krejtLexuar(), vjeter: true }, { gjetur: 0, rajoni }), /^<p><b>Këtu nuk del asnjë ndërprerje për sot, por lista nuk është e plotë\.<\/b><\/p>$/);
});

test('koha e leximit thuhet si e thonë njerëzit', () => {
  const tani = new Date('2027-03-12T12:00:00Z');
  assert.equal(kurU('2027-03-12T05:37:00Z', tani), 'sot në 06:37');
  assert.equal(kurU('2027-03-11T17:23:00Z', tani), 'dje në 18:23');
  assert.equal(kurU('2027-03-01T17:23:00Z', tani), 'më 1 mars në 18:23');
  assert.equal(kurU('2027-03-01', tani), 'më 1 mars');
});

test('skripti hapet edhe në telefona të vjetër', async () => {
  for (const emri of ['gjuha.js', 'kerkimi.js', 'faqja.js', 'lagjja.js', 'butonat.js', 'harta.js', 'sw.js']) {
    const kodi = (await readFile(new URL(emri, import.meta.url), 'utf8')).replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(kodi, /\(\?<[=!]|\.at\(|findLast|toSorted|structuredClone|Object\.groupBy|\?\?=|\|\|=|&&=/, emri);
  }
});

// Ndërprerjet këtu janë të shpikura, edhe emrat, edhe kodet.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { RAJONET as RAJONET_E_KEDSIT } from '../script/keds.js';
import { RAJONET, celesi, celesiIVendit, esc, filtro, grupet, kaKerkim, kurU, listaHtml, meFjale, mesazhet, neKosove, pershkruaj, rreshti, shtoDite } from './faqja.js';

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
  assert.equal(meFjale('2027-02-03'), '3 shkurt');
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

test('kërkimi e gjen vendin pa theks, me mbaresë tjetër dhe në cilindo rajon', () => {
  const lista = [nderprerja(), nderprerja({ id: 'b', rajoni: 'Gjilan', vendet: ['Gama'] })];
  const gjen = (q, rajoni = null) => filtro(lista, rajoni, q).map((r) => r.rajoni).join();
  for (const q of ['çelta', 'CELTA', 'Celtë', ' beta ', 'filan fisteku', 'fisteku', 'dardania 2']) assert.equal(gjen(q), 'Pejë', q);
  assert.equal(gjen('gama', 'Pejë'), 'Gjilan'); // rajoni i zgjedhur nuk e fsheh vendin e kërkuar
  assert.equal(gjen('elta'), ''); // kërkohet nga fillimi i fjalës
  assert.equal(gjen('dardania 3'), '');
  assert.equal(gjen('b'), 'Pejë,Gjilan'); // një shkronjë nuk është kërkim
  assert.equal(kaKerkim(' b '), false);
  assert.equal(celesi('Vragolli – Çarshia'), 'vragoli carshia');
});

test('kërkimi e gjen vendin edhe me shkrimin tjetër', () => {
  const lista = [nderprerja({ vendet: ['Prugoc', 'Llapllasellë (një pjesë)', 'Çagllavicë', 'Lupç i Poshtëm', 'Kodra e Trimave', 'Vërbicë e Zhegovcit'] })];
  const gjen = (q) => filtro(lista, null, q, { Llapllasellë: ['Laplje Selo'] }).length;
  for (const q of ['Prugovc', 'Prugovcit', 'Qagllavica', 'Lupqi i ulët', 'Lupç i', 'kodra e tri', 'Laplje Selo', 'laplje', 'Vërbica e Zhegocit']) assert.equal(gjen(q), 1, q);
  for (const q of ['Prugova', 'Selo i Ri', 'i poshtëm Lupç']) assert.equal(gjen(q), 0, q);
  assert.equal(celesiIVendit('Hallaqi i Ulët II'), celesiIVendit('Hallaç i Poshtëm 2'));
});

test('kërkimi sipas komunës', () => {
  const me = (id, komunat, t) => nderprerja({ id, komunat, vendet: ['Alfa'], rajoni: 'Prishtinë', ...t });
  const lista = [me('a', ['Podujevë']), me('b', ['Obiliq', 'Prishtinë']), me('c', ['Drenas']), me('pa', [], { stacioni: 'TS 220/35/10 kV Podujeva' }), me('fshati', ['Klinë'], { vendet: ['Obiliq i Ri'] })];
  const gjen = (q) => filtro(lista, null, q).map((r) => r.id).join();
  assert.equal(gjen('Obiliq'), 'b,fshati');
  assert.equal(gjen('kastrioti'), 'b'); // komuna me dy emra
  assert.equal(gjen('gllogoc'), 'c');
  // Kur komuna nuk dihet, ndërprerja del te rajoni dhe te stacioni i vet, që të mos fshihet.
  assert.equal(gjen('podujeva'), 'a,pa');
  assert.equal(gjen('Prishtina'), 'b,pa');
  assert.equal(gjen('Podu'), 'a,pa');
  assert.equal(gjen('Istog'), '');
});

test('rreshti e vë vendin e kërkuar të parin dhe i jep të tjerat kur hapet', () => {
  const x = { r: nderprerja(), ...pershkruaj(nderprerja(), true, '10:00') };
  assert.match(rreshti(x), /<b>Alfa, Beta e Epërme, Rr\. Filan Fisteku<\/b> <span>dhe 2 vende të tjera, pa rrymë që nga 09:00<\/span>/);
  assert.match(rreshti(x, { kerkimi: 'dardani', meRajon: true }), /<b>Dardania 2, Alfa, Beta e Epërme<\/b>.*<span>Komuna: Istog<\/span>/);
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
  for (const html of [listaHtml(grupet([r], false, ''), { meRajon: true, kerkimi: keq }), ...mesazhet(krejtLexuar(), { kerkimi: keq, eshteSot: true, gjetur: 0 })]) assert.doesNotMatch(html, /<img/);
});

test('kur lista është bosh, faqja nuk thotë që rryma ka', () => {
  const m = (dita, si) => mesazhet(dita, { eshteSot: true, gjetur: 0, ...si }).join('\n');
  assert.match(m(krejtLexuar()), /nuk ka njoftuar asnjë ndërprerje për sot\..*defekt.*0800 791 00/);
  assert.match(m(krejtLexuar(), { rajoni: 'Gjilan' }), /për sot në rajonin Gjilan/);
  assert.match(m(krejtLexuar(), { eshteSot: false }), /për nesër\.<\/b> Njoftimi mund të dalë edhe më vonë/);
  assert.match(m(undefined), /Për sot nuk kemi të dhëna/);
  assert.match(m(krejtLexuar(), { kerkimi: 'Omega' }), /„Omega“ nuk del te ndërprerjet e njoftuara për sot.*Provo me komunën/);
  assert.match(m(krejtLexuar(), { kerkimi: 'Omega', neser: 1 }), /Por del nesër/);
  assert.equal(m(krejtLexuar(), { gjetur: 3 }), '');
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
});

test('koha e leximit thuhet si e thonë njerëzit', () => {
  const tani = new Date('2027-03-12T12:00:00Z');
  assert.equal(kurU('2027-03-12T05:37:00Z', tani), 'sot në 06:37');
  assert.equal(kurU('2027-03-11T17:23:00Z', tani), 'dje në 18:23');
  assert.equal(kurU('2027-03-01T17:23:00Z', tani), 'më 1 mars në 18:23');
  assert.equal(kurU('2027-03-01', tani), 'më 1 mars');
});

test('skripti hapet edhe në telefona të vjetër', async () => {
  const kodi = (await readFile(new URL('./faqja.js', import.meta.url), 'utf8')).replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(kodi, /\(\?<[=!]|\.at\(|findLast|toSorted|structuredClone|Object\.groupBy/);
});

// Ndërprerjet këtu janë të shpikura, edhe emrat, edhe kodet.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { RAJONET } from './faqja.js';
import { bashko, ditetHtml, gjendjaSot, historia, kohezgjatja, mbaroi, tabelaHtml, vitiHtml } from './lagjja.js';
import { mbush } from './ndertoj.js';

const alfa = { emri: 'Alfa', tjera: ['Alfova'], komunat: ['Istog'], rajoni: 'Pejë' };
const nderprerja = (data, oraret, ndryshe = {}) => ({
  id: `${data}-51112222-0900`,
  data,
  rajoni: 'Pejë',
  lloji: 'siguria',
  stacioni: 'TS 110/10 kV Gama',
  daljet: [{ emri: 'J06 Lugu', kodi: '51112222' }],
  shtrirja: 'dalja',
  oraret: oraret.split(' ').filter(Boolean).map((o) => ({ nga: o.slice(0, 5), deri: o.slice(6) })),
  vendet: ['Alfa', 'Beta'],
  komunat: ['Istog'],
  arsyeja: 'Punime në linjë',
  shenimet: [],
  gjendja: 'planifikuar',
  ...ndryshe,
});
const dita = (nderprerjet = [], ndryshe = {}) => ({ data: '2027-03-12', rajonet: Object.fromEntries(RAJONET.map((q) => [q, 'pa_njoftim'])), ne_kontroll: 0, nderprerjet, ...ndryshe });
const sot = (oraret, ndryshe) => nderprerja('2027-03-12', oraret, ndryshe);
const paHtml = (t) => t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('ora numërohet një herë, edhe kur dy ndërprerje bien në të njëjtën kohë', () => {
  const o = (t) => bashko(sot(t).oraret).map(([a, b]) => (b - a) / 60);
  assert.deepEqual(o('09:00-12:00 11:00-13:00'), [4]);
  assert.deepEqual(o('13:00-14:30 11:30-13:00'), [3]); // njëra pas tjetrës
  assert.deepEqual(o('09:00-17:00 10:00-11:00'), [8]); // njëra brenda tjetrës
  assert.deepEqual(o('11:00-12:00 13:00-14:00'), [1, 1]);
  assert.deepEqual(o(''), []);
  assert.deepEqual([3990, 300, 45, 61, 0].map(kohezgjatja), ['66 orë e 30 minuta', '5 orë', '45 minuta', '1 orë e 1 minutë', '0 orë']);
});

test('historia i mbledh ditët, orët dhe arsyet e vendit', () => {
  const H = historia(
    [
      nderprerja('2026-01-17', '09:00-13:00'),
      nderprerja('2026-09-09', '11:00-12:00', { daljet: [{ emri: 'Kodra', kodi: '51113333' }], lloji: 'investimi' }),
      nderprerja('2026-09-09', '11:30-14:00'),
      nderprerja('2026-10-01', '', {}),
      nderprerja('2026-11-01', '09:00-10:00', { gjendja: 'hequr' }),
      nderprerja('2026-11-02', '09:00-10:00', { vendet: ['Beta'] }),
      nderprerja('2026-11-03', '09:00-10:00', { komunat: ['Klinë'] }), // fshat tjetër me të njëjtin emër
      nderprerja('2026-11-04', '09:00-10:00', { komunat: [] }), // njoftimi nuk e tregon komunën
      nderprerja('2026-11-05', '09:00-10:00', { vendet: ['Rruga e Alfës'] }), // rrugë që e mban emrin e fshatit
      nderprerja('2026-12-18', '10:00-15:30', { vendet: ['Alfova te ura'], lloji: 'pala_e_trete' }),
    ],
    alfa,
  );
  assert.deepEqual(H.ditet.map((d) => [d.data, d.minuta / 60]), [['2026-12-18', 5.5], ['2026-10-01', 0], ['2026-09-09', 3], ['2026-01-17', 4]]);
  assert.equal(H.minuta, 12.5 * 60);
  assert.equal(H.paOrar, 1);
  assert.deepEqual(H.muajt.map((m) => m / 60), [4, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 5.5]);
  assert.deepEqual(H.arsyet, [['siguria', 3], ['investimi', 1], ['pala_e_trete', 1]]);
});

test('dalja më e prekur tregon sa mund të ketë mbetur një shtëpi, bashkë me stacionin kur bie krejt', () => {
  const dalja = (emri, kodi) => ({ daljet: [{ emri, kodi }] });
  const H = historia(
    [
      nderprerja('2026-01-01', '09:00-12:00', dalja('J06 Lugu', '51112222')),
      nderprerja('2026-01-02', '09:00-12:00', dalja('Lugu J11', '51112222')),
      nderprerja('2026-01-02', '10:00-15:00', dalja('Kodra', '51113333')),
      nderprerja('2026-01-03', '09:00-10:00', { daljet: [] }),
      nderprerja('2026-01-04', '09:00-10:00', { daljet: [], stacioni: 'TS 35/10 kV Delta' }),
    ],
    alfa,
  );
  assert.equal(H.minuta / 60, 11);
  assert.deepEqual(H.dalja, { emri: 'Lugu', kodi: '51112222', ditet: 3, minuta: 7 * 60 });
  // Emri i mbuluar nuk publikohet, prandaj mbetet kodi.
  assert.deepEqual(historia([nderprerja('2026-01-01', '09:00-12:00', dalja('J07 […]', '51114444'))], alfa).dalja, { emri: null, kodi: '51114444', ditet: 1, minuta: 180 });
  assert.equal(historia([], alfa).dalja, null);
});

test('ndërprerja e sotme hyn te historia vetëm kur t’i kalojë orari', () => {
  const r = sot('09:00-10:00 13:00-14:00');
  assert.equal(mbaroi(r, '2027-03-12', '13:59'), false);
  assert.equal(mbaroi(r, '2027-03-12', '14:00'), true);
  assert.equal(mbaroi(r, '2027-03-13', '00:01'), true);
  assert.equal(mbaroi(r, '2027-03-11', '23:00'), false);
});

test('tabela e thotë gjendjen e sotme dhe kurrë që rryma ka', () => {
  const thote = (nderprerjet, ora, d = {}) => Object.values(gjendjaSot(dita(nderprerjet, d), alfa, ora))[0];
  assert.equal(thote([sot('10:00-15:00')], '12:20'), 'Tani nuk ka rrymë. Pritet të kthehet në orën 15:00.');
  assert.equal(thote([sot('10:00-15:00', { vendet: ['Alfa (një pjesë)'] })], '12:20'), 'Tani një pjesë e vendit nuk ka rrymë. Pritet të kthehet në orën 15:00.');
  assert.equal(thote([sot('10:00-15:00', { shtrirja: 'pjese' })], '12:20'), 'Tani një pjesë e vendit nuk ka rrymë. Pritet të kthehet në orën 15:00.');
  assert.equal(thote([sot('10:00-15:00'), sot('11:00-13:00')], '12:20'), 'Tani nuk ka rrymë. Pritet të kthehet në orën 13:00 ose 15:00.');
  assert.equal(thote([sot('10:00-15:00')], '08:00'), 'Sot mbetet pa rrymë nga 10:00 deri në 15:00.');
  assert.equal(thote([sot('10:00-12:00'), sot('11:00-13:00 16:00-17:00')], '08:00'), 'Sot mbetet pa rrymë nga 10:00 deri në 13:00 dhe nga 16:00 deri në 17:00.');
  assert.equal(thote([sot('10:00-15:00'), sot('08:00-09:00')], '15:00'), 'Orari i sotëm mbaroi në orën 15:00.');
  assert.equal(thote([sot('')], '12:00'), 'Sot ka ndërprerje, por KEDS-i nuk e ka shkruar qartë orarin.');
  assert.equal(thote([sot('10:00-15:00', { gjendja: 'hequr' })], '12:00'), 'KEDS-i e hoqi ndërprerjen e sotme nga njoftimi.');
  assert.equal(thote([], '12:00'), 'Për sot nuk ka ndërprerje të njoftuar.');
  // Kur rajoni nuk u lexua, ose kur njoftimi nuk e tregon komunën, nuk bëhet sikur dihet.
  assert.equal(thote([], '12:00', { rajonet: { ...dita().rajonet, Pejë: 'gabim' } }), 'Për sot nuk del asnjë ndërprerje, por lista nuk është e plotë.');
  assert.equal(thote([], '12:00', { vjeter: true }), 'Për sot nuk del asnjë ndërprerje, por lista nuk është e plotë.');
  assert.doesNotMatch(tabelaHtml([dita([], { vjeter: true })], alfa, '2027-03-12', '12:00'), /nuk ka ndërprerje/);
  assert.equal(thote([sot('10:00-15:00', { komunat: [] })], '12:00'), 'Një njoftim për sot e ka këtë emër, por nuk dihet a është ky vend.');
  assert.equal(gjendjaSot(undefined, alfa, '12:00').fjalia, 'Për sot nuk kemi të dhëna.');
  const paNjoftim = { ...alfa, paNjoftim: true };
  assert.deepEqual(gjendjaSot(dita(), paNjoftim, '12:00'), { fjalia: 'Nuk dimë kur ndalet rryma këtu.', shtesa: 'Njoftimet e KEDS-it nuk e përmendin këtë komunë.' });
  assert.match(gjendjaSot(dita([sot('10:00-15:00')]), paNjoftim, '12:00').fjalia, /^Tani nuk ka rrymë/);
  assert.doesNotMatch(tabelaHtml([dita()], paNjoftim, '2027-03-12', '12:00'), /nuk ka ndërprerje|defekt|0800/);
  for (const ora of ['08:00', '12:00', '15:00']) assert.match(gjendjaSot(dita([sot('10:00-15:00')]), alfa, ora).shtesa ?? 'KEDS', /KEDS/);
});

test('shiriti del vetëm kur dihet një fillim dhe një mbarim', () => {
  const shiriti = (...n) => gjendjaSot(dita(n), alfa, '12:20').shiriti;
  assert.deepEqual(shiriti(sot('10:00-15:00')), { nga: '10:00', deri: '15:00' });
  assert.deepEqual(shiriti(sot('10:00-15:00'), sot('09:30-15:00')), { nga: '09:30', deri: '15:00' });
  assert.equal(shiriti(sot('10:00-15:00'), sot('10:00-13:00')), undefined);
  const html = tabelaHtml([dita([sot('10:00-15:00')])], alfa, '2027-03-12', '12:20');
  assert.match(html, /<progress max="300" value="140" aria-label="Nisi në orën 10:00, pritet të mbarojë në orën 15:00">/);
  assert.match(html, /<a href="#komuna\/istog">Komuna Istog<\/a>/);
  assert.match(paHtml(html), /Arsyeja: Punime në linjë/);
});

test('ndërprerja e ardhshme del te tabela dhe te lista e ditëve', () => {
  const ditet = [dita([sot('10:00-15:00')]), dita([nderprerja('2027-03-13', '09:00-12:00', { vendet: ['Beta', 'Alfa'] })], { data: '2027-03-13' }), dita([nderprerja('2027-03-14', '09:00-12:00', { komunat: [] })], { data: '2027-03-14' })];
  assert.match(paHtml(tabelaHtml(ditet, alfa, '2027-03-12', '16:00')), /E radhës: nesër nga 09:00 deri në 12:00\./);
  assert.match(paHtml(tabelaHtml([dita()], alfa, '2027-03-12', '16:00')), /Për ditët në vijim deri tani nuk ka ndërprerje të njoftuar/);
  const lista = paHtml(ditetHtml(ditet, alfa, '2027-03-12', '16:00'));
  assert.match(lista, /^Sot, 12 mars deri në 15:00 Alfa, Beta/);
  assert.match(lista, /Nesër, 13 mars ndalet 09:00 Alfa, Beta/); // vendi i kërkuar del i pari
  assert.match(lista, /14 mars, ndoshta edhe kjo Emri është te njoftimi, por nuk shihet qartë a është ky vend\..*Rajoni: Pejë/);
  assert.equal(ditetHtml([dita()], alfa, '2027-03-12', '16:00'), '');
  // Kur KEDS-i i shkruan vetëm rrugët, ndihmon lista e krejt komunës.
  assert.match(tabelaHtml([dita([sot('10:00-15:00', { vendet: ['Rr. Filan Fisteku'] })])], alfa, '2027-03-12', '12:00', 1), /<a href="#komuna\/istog">Shiko krejt komunën \(1 sot\)<\/a>/);
});

test('viti thuhet me ditë e orë, dhe me sa u takon një shtëpie', () => {
  const viti = (nderprerjet, si = {}, h = alfa) => paHtml(vitiHtml(h, { viti: '2026', mungojne: 0, nderprerjet, ...si }, false));
  const kodra = { daljet: [{ emri: 'Kodra', kodi: '51113333' }] };
  const t = viti([nderprerja('2026-01-17', '09:00-13:00'), nderprerja('2026-02-17', '09:00-10:30', kodra), nderprerja('2026-02-18', '10:00-11:00', { vendet: ['Alfa 1', 'Alfa 2'] })]);
  assert.match(t, /^3 ditë me ndërprerje të planifikuara në vitin 2026, gjithsej 6 orë e 30 minuta/);
  assert.match(t, /jo te çdo shtëpi\. Më gjatë u ndal dalja Lugu: 2 ditë, gjithsej 5 orë\./);
  assert.match(t, /Arsyet sipas KEDS-it: siguria e sistemit 3 ditë\./);
  assert.match(t, /18 shkurt 1 orë 10:00 deri 11:00, Alfa 1, Alfa 2\. Punime në linjë.*17 shkurt 1 orë e 30 minuta 09:00 deri 10:30\. Punime në linjë/);
  // Kur krejt erdhi nga një dalje, numri vlen edhe për shtëpinë.
  assert.doesNotMatch(viti([nderprerja('2026-01-17', '09:00-13:00')]), /shtëpi|qytete/);
  assert.match(viti([nderprerja('2026-01-17', '09:00-13:00')], {}, { ...alfa, lagje: true }), /KEDS-i në qytete shpesh i shkruan vetëm rrugët/);
  assert.match(viti([nderprerja('2026-01-17', '')]), /^1 ditë me ndërprerje të planifikuara në vitin 2026 Te 1 ditë KEDS-i nuk e ka shkruar qartë orarin.*orar i paqartë/);
  assert.match(viti([nderprerja('2026-01-17', '09:00-13:00', { vendet: ['Gama'] })]), /^Në vitin 2026 nuk del asnjë ndërprerje e njoftuar Kjo nuk do të thotë që rryma nuk u ndal\. KEDS-i në qytete shpesh i shkruan vetëm rrugët\./);
  // Komuna që nuk e përmend asnjë njoftim: as rruga nuk do të gjendej.
  assert.match(viti([], { mungojne: 2 }), /^Në vitin 2026 nuk del asnjë ndërprerje e njoftuar Kjo nuk do të thotë që rryma nuk u ndal\. Atë vit njoftimet nuk përmendën asgjë nga krejt komuna\. Për 2 ditë të këtij viti njoftimi i rajonit nuk u lexua ose doli bosh\.$/);
  assert.equal(paHtml(vitiHtml(alfa, { viti: '2027', mungojne: 0, nderprerjet: [] }, true)), 'Në vitin 2027 deri tani nuk del asnjë ndërprerje e njoftuar.');
});

test('muajt vizatohen vetëm kur ka çka të krahasohet', () => {
  const html = (...muajt) => vitiHtml(alfa, { viti: '2026', mungojne: 0, nderprerjet: muajt.map(([m, o]) => nderprerja(`2026-${m}-10`, `08:00-${o}`)) }, false);
  assert.doesNotMatch(html(['01', '10:00'], ['02', '10:00']), /<figure/);
  const h = html(['01', '16:00'], ['02', '10:00'], ['10', '12:30']);
  assert.match(h, /aria-label="Orë pa rrymë: janar 8, shkurt 2, tetor 4,5"/);
  assert.deepEqual([...h.matchAll(/<svg height="(\d+)">/g)].map((m) => Number(m[1])), [96, 24, 54]);
});

// "Si numërohet?" e shpjegon një ditë të vërtetë, prandaj numrat e saj duhet të dalin edhe nga programi.
test('shembulli te si-numerohet.html del njësoj nga njoftimi', async () => {
  const lexo = (emri) => readFile(new URL(emri, import.meta.url), 'utf8');
  const html = mbush(await lexo('si-numerohet.html'));
  const teksti = paHtml(html);
  const { data, nderprerjet } = JSON.parse(await lexo('../data/shembuj/2026-12-18.json'));
  const miradi = { emri: 'Miradi', tjera: [], komunat: ['Fushë Kosovë'], rajoni: 'Prishtinë' };
  const H = historia(nderprerjet.map((r) => ({ ...r, data })), miradi);
  const [dita] = H.ditet;
  const minutat = (r) => bashko(r.oraret).reduce((n, [nga, deri]) => n + deri - nga, 0);

  assert.match(teksti, new RegExp(`hyn te numrat si 1 ditë me ${kohezgjatja(dita.minuta)} \\.`));
  assert.ok(teksti.includes(`një nga një, dalin ${kohezgjatja(dita.nderprerjet.reduce((n, r) => n + minutat(r), 0))}.`));
  assert.ok(teksti.includes(`nga dalja Vragoli mbeti më së shumti ${kohezgjatja(H.dalja.minuta)}, kush nga dalja Miradi e Epërme ${kohezgjatja(minutat(dita.nderprerjet.find((r) => r.daljet[0].emri.includes('Miradi'))))}.`));

  // Vija e çdo ndërprerjeje i ka minutat e veta, prej orës 09:00 deri në 15:00.
  const vijat = [...html.matchAll(/viewBox="0 0 360 10".*?<path(?: class="\w+")? d="([^"]+)"/g)].map(([, d]) => [...d.matchAll(/M(\d+) 0h(\d+)/g)].map(([, x, gjatesia]) => [540 + Number(x), 540 + Number(x) + Number(gjatesia)]));
  assert.deepEqual(vijat, [...dita.nderprerjet.map((r) => bashko(r.oraret)), dita.oraret]);
});

test('teksti i huaj nuk bëhet kod i faqes', () => {
  const keq = '<img src=x onerror=alert(1)>';
  const r = { vendet: [keq, `Alfa ${keq}`], arsyeja: keq, stacioni: keq, daljet: [{ emri: keq, kodi: null }] };
  const h = { ...alfa, emri: 'Alfa' };
  const historike = [nderprerja('2026-01-17', '09:00-13:00', r), nderprerja('2026-01-18', '09:00-10:00', { ...r, daljet: [{ emri: 'Kodra', kodi: null }] })];
  const ditet = [dita([sot('10:00-15:00', r)]), dita([nderprerja('2027-03-13', '09:00-12:00', { ...r, komunat: [] })], { data: '2027-03-13' })];
  for (const html of [vitiHtml(h, { viti: '2026', mungojne: 0, nderprerjet: historike }, false), tabelaHtml(ditet, h, '2027-03-12', '12:00', 1), ditetHtml(ditet, h, '2027-03-12', '12:00'), tabelaHtml(ditet, { ...h, komunat: [keq] }, '2027-03-12', '12:00', 1)]) assert.doesNotMatch(html, /<img/);
});

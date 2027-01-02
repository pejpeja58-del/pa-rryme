// Vendet dhe ndërprerjet këtu janë të shpikura.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ndertoIndeksin } from './kerkimi.js';
import { DALIN, formulariHtml, gabimi, paNjoftim, pergjigjja, raportetHtml, shqyrto, teLajmeruarat } from './raporti.js';

const TANI = { data: '2027-03-12', ora: '20:00' };
const indeksi = ndertoIndeksin(
  { komunat: { Istog: { rajoni: 'Pejë' }, Pejë: { rajoni: 'Pejë' }, Leposaviq: { rajoni: 'Mitrovicë', pa_njoftim: true } }, vendet: { Istog: { Istog: [], Alfa: ['Alfova'] } }, lagjet: { Pejë: { Beta: [], Gama: [], Delta: [], Epsilon: [], Zeta: [] } } },
  [{ nderprerjet: [{ vendet: ['Omega'], komunat: ['Istog'] }] }],
);
const [istogu, peja, leposaviqi, alfa, omega] = ['Istog', 'Pejë', 'Leposaviq', 'Alfa', 'Omega'].map((emri) => indeksi.hyrjet.find((h) => h.emri === emri));
const lajmeruar = (data, oraret, ndryshe = {}) => ({
  data, rajoni: 'Pejë', stacioni: null, vendet: ['Alfova'], komunat: ['Istog'], gjendja: 'planifikuar',
  oraret: oraret.split(' ').filter(Boolean).map((o) => ({ nga: o.slice(0, 5), deri: o.slice(6) })),
  ...ndryshe,
});

test('raporti pranohet vetëm me ditë dhe orë që mund të jenë të vërteta', () => {
  const ku = (data, nga, deri = '') => gabimi({ data, nga, deri }, TANI)?.[0] ?? null;
  assert.equal(ku('2027-03-12', '18:30'), null);
  assert.equal(ku('2027-03-12', '18:30', '20:00'), null);
  assert.equal(ku('2027-03-11', '22:00', '01:30'), null); // rryma u kthye pas mesnate
  assert.equal(ku('2027-03-05', '08:00', '09:00'), null);
  assert.equal(ku('2027-03-04', '08:00', '09:00'), 'data');
  assert.equal(ku('', '08:00'), 'data');
  assert.equal(ku('2027-03-12', ''), 'nga');
  assert.equal(ku('2027-03-12', '20:01'), 'nga');
  assert.equal(ku('2027-03-13', '08:00'), 'nga');
  assert.equal(ku('2027-03-12', '18:30', '20:01'), 'deri');
  assert.equal(ku('2027-03-12', '18:30', '18:30'), 'deri');
  assert.equal(ku('2027-03-12', '18:30', '17:00'), 'deri'); // do të ishte nesër në orën 17:00
});

test('nga raporti hiqen orët që KEDS-i i kishte lajmëruar', () => {
  assert.deepEqual(paNjoftim([540, 720], []), [[540, 720]]);
  assert.deepEqual(paNjoftim([540, 720], [[540, 720]]), []);
  assert.deepEqual(paNjoftim([530, 735], [[540, 720]]), []); // disa minuta para dhe pas nuk janë ndërprerje tjetër
  assert.deepEqual(paNjoftim([540, 900], [[540, 720]]), [[720, 900]]); // punimet zgjatën
  assert.deepEqual(paNjoftim([420, 900], [[540, 600], [590, 720]]), [[420, 540], [720, 900]]);
  // Pa orën e kthimit dihet vetëm fillimi: ajo që u lajmërua ditë më vonë nuk e zhvendos.
  assert.deepEqual(paNjoftim([1110, null], [[1980, 2160]], 4000), [[1110, 1980]]);
  assert.deepEqual(paNjoftim([560, null], [[540, 720]], 1140), [[720, 1140]]);
  assert.deepEqual(paNjoftim([560, null], [[540, 720]], 700), []);

  const njoftimet = [lajmeruar('2027-03-12', '09:00-12:00'), lajmeruar('2027-03-13', '08:00-10:00'), lajmeruar('2027-03-15', '08:00-10:00'), lajmeruar('2027-03-12', '13:00-14:00', { gjendja: 'hequr' }), lajmeruar('2027-03-12', '13:00-14:00', { vendet: ['Beta'] })];
  assert.deepEqual(teLajmeruarat(njoftimet, alfa, '2027-03-12'), [[540, 720], [1920, 2040]]);
  assert.deepEqual(teLajmeruarat([lajmeruar('2027-03-12', '')], alfa, '2027-03-12'), [[0, 1440]]); // kur orari nuk është i qartë, krejt dita
});

test('ndërprerja e lajmëruar dhe ajo e raportuar më herë nuk dërgohen', () => {
  const r = (nga, deri = '') => ({ data: '2027-03-12', nga, deri });
  const njoftimet = [lajmeruar('2027-03-12', '09:00-12:00')];
  const { minutat } = shqyrto(r('18:30', '19:30'), alfa, TANI, njoftimet, []);
  assert.deepEqual(minutat, [Date.parse('2027-03-12T18:30Z') / 60_000]);
  assert.deepEqual(shqyrto(r('18:30', '21:30'), alfa, TANI, njoftimet, []).gabimi[0], 'deri');
  assert.match(shqyrto(r('09:00', '12:00'), alfa, TANI, njoftimet, []).gabimi[1], /KEDS-i kishte lajmëruar/);
  assert.match(shqyrto(r('18:45'), alfa, TANI, njoftimet, minutat).gabimi[1], /e ke raportuar tashmë/);
  assert.ok(shqyrto(r('15:00', '16:00'), alfa, TANI, njoftimet, minutat).minutat); // e njëjta ditë, ndërprerje tjetër
});

test('formulari i ka tetë ditë për të zgjedhur, dhe asnjë fushë ku mund të shkruhet emri', () => {
  const html = formulariHtml(alfa, '2027-03-02', indeksi);
  assert.match(html, /<form novalidate data-vendi="istog\/alfa">/);
  assert.deepEqual([...html.matchAll(/<option value="([^"]+)">([^<]+)/g)].map((x) => x.slice(1).join(' ')).filter((x, i) => [0, 1, 2, 7].includes(i)), ['2027-03-02 Sot, 2 mars', '2027-03-01 Dje, 1 mars', '2027-02-28 28 shkurt', '2027-02-23 23 shkurt']);
  assert.deepEqual([...html.matchAll(/<(?:input|select|textarea)[^>]* name="(\w+)"(?: type="(\w+)")?/g)].map((x) => x.slice(1).filter(Boolean).join(' ')), ['data', 'nga time', 'deri time']);
  for (const [, idt] of html.matchAll(/ (?:for|aria-describedby)="([^"]+)"/g)) for (const id of idt.split(' ')) assert.ok(html.includes(` id="${id}"`), id);
  assert.match(html, /Raporti nuk shkon te KEDS-i\..*0800 791 00/);
  assert.doesNotMatch(formulariHtml(leposaviqi, '2027-03-02', indeksi), /KEDS|0800/); // atje rrymën e ka dikush tjetër
});

test('qyteti i madh e kërkon lagjen, dhe vendi që fjalori nuk e njeh nuk raportohet', () => {
  const html = formulariHtml(istogu, '2027-03-02', indeksi);
  assert.match(html, /data-vendi="komuna\/istog">.*vetëm për Istog\./);
  assert.doesNotMatch(formulariHtml(alfa, '2027-03-02', indeksi), /vetëm për Alfa/);
  assert.match(formulariHtml(peja, '2027-03-02', indeksi), /^<p>[^<]*Kërko lagjen[^<]*<\/p>$/);
  assert.equal(formulariHtml(omega, '2027-03-02', indeksi), '');
});

test('përgjigjja thotë çka ndodhi dhe çka të bëhet', () => {
  const krejt = [200, 400, 403, 429, 503, 0].map(pergjigjja);
  assert.match(krejt[0], /^Faleminderit/);
  assert.equal(krejt.filter((x) => /provo prapë/i.test(x)).length, 5);
  assert.equal(krejt[2], krejt[4]);
});

test('te faqja raportet dalin si të paverifikuara, pesë të parët pa prekur asgjë', () => {
  assert.equal(raportetHtml([], alfa), '');
  const lista = [9, 8, 7, 6, 5, 4, 3].map((d, i) => ({ data: `2027-03-0${d}`, nga: '18:30', deri: i ? '19:30' : null, sa: i === 1 ? 500 : 2 }));
  const html = raportetHtml(lista, alfa);
  assert.ok(html.startsWith('<h2>Raporte të paverifikuara</h2>'));
  assert.ok(html.includes(`${DALIN} ditët e fundit`) && html.includes('nuk hyjnë te asnjë numër'));
  assert.match(html, /<li><b>9 mars<\/b> <span>rreth 18:30, nuk dihet deri kur<\/span> <span>2 raporte<\/span>/);
  assert.match(html, /<li><b>8 mars<\/b> <span>rreth 18:30 deri 19:30<\/span> <span>mbi 20 raporte<\/span>/);
  assert.equal(html.split('<details>')[0].match(/<li>/g).length, 5);
  assert.match(html, /<summary>Edhe 2 më të vjetra<\/summary>/);
  assert.ok(!raportetHtml(lista.slice(0, 5), alfa).includes('<details>'));
  assert.match(raportetHtml(lista, istogu), /^<h2>Raporte të paverifikuara: Istog<\/h2>/);
});

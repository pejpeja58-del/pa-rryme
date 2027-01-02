// Arkivi këtu është i shpikur dhe shkruhet në një dosje të përkohshme.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { RAJONET } from './faqja.js';
import { lexoVitin, statistikat } from '../script/statistikat.js';
import { historiaEVitit, lexoGjuhet, mbush, paVend, perFaqen, perktheModulin, rrugetNga } from './ndertoj.js';
import { perLink } from './kerkimi.js';
import { vitiMeNumra } from './numrat.js';
import { vitetHtml } from './shkarko.js';

const KOMANDA = fileURLToPath(new URL('./ndertoj.js', import.meta.url));
const nderprerja = (id, vendet) => ({
  id,
  rajoni: 'Pejë',
  lloji: 'siguria',
  stacioni: 'TS 110/10 kV Gama',
  daljet: [{ emri: 'Lugu', kodi: '51112222', tensioni: '10 kV' }],
  shtrirja: 'dalja',
  trafostacionet: [],
  oraret: [{ nga: '09:00', deri: '12:00' }],
  vendet,
  komunat: ['Istog'],
  arsyeja: 'Punime </script><b>në linjë',
  shenimet: ['emra_te_panjohur', 'kod_i_dyshimte'],
  gjendja: 'planifikuar',
  ndryshimet: [{ lexuar: '2027-03-11T05:37:00Z', fusha: 'oraret', para: [{ nga: '08:00', deri: '11:00' }], pas: [] }],
});
const dita = (data, nderprerjet = []) => ({
  data,
  burimi: { lexuar: '2027-03-11' },
  rajonet: Object.fromEntries(RAJONET.map((q) => [q, nderprerjet.length && q === 'Pejë' ? 'njoftim' : 'pa_njoftim'])),
  ne_kontroll: 0,
  nderprerjet,
});
const kalimi = (koha, nga, gabim = 0) => JSON.stringify({ koha, nga, dite: 5, kerkesa: 35, gabim });

/** Shkruan arkivin, e ndërton faqen për 12 mars 2027 në ora 10:00 dhe e kthen përgjigjen bashkë me dosjen e faqes. */
async function nderto(t, skedaret, ...tjera) {
  const dosja = await mkdtemp(join(tmpdir(), 'faqja-'));
  t.after(() => rm(dosja, { recursive: true }));
  for (const [emri, teksti] of Object.entries(skedaret)) {
    await mkdir(dirname(join(dosja, 'arkivi', emri)), { recursive: true });
    await writeFile(join(dosja, 'arkivi', emri), typeof teksti === 'string' ? teksti : JSON.stringify(teksti));
  }
  const dalja = join(dosja, 'faqja');
  const p = await promisify(execFile)(process.execPath, [KOMANDA, '--dosja', join(dosja, 'arkivi'), '--dalja', dalja, '--prova', '2027-03-12T10:00', ...tjera]).catch((e) => e);
  return { ...p, dalja, lexo: (emri) => readFile(join(dalja, emri), 'utf8') };
}

test('te faqja shkojnë vetëm fushat që duhen', () => {
  const d = perFaqen(dita('2027-03-12', [nderprerja('a', ['Alfa'])]));
  assert.deepEqual(Object.keys(d.nderprerjet[0]).sort(), ['arsyeja', 'daljet', 'gjendja', 'id', 'komunat', 'lloji', 'ndryshimet', 'oraret', 'rajoni', 'shenimet', 'shtrirja', 'stacioni', 'vendet']);
  assert.deepEqual(d.nderprerjet[0].shenimet, ['emra_te_panjohur']);
  const vonuar = { Gjilan: '2027-03-11T05:37:00Z' };
  assert.deepEqual(perFaqen({ ...dita('2027-03-12'), burimi: { lexuar: '2027-03-12', vonuar } }).vonuar, vonuar);
  assert.deepEqual(d.nderprerjet[0].ndryshimet, [{ fusha: 'oraret', para: [{ nga: '08:00', deri: '11:00' }] }]);
});

test('historia ndalet dje, ndahet sipas komunave dhe e thotë sa ditë mungojnë', () => {
  const ditet = [
    { ...dita('2027-01-01', [nderprerja('a', ['Alfa']), { ...nderprerja('b', ['Beta']), komunat: ['Istog', 'Klinë'] }]) },
    { ...dita('2027-01-02', [{ ...nderprerja('c', ['Alfa']), gjendja: 'hequr' }, { ...nderprerja('d', ['Gama']), komunat: [] }]) },
    { ...dita('2027-01-03'), rajonet: { ...dita('2027-01-03').rajonet, Pejë: 'gabim' } },
    dita('2027-01-05', [nderprerja('e', ['Alfa'])]),
  ];
  const H = historiaEVitit('2027', ditet, { Istog: { rajoni: 'Pejë' }, Klinë: { rajoni: 'Pejë' }, Gjilan: { rajoni: 'Gjilan' } }, '2027-01-05');
  const shkurt = Object.fromEntries(Object.entries(H).map(([k, x]) => [k, [x.mungojne, ...x.nderprerjet.map((r) => `${r.data} ${r.id}`)]]));
  // 3 janari nuk u lexua për Pejën, dhe 4 janari nuk është te arkivi.
  assert.deepEqual(shkurt, { Istog: [2, '2027-01-01 a', '2027-01-01 b'], Klinë: [2, '2027-01-01 b'], Gjilan: [1] });
  assert.equal(H.Istog.nderprerjet[0].gjendja, undefined);
  assert.equal(historiaEVitit('2026', [], { Istog: { rajoni: 'Pejë' } }, '2027-01-05').Istog.mungojne, 365);
});

test('për kërkimin merren vetëm rrugët, jo emrat që mund të jenë njerëz', () => {
  const r = (vendet, komunat = ['Istog']) => ({ ...nderprerja('a', vendet), komunat });
  assert.deepEqual(rrugetNga([r(['Alfa', 'Filan Fisteku', 'Rr. Filan Fisteku', 'Rr. Filan Fisteku te shkolla', 'Bulevardi i Alfës (një pjesë)']), r(['Rr. Zeta'], ['Klinë', 'Istog']), r(['Rr. Eta'], [])]), {
    Istog: ['Bulevardi i Alfës', 'Rr. Filan Fisteku'],
    Klinë: ['Rr. Zeta'],
  });
});

test('thuhet sa ndërprerje nuk e kanë vendin ose komunën', () => {
  const r = (si) => ({ vendet: ['Alfa'], komunat: ['Istog'], gjendja: 'planifikuar', ...si });
  assert.match(paVend([r(), r({ vendet: [] }), r({ komunat: [] }), r(), r({ komunat: [], gjendja: 'hequr' })]), /^Rreth 50% e ndërprerjeve nuk hyjnë te asnjë vend, /);
  assert.match(paVend([r()]), /^Disa ndërprerje nuk hyjnë /);
  assert.match(paVend([]), /^Disa ndërprerje nuk hyjnë /);
});

test('shablloni mbushet me tekste, linqe dhe vlera', () => {
  const html = '<p title="{{Dita}}">{{Shikoje [faqen] ose [kodin].|a.html|https://b.test/?x=1}} <!-- vlera --></p><!-- tjeter -->';
  assert.equal(mbush(html, { vlera: '7 $& {{Dita}}' }), '<p title="Dita">Shikoje <a href="a.html">faqen</a> ose <a href="https://b.test/?x=1">kodin</a>. 7 $& {{Dita}}</p><!-- tjeter -->');
});

test('te moduli i shfletuesit tekstet hyjnë të përkthyera, dhe lista e tyre jo', () => {
  const kodi = "export const GJUHA = {\n  kodi: 'sq',\n  tekstet: {},\n};\nconst x = [t('{n} ditë', { n }), t('Pa përkthim'), nt('Dita')];\n";
  const gjuha = { kodi: 'en', muajt: ['January'], vendet: { Deçan: { Alfa: 'A' } }, tekstet: { '{n} ditë': { one: '{n} day', other: '{n} days' }, Dita: 'Day' } };
  assert.equal(perktheModulin(kodi, gjuha), `export const GJUHA = {"kodi":"en","muajt":["January"],"vendet":{},"tekstet":{}};\nconst x = [t({"one":"{n} day","other":"{n} days"}, { n }), t("Pa përkthim"), nt('Dita')];\n`);
});

test('faqja ndërtohet me të gjitha pjesët dhe me listën e gatshme', async (t) => {
  const f = await nderto(t, {
    'pastruar/2026/2026-12-31.json': dita('2026-12-31', [nderprerja('v', ['Alfa'])]),
    'pastruar/2027/2027-03-11.json': dita('2027-03-11', [nderprerja('d', ['Alfa', 'Rr. Filan Fisteku'])]),
    'pastruar/2027/2027-03-12.json': dita('2027-03-12', [nderprerja('a', ['Alfa', 'Beta'])]),
    'pastruar/2027/2027-03-13.json': dita('2027-03-13'),
    'kalimet/2027.jsonl': [kalimi('2027-03-11T17:23:00Z', '2027-03-11'), kalimi('2027-03-12T05:37:00Z', '2027-03-12'), kalimi('2027-03-12T08:00:00Z', '2027-03-12', 35)].join('\n') + '\n',
  });
  assert.match(f.stdout, /2027-03-12: 2 ditë me 1 ndërprerje, dhe 2 te historia/);
  const html = await f.lexo('index.html');
  assert.doesNotMatch(html, /<!-- /); // çdo vend i shabllonit u mbush
  assert.doesNotMatch(html, /me numra/); // arkivi i këtij testi nuk nis me 1 janar
  assert.match(html, /Sot, 12 mars<\/h2><ul><li>.*ndalet<\/span> <b>09:00.*Alfa, Beta/);
  assert.match(html, /Nesër, 13 mars<\/h2><p><b>KEDS-i nuk ka njoftuar asnjë ndërprerje për nesër/);
  assert.match(html, /<p class="prova">[^<]*12 mars 2027, ora 10:00/);
  // Kalimi i fundit dështoi krejt, prandaj vlen ai i mëngjesit.
  assert.match(html, /të lexuara <span id="lexuar">sot në 06:37</);

  const T = JSON.parse(html.match(/<script type="application\/json" id="te-dhenat">(.*?)<\/script>/s)[1]);
  assert.equal(T.ditet[0].nderprerjet[0].arsyeja, 'Punime </script><b>në linjë');
  assert.deepEqual(T, JSON.parse(await f.lexo('te-dhenat.json')));

  // Çdo skedar që e kërkon faqja është aty, dhe asgjë nuk merret nga një faqe tjetër.
  const stili = await f.lexo('stili.css');
  const kerkohen = [...html.matchAll(/<(?:link|script)[^>]* (?:href|src)="([^"]+)"/g), ...stili.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(kerkohen.length >= 11, kerkohen.join());
  for (const k of kerkohen) await access(join(f.dalja, k.replace(/\?.*/, '')));

  // Modulet e marrin njëri-tjetrin me të njëjtin version si faqja, që shfletuesi të mos i marrë dy herë.
  for (const [emri, sa] of [['faqja.js', 2], ['lagjja.js', 3], ['raporti.js', 4], ['butonat.js', 5]]) {
    const importet = [...(await f.lexo(emri)).matchAll(/from '\.\/([^']+)'/g)].map((m) => m[1]);
    assert.equal(importet.length, sa, emri);
    for (const i of importet) assert.ok(/\?v=[0-9a-f]{8}$/.test(i) && kerkohen.includes(i), `${emri}: ${i}`);
  }
  const fjalori = JSON.parse(await f.lexo('kerkimi.json'));
  assert.deepEqual(Object.keys(fjalori), ['komunat', 'vendet', 'lagjet', 'rruget']);
  assert.ok(fjalori.vendet.Istog);
  assert.deepEqual(fjalori.rruget, { Istog: ['Rr. Filan Fisteku'] });

  // "Si numërohet?" hapet nga faqja, dhe e di sa ndërprerje nuk hyjnë te asnjë vend.
  const sqarimi = await f.lexo('si-numerohet.html');
  assert.equal(html.match(/href="si-numerohet\.html"/g).length, 2);
  assert.doesNotMatch(sqarimi, /<!-- |<script/);
  assert.match(sqarimi, /<li>Disa ndërprerje nuk hyjnë te asnjë vend/);
  // Kodi brenda faqes lejohet vetëm me shumën e vet.
  const [, skripti] = html.match(/<script>([^<]+)<\/script>/);
  assert.ok(html.includes(`script-src 'self' 'sha256-${createHash('sha256').update(skripti).digest('base64')}'; `));
  assert.doesNotMatch(sqarimi, /nuk i përmendin kurrë/); // me kaq pak ditë nuk dihet
  assert.ok(sqarimi.includes(html.match(/stili\.css\?v=[0-9a-f]{8}/)[0]));

  // Historia: një skedar për çdo komunë dhe vit, pa ditën e sotme.
  assert.deepEqual(Object.keys(T.vitet), ['2026', '2027']);
  const historia = async (viti) => JSON.parse(await f.lexo(`historia/${viti}/istog.json`));
  assert.deepEqual((await historia(2026)).nderprerjet.map((r) => r.id), ['v']);
  assert.deepEqual((await historia(2027)).nderprerjet.map((r) => r.id), ['d']);
  assert.deepEqual(JSON.parse(await f.lexo('historia/2027/mitrovice-e-veriut.json')).nderprerjet, []);
});

test('viti që ka mjaft ditë e merr faqen me numra, të tjerët jo', async (t) => {
  const f = await nderto(t, {
    'pastruar/2026/2026-01-01.json': dita('2026-01-01'),
    'pastruar/2026/2026-06-10.json': dita('2026-06-10', [nderprerja('a', ['Alfa']), { ...nderprerja('b', ['Beta']), gjendja: 'hequr' }]),
    'pastruar/2026/2026-07-02.json': dita('2026-07-02', [...'cdefghijk'].map((id) => nderprerja(id, ['Alfa']))),
    'pastruar/2027/2027-01-01.json': dita('2027-01-01', [nderprerja('l', ['Alfa'])]),
    'pastruar/2027/2027-03-12.json': dita('2027-03-12', [nderprerja('m', ['Alfa'])]), // sot, prandaj ende nuk numërohet
  });
  const html = await f.lexo('index.html');
  assert.match(html, /<p>Kosova me numra: <a href="viti-2026\.html">viti 2026<\/a>\.<\/p>/);
  await assert.rejects(f.lexo('viti-2027.html'));

  // Çdo numër i faqes është ai i komandës.
  const viti = await f.lexo('viti-2026.html');
  assert.ok(viti.includes(vitiMeNumra(statistikat(await lexoVitin(join(f.dalja, '../arkivi'), '2026', '2027-03-11')), ['2026'], JSON.parse(await readFile(new URL('../data/kufijte.json', import.meta.url), 'utf8'))).permbajtja));
  assert.match(viti, /<title>Pa Rrymë: viti 2026 me numra<\/title>/);
  assert.match(viti, /<h1>Viti 2026 me numra<\/h1>\n<p>Deri më 2 korrik KEDS-i njoftoi 10 ndërprerje të planifikuara, në 2 ditë\.<\/p>/);
  assert.doesNotMatch(viti, /<!-- | style=/);
  assert.ok(viti.includes(html.match(/stili\.css\?v=[0-9a-f]{8}/)[0]));
  assert.match(viti, /<script type="module" src="harta\.js\?v=[0-9a-f]{8}"><\/script>/);
  assert.match(await f.lexo('harta.js'), /addEventListener/);
});

test('faqja del edhe serbisht dhe anglisht, me të njëjtët numra dhe të njëjtët skedarë', async (t) => {
  const fshati = { ...nderprerja('f', ['Çagllavicë', 'Rr. Filan Fisteku']), rajoni: 'Prishtinë', komunat: ['Graçanicë'] };
  const f = await nderto(t, {
    'pastruar/2026/2026-01-01.json': dita('2026-01-01'),
    'pastruar/2026/2026-06-10.json': dita('2026-06-10', [...'abcdefghijk'].map((id) => nderprerja(id, ['Alfa']))),
    'pastruar/2026/2026-12-31.json': dita('2026-12-31', [nderprerja('l', ['Alfa'])]),
    'pastruar/2027/2027-03-12.json': dita('2027-03-12', [fshati]),
  });
  const faqet = ['index.html', 'si-numerohet.html', 'shkarko.html', 'viti-2026.html'];
  const qelizat = (html) => [...html.matchAll(/<td>([^<]*)<\/td>/g)].map(([, x]) => x.replace(/[.,]/, ''));
  const shqip = Object.fromEntries(await Promise.all(faqet.map(async (emri) => [emri, await f.lexo(emri)])));
  assert.ok(qelizat(shqip['viti-2026.html']).length > 100);

  for (const [dosja, kodi, tjetra] of [['sr/', 'sr-Latn', 'en/'], ['en/', 'en', 'sr/']]) {
    for (const emri of faqet) {
      const html = await f.lexo(dosja + emri);
      assert.ok(html.includes(`<html lang="${kodi}">`), dosja + emri);
      assert.ok(shqip[emri].includes(`<a href="${dosja}${emri}" lang="${kodi}" hreflang="${kodi}">`), emri);
      assert.ok(html.includes(`<a href="../${emri}" lang="sq" hreflang="sq">Shqip</a> `) && html.includes(`<a href="../${tjetra}${emri}" `), dosja + emri);
      assert.match(html, new RegExp(`<a href="\\.\\./${dosja}${emri}" [^>]* aria-current="true">`));
      assert.deepEqual(qelizat(html), qelizat(shqip[emri]), dosja + emri);
      assert.doesNotMatch(html, /<!-- |\{\{|undefined|NaN| style=/);
      // Çdo skedar që e kërkon faqja është aty: të vetët te dosja e saj, të përbashkëtit te dosja kryesore.
      for (const [, skedari] of html.matchAll(/ (?:href|src)="(?!https:|tel:|#)([^"]+)"/g)) await access(join(f.dalja, dosja, skedari.replace(/[?#].*/, '')));
      const teksti = html.replace(/<script.*?<\/script>|<(\w+)[^>]* lang="sq".*?<\/\1>|<[^>]+>/gs, ' ').replaceAll('Pa Rrymë', '');
      assert.doesNotMatch(teksti, /(?<!\p{L})(?:dhe|nuk|është|për|rryma|rrymë|ndërprerje|njoftimi|komuna|orë|ditë|vendi|rajoni)(?!\p{L})/iu, dosja + emri);
    }
    const fjalori = JSON.parse(await f.lexo(`${dosja}kerkimi.json`));
    assert.equal(fjalori.serbisht.Graçanicë.Çagllavicë, 'Čaglavica');
    assert.ok(fjalori.komunat.Pejë.tjera.includes('Peć') && fjalori.komunat.Pejë.tjera.includes('Peja'));
  }
  assert.ok(!(await readdir(join(f.dalja, 'sr'))).some((s) => /\.css$|^historia$|^shkarko$|^shkronjat$|^sw\.js$/.test(s)));
  // Fjalët merren nga vetë përkthimet, që ky test të mos rrëzohet kur dikush i ndreq ato.
  const [, srGjuha, enGjuha] = await lexoGjuhet();
  const teksti = ({ tekstet }, k, vlerat = {}) => tekstet[k].replace(/\{(\w+)\}/g, (_, emri) => vlerat[emri]);
  const radhazi = (html, ...pjeset) =>
    pjeset.reduce((i, x) => {
      assert.ok(html.includes(x, i), x);
      return html.indexOf(x, i) + x.length;
    }, 0);
  const arsyeja = teksti(srGjuha, 'Arsyeja: {lloji}.', { lloji: teksti(srGjuha, 'siguria e sistemit') });
  radhazi(await f.lexo('sr/index.html'), `${teksti(srGjuha, 'ndalet')}</span> <b>09:00`, '<b>Čaglavica, Rr. Filan Fisteku</b>', teksti(srGjuha, 'Komuna: {komunat}', { komunat: 'Gračanica' }), arsyeja, '<span lang="sq">Punime');
  radhazi(await f.lexo('en/index.html'), '<b>Çagllavicë, Rr. Filan Fisteku</b>', teksti(enGjuha, 'Komuna: {komunat}', { komunat: 'Graçanica' }));
  const teDhenat = async (dosja) => JSON.parse(await f.lexo(`${dosja}te-dhenat.json`));
  const [sq, sr, en] = await Promise.all(['', 'sr/', 'en/'].map(teDhenat));
  assert.deepEqual(sr, { ...sq, fjalori: en.fjalori, rrenja: '../', emrat: { Graçanicë: { Çagllavicë: 'Čaglavica' } } });
  assert.deepEqual(en, { ...sq, fjalori: en.fjalori, rrenja: '../' });
  assert.notEqual(sq.fjalori, en.fjalori); // shqipja nuk i merr emrat serbisht

  // Te shfletuesi modulet e përkthyera e vizatojnë listën njësoj si faqja e gatshme.
  await writeFile(join(f.dalja, 'package.json'), '{ "type": "module" }');
  for (const dosja of ['', 'sr/', 'en/']) {
    const merr = (emri) => import(pathToFileURL(join(f.dalja, dosja, emri)).href);
    const [{ GJUHA }, { grupet, mesazhet, rreshti }] = [await import(`${pathToFileURL(join(f.dalja, dosja, 'gjuha.js')).href}?v=${(await f.lexo(`${dosja}faqja.js`)).match(/gjuha\.js\?v=(\w+)/)[1]}`), await merr('faqja.js')];
    const { ditet, emrat = {} } = await teDhenat(dosja);
    GJUHA.vendet = emrat;
    const html = await f.lexo(`${dosja}index.html`);
    for (const { rreshtat } of grupet(ditet[0].nderprerjet, false, '')) for (const x of rreshtat) assert.ok(html.includes(rreshti(x, { meRajon: true })), dosja);
    assert.ok(html.includes(mesazhet(null, { eshteSot: false }).join('')), dosja);
  }
});

test('të dhënat shkarkohen për secilin vit, pa ditën e sotme', async (t) => {
  const f = await nderto(t, {
    'pastruar/2026/2026-12-30.json': dita('2026-12-30', [nderprerja('a', ['Alfa']), { ...nderprerja('b', ['Beta']), gjendja: 'hequr' }]),
    'pastruar/2026/2026-12-31.json': dita('2026-12-31', [nderprerja('c', ['Alfa'])]),
    'pastruar/2027/2027-03-11.json': dita('2027-03-11', [nderprerja('d', ['Alfa'])]),
    'pastruar/2027/2027-03-12.json': dita('2027-03-12', [nderprerja('e', ['Alfa'])]),
  });
  assert.match(await f.lexo('index.html'), /<p><a href="shkarko\.html">Merri të dhënat<\/a> për Excel, si CSV ose JSON\.<\/p>/);
  assert.deepEqual((await readdir(join(f.dalja, 'shkarko'))).sort(), ['2026', '2027'].flatMap((v) => ['csv', 'json', 'xlsx'].map((x) => `pa-rryme-${v}.${x}`)));
  const tabela = async (viti) => (await f.lexo(`shkarko/pa-rryme-${viti}.csv`)).trimEnd().split('\r\n').slice(1).map((r) => r.slice(r.lastIndexOf(',') + 1));
  assert.deepEqual([await tabela(2026), await tabela(2027)], [['a', 'b', 'c'], ['d']]);
  assert.equal(JSON.parse(await f.lexo('shkarko/pa-rryme-2027.json')).deri, '2027-03-11');

  const faqja = await f.lexo('shkarko.html');
  assert.doesNotMatch(faqja, /<!-- |<script| style=|undefined|NaN/);
  assert.match(faqja, /<h2>Viti 2027<\/h2><p>Deri më 11 mars: 1 ndërprerje\.<\/p>.*\n.*<h2>Viti 2026<\/h2><p>2 ndërprerje, dhe një tjetër që KEDS-i e hoqi para kohe\.<\/p>/);
  for (const [, skedari] of faqja.matchAll(/ href="(?!https:)([^"]+)"/g)) await access(join(f.dalja, skedari.replace(/\?.*/, '')));
});

test('sado raporte të rreme të vijnë, asnjë numër i faqes nuk ndryshon', async (t) => {
  const arkivi = {
    'pastruar/2026/2026-01-01.json': dita('2026-01-01'),
    'pastruar/2026/2026-07-02.json': dita('2026-07-02', [...'abcdefghij'].map((id) => nderprerja(id, ['Vrellë']))),
    'pastruar/2026/2026-12-31.json': dita('2026-12-31', [nderprerja('k', ['Vrellë'])]),
    'pastruar/2027/2027-03-11.json': dita('2027-03-11', [nderprerja('l', ['Vrellë', 'Rr. Filan Fisteku'])]),
    'pastruar/2027/2027-03-12.json': dita('2027-03-12', [nderprerja('m', ['Vrellë'])]),
  };
  // Pesë raporte për çdo vend të Istogut, për çdo orë të dy ditëve. Njëra ditë ka edhe ndërprerje të lajmëruar.
  const vendet = Object.keys(JSON.parse(await readFile(new URL('../data/vendet.json', import.meta.url), 'utf8')).Istog);
  const teRreme = vendet.flatMap((v) =>
    ['2027-03-10', '2027-03-11'].flatMap((data) => Array.from({ length: 24 * 5 }, (_, i) => ({ id: i, marre: '2027-03-12T08:00Z', vendi: v === 'Istog' ? 'komuna/istog' : `istog/${perLink(v)}`, data, nga: `${String(i % 24).padStart(2, '0')}:00`, deri: `${String(i % 24).padStart(2, '0')}:55` }))),
  );
  const [pa, me] = await Promise.all([arkivi, { ...arkivi, 'raporte/2027.jsonl': teRreme.map((r) => JSON.stringify(r)).join('\n') }].map((x) => nderto(t, x, '--raporto', 'https://kutia.test/')));

  const skedaret = async (f) => (await readdir(f.dalja, { recursive: true, withFileTypes: true })).filter((s) => s.isFile()).map((s) => join(s.parentPath, s.name).slice(f.dalja.length + 1).replaceAll('\\', '/')).sort();
  const [emratPa, emratMe] = [await skedaret(pa), await skedaret(me)];
  assert.deepEqual(emratMe.filter((e) => !emratPa.includes(e)), ['raportet.json']);
  for (const e of ['viti-2026.html', 'en/viti-2026.html', 'historia/2027/istog.json', 'shkarko/pa-rryme-2026.xlsx', 'te-dhenat.json']) assert.ok(emratPa.includes(e), e);
  const paVersion = (teksti) => teksti.replace(/"raportet":"[0-9a-f]{8}",/, '');
  for (const e of emratPa) assert.ok(paVersion(await me.lexo(e)) === (await pa.lexo(e)), e);

  const raportet = JSON.parse(await me.lexo('raportet.json'));
  assert.equal(Object.keys(raportet).length, vendet.length);
  assert.ok(raportet['istog/vrelle'].every((r) => r.data !== '2027-03-11' || r.deri <= '09:00' || r.nga >= '12:00'));

  // Faqja mund të lidhet vetëm me kutinë, dhe pa të nuk ka formular.
  assert.ok((await me.lexo('index.html')).includes("connect-src 'self' https://kutia.test; "));
  const paKuti = await nderto(t, arkivi);
  assert.ok((await paKuti.lexo('index.html')).includes("connect-src 'self'; "));
  assert.equal(JSON.parse(await paKuti.lexo('te-dhenat.json')).raporto, undefined);
  for (const keq of ['http://kutia.test/', 'kutia', "https://kutia.test/'; script-src *"]) assert.equal((await nderto(t, arkivi, '--raporto', keq)).code, 2, keq);
});

test('te shkarkimi shihet madhësia e secilit skedar dhe çka mungon', () => {
  const viti = { viti: '2026', deri: '2026-12-31', nderprerje: 3520, hequr: 1200, pa_lexuar: [{ data: '2026-12-07', rajoni: 'Ferizaj' }], madhesite: { xlsx: 372_789, csv: 999_499, json: 999_500 } };
  const html = vitetHtml([viti]);
  assert.match(html, /<p>3\.520 ndërprerje, dhe 1\.200 të tjera që KEDS-i i hoqi para kohe\.<\/p><p>Këtu mungojnë njoftimet [^<]*: 7 dhjetor Ferizaj\.<\/p>/);
  assert.deepEqual([...html.matchAll(/href="([^"]+)" download[^>]*>([^<]+)<.*?(\d[\d,]*&nbsp;.B)\./g)].map(([, ...x]) => x), [
    ['shkarko/pa-rryme-2026.xlsx', 'Excel', '373&nbsp;KB'],
    ['shkarko/pa-rryme-2026.csv', 'CSV', '999&nbsp;KB'],
    ['shkarko/pa-rryme-2026.json', 'JSON', '1,0&nbsp;MB'],
  ]);
});

test('komuna që nuk u përmend një vit të plotë thuhet hapur', async (t) => {
  const f = await nderto(t, {
    'pastruar/2026/2026-01-01.json': dita('2026-01-01'),
    'pastruar/2026/2026-07-02.json': dita('2026-07-02', [...'abcdefghij'].map((id) => nderprerja(id, ['Alfa']))),
    'pastruar/2026/2026-08-02.json': dita('2026-08-02', [nderprerja('k', ['Alfa'])]),
    'pastruar/2026/2026-12-31.json': dita('2026-12-31'),
    'pastruar/2027/2027-03-12.json': dita('2027-03-12'),
  });
  const { komunat } = JSON.parse(await f.lexo('kerkimi.json'));
  assert.equal(komunat.Istog.pa_njoftim, undefined);
  assert.equal(komunat.Leposaviq.pa_njoftim, true);
  assert.match(await f.lexo('si-numerohet.html'), /<li>Njoftimet nuk i përmendin kurrë këto komuna: (?!.*Istog).*Leposaviq/);
});

test('pa ditën e sotme faqja nuk ndërtohet', async (t) => {
  const f = await nderto(t, { 'pastruar/2027/2027-03-13.json': dita('2027-03-13') });
  assert.equal(f.code, 1);
  assert.match(f.stderr, /nuk është dita e sotme, 2027-03-12/);
  await assert.rejects(f.lexo('index.html'));
});

test('pa ditar të kalimeve merret data e vetë ditës', async (t) => {
  const f = await nderto(t, { 'pastruar/2027/2027-03-12.json': dita('2027-03-12') });
  const html = await f.lexo('index.html');
  assert.match(html, /të lexuara <span id="lexuar">dje</);
  assert.doesNotMatch(html, /shkarko/); // pa asnjë ndërprerje nuk ka çka shkarkohet
  await assert.rejects(f.lexo('shkarko.html'));
});

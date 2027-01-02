// Ndërprerjet këtu janë të shpikura, edhe emrat, edhe kodet.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { crc32, inflateRawSync } from 'node:zlib';
import { KOLONAT, SHENIMET, rreshtat, skedaret } from './shkarkimi.js';
import { xlsx } from './xlsx.js';

const oraret = (t) => t.split(' ').filter(Boolean).map((o) => ({ nga: o.slice(0, 5), deri: o.slice(6) }));
const nderprerja = (ndryshe) => ({
  id: 'a',
  rajoni: 'Pejë',
  lloji: 'siguria',
  stacioni: 'TS 110/10 kV Gama',
  daljet: [{ emri: 'Lugu', kodi: '51112222', tensioni: '10 kV' }],
  shtrirja: 'dalja',
  trafostacionet: ['51112222001'],
  oraret: oraret('09:00-12:00'),
  vendet: ['Alfa'],
  komunat: ['Istog'],
  arsyeja: 'Punime në linjë',
  shenimet: [],
  gjendja: 'planifikuar',
  ndryshimet: [],
  ...ndryshe,
});
const DITET = [
  {
    data: '2027-01-30',
    nderprerjet: [
      nderprerja({
        daljet: [{ emri: 'Lugu', kodi: '51112222' }, { emri: null, kodi: '51113333' }],
        oraret: oraret('09:00-12:00 11:00-14:00'),
        vendet: ['Alfa', 'Rr. Beta (një pjesë)'],
        komunat: ['Istog', 'Klinë'],
        arsyeja: 'Ndërrimi i shtyllës, te "Gama" <çka mbeti> & më',
        shenimet: ['emra_te_panjohur', 'kod_nga_trafostacioni', 'pa_lloj'],
      }),
      nderprerja({ id: 'b', lloji: null, daljet: [], oraret: [], vendet: [], komunat: [], arsyeja: null, gjendja: 'hequr', shenimet: ['pa_kod', 'pa_orar', 'pa_vende', 'pa_lloj'] }),
    ],
  },
  { data: '2027-01-31', nderprerjet: [] },
  { data: '2027-02-01', nderprerjet: [nderprerja({ id: 'c', lloji: 'pala_e_trete', shtrirja: 'pjese', arsyeja: '=SUM(1,2)', vendet: ['- Delta'] })] },
];
const TABELA = [
  ['2027-01-30', 'Pejë', 'Istog; Klinë', 'TS 110/10 kV Gama', 'Lugu', '51112222; 51113333', 'krejt dalja', '09:00-12:00; 11:00-14:00', 300, 'siguria e sistemit', 'Ndërrimi i shtyllës, te "Gama" <çka mbeti> & më', 'Alfa; Rr. Beta (një pjesë)', 'planifikuar', 'lista e vendeve mund të mos jetë e plotë; kodi u nxor nga trafostacioni', 'a'],
  ['2027-01-30', 'Pejë', null, 'TS 110/10 kV Gama', null, null, 'stacioni', null, null, null, null, null, 'hequr', null, 'b'],
  ['2027-02-01', 'Pejë', 'Istog', 'TS 110/10 kV Gama', 'Lugu', '51112222', 'një pjesë e daljes', '09:00-12:00', 180, 'pala e tretë', 'SUM(1,2)', 'Delta', 'planifikuar', null, 'c'],
];

/** Skedarët brenda një zip-i, sipas listës në fund të tij. E kontrollon edhe shumën e secilit. */
function hapeZip(z) {
  const fundi = z.lastIndexOf('PK\x05\x06', undefined, 'latin1');
  const skedaret = new Map();
  let i = z.readUInt32LE(fundi + 16);
  for (let n = z.readUInt16LE(fundi + 10); n > 0; n--) {
    const [emri, vendi] = [z.toString('utf8', i + 46, i + 46 + z.readUInt16LE(i + 28)), z.readUInt32LE(i + 42)];
    const nis = vendi + 30 + z.readUInt16LE(vendi + 26) + z.readUInt16LE(vendi + 28);
    const plot = inflateRawSync(z.subarray(nis, nis + z.readUInt32LE(i + 20)));
    assert.equal(crc32(plot), z.readUInt32LE(i + 16), emri);
    assert.equal(plot.length, z.readUInt32LE(i + 24), emri);
    skedaret.set(emri, plot.toString('utf8'));
    i += 46 + z.readUInt16LE(i + 28);
  }
  assert.equal(i, fundi);
  return skedaret;
}

/** Fleta si listë rreshtash, me tekstet në vend të numrave të listës së përbashkët. */
function lexoFleten(skedaret, nr) {
  const pa = (t) => t.replace(/&#(\d+);/g, (_, k) => String.fromCharCode(k));
  const tekstet = [...skedaret.get('xl/sharedStrings.xml').matchAll(/<si><t(?: xml:space="preserve")?>(.*?)<\/t><\/si>/gs)].map(([, t]) => pa(t));
  return [...skedaret.get(`xl/worksheets/sheet${nr}.xml`).matchAll(/<row r="\d+">(.*?)<\/row>/g)].map(([, r]) =>
    Object.fromEntries([...r.matchAll(/<c r="([A-Z]+)\d+" s="(\d)"( t="s")?><v>([^<]+)<\/v><\/c>/g)].map(([, k, , tekst, v]) => [k, tekst ? tekstet[v] : Number(v)])),
  );
}
const shkronjat = KOLONAT.map((_, i) => String.fromCharCode(65 + i));
const meShkronja = (r) => Object.fromEntries(r.map((v, i) => [shkronjat[i], v]).filter(([, v]) => v !== null));

test('një rresht për secilën ndërprerje, edhe për të hequrën', () => {
  assert.deepEqual(rreshtat(DITET), TABELA);
  assert.ok(TABELA.every((r) => r.length === KOLONAT.length));
});

test('secila kolonë ka shpjegim, dhe secili shënim ose shkruhet ose shihet te qeliza e zbrazët', async () => {
  assert.equal(new Set(KOLONAT.map((k) => k.emri)).size, KOLONAT.length);
  for (const k of KOLONAT) assert.match(k.shpjegimi, /^[A-ZÇË„].+\.$/, k.emri);
  const skema = JSON.parse(await readFile(new URL('../data/skema.json', import.meta.url), 'utf8')).$defs.nderprerja;
  const krejt = skema.properties.shenimet.items.enum;
  // Rekordi me lista_e_palexuar ndalet para se të hyjë te arkivi.
  assert.deepEqual([...Object.keys(SHENIMET), 'pa_kod', 'pa_orar', 'pa_vende', 'pa_lloj', 'lista_e_palexuar'].sort(), krejt.sort());
});

test('CSV-ja nis me shenjën e UTF-8 dhe i ruan presjet, thonjëzat, ë dhe ç', () => {
  const { csv } = skedaret(DITET);
  assert.deepEqual([...Buffer.from(csv).subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  const rreshtatECsv = csv.slice(1).split('\r\n');
  assert.equal(rreshtatECsv.length, 5); // koka, tri ndërprerje dhe fundi bosh
  assert.equal(rreshtatECsv[0], KOLONAT.map((k) => k.emri).join(','));
  assert.equal(
    rreshtatECsv[1],
    '2027-01-30,Pejë,Istog; Klinë,TS 110/10 kV Gama,Lugu,51112222; 51113333,krejt dalja,09:00-12:00; 11:00-14:00,300,siguria e sistemit,"Ndërrimi i shtyllës, te ""Gama"" <çka mbeti> & më",Alfa; Rr. Beta (një pjesë),planifikuar,lista e vendeve mund të mos jetë e plotë; kodi u nxor nga trafostacioni,a',
  );
  assert.equal(rreshtatECsv[2], '2027-01-30,Pejë,,TS 110/10 kV Gama,,,stacioni,,,,,,hequr,,b');
});

test('Excel-i i ka të njëjtat rreshta, me data dhe numra të vërtetë', () => {
  const s = hapeZip(skedaret(DITET).xlsx);
  const [koka, ...fleta] = lexoFleten(s, 1);
  assert.deepEqual(koka, meShkronja(KOLONAT.map((k) => k.emri)));
  // 30 janari 2027 është dita 46.417 e Excel-it, 1 shkurti dita 46.419.
  const meNumraDitesh = TABELA.map(([data, ...r]) => [{ '2027-01-30': 46_417, '2027-02-01': 46_419 }[data], ...r]);
  assert.deepEqual(fleta, meNumraDitesh.map(meShkronja));
  assert.match(s.get('xl/worksheets/sheet1.xml'), /<autoFilter ref="A1:O4"\/>/);
  assert.match(s.get('xl/workbook.xml'), /<sheet name="Ndërprerjet" .*<sheet name="Shpjegimi" .*localSheetId="0" hidden="1">'Ndërprerjet'!\$A\$1:\$O\$4</);
  const shpjegimi = lexoFleten(s, 2);
  assert.deepEqual(shpjegimi.slice(1, KOLONAT.length + 1), KOLONAT.map((k) => ({ A: k.emri, B: k.shpjegimi })));
  assert.deepEqual(shpjegimi[KOLONAT.length + 2], { A: 'ditët', B: '2027-01-30 deri 2027-02-01' });
  for (const emri of s.keys()) assert.equal(s.get('[Content_Types].xml').includes(`"/${emri}"`), emri.startsWith('xl/') && !emri.endsWith('.rels'), emri);
});

test('skedari Excel nuk prishet nga shenjat e padukshme dhe del njësoj sa herë që të dhënat janë njësoj', () => {
  const fleta = [{ emri: 'A & B', kolonat: [{ emri: 'x', gjeresia: 5 }, ...Array.from({ length: 27 }, (_, i) => ({ emri: `k${i}`, tipi: 'numri', gjeresia: 5 }))], rreshtat: [[' a\u0000\u000bb\tç\n]]>', ...Array.from({ length: 27 }, (_, i) => i)]] }];
  const s = hapeZip(xlsx(fleta));
  const [, r] = lexoFleten(s, 1);
  assert.equal(r.A, ' ab\tç\n]]>');
  assert.match(s.get('xl/sharedStrings.xml'), /<t>x<\/t>.*<t xml:space="preserve"> ab/);
  assert.deepEqual([r.B, r.Z, r.AA, r.AB], [0, 24, 25, 26]);
  assert.match(s.get('xl/workbook.xml'), /<sheet name="A &#38; B"/);
  assert.doesNotMatch(s.get('xl/workbook.xml'), /definedName/);
  assert.ok(xlsx(fleta).equals(xlsx(fleta)));
});

test('JSON-i i ka ditët ashtu si janë te arkivi, një ditë për rresht', () => {
  const { json } = skedaret(DITET);
  const { ditet, ...koka } = JSON.parse(json);
  assert.deepEqual(ditet, DITET);
  assert.deepEqual(Object.keys(koka), ['burimi', 'licenca', 'shpjegimi', 'nga', 'deri']);
  assert.deepEqual([koka.nga, koka.deri], ['2027-01-30', '2027-02-01']);
  assert.equal(json.trimEnd().split('\n').length, DITET.length + 2);
});

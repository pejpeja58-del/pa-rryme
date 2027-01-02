#!/usr/bin/env node
// E përgatit data/kufijte.json: vijën e secilës komunë për hartën e faqes. Niset vetëm kur ndryshojnë kufijtë.
// Si merret dhe si thjeshtohet skedari i hyrjes shkruan te data/README.md.

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA = join(dirname(fileURLToPath(import.meta.url)), '../data');
const GJERESIA = 1000;
// Emrat e geoBoundaries që shkruhen ndryshe te data/komunat.json.
const EMRAT = { Gjakova: 'Gjakovë', Gracanica: 'Graçanicë', 'Han i Elezit': 'Hani i Elezit', Kamenica: 'Kamenicë', Klina: 'Klinë', Malisheva: 'Malishevë', Mamusha: 'Mamushë', Mitrovica: 'Mitrovicë', 'North Mitrovica': 'Mitrovicë e Veriut', Peja: 'Pejë', Podujeva: 'Podujevë', Pristina: 'Prishtinë', Suhareka: 'Suharekë' };

/** Larg sa është pika nga buza më e afërt. Jashtë komunës del numër negativ. */
function larg([x, y], rrethi) {
  let brenda = false;
  let afer = Infinity;
  rrethi.forEach(([x2, y2], i) => {
    const [x1, y1] = rrethi[(i || rrethi.length) - 1];
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) brenda = !brenda;
    const t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2 || 1)));
    afer = Math.min(afer, Math.hypot(x - x1 - t * (x2 - x1), y - y1 - t * (y2 - y1)));
  });
  return brenda ? afer : -afer;
}

/** Pika më e largët nga buzët, ku hyn më së miri emri. */
function qendra(rrethi) {
  const [xs, ys] = [0, 1].map((i) => rrethi.map((p) => p[i]));
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  let mira = { d: -Infinity };
  for (let x = x0; x <= Math.max(...xs); x += 4) {
    for (let y = y0; y <= Math.max(...ys); y += 4) {
      const d = larg([x, y], rrethi);
      if (d > mira.d) mira = { d, p: [x, y] };
    }
  }
  return mira.p;
}

/** Vija e një rrethi për SVG-në, me hapa nga pika e mëparshme. Pika që bie mbi të mëparshmen kapërcehet. */
function vija(rrethi) {
  const pikat = rrethi.filter(([x, y], i) => !i || x !== rrethi[i - 1][0] || y !== rrethi[i - 1][1]);
  return `M${pikat[0].join(' ')}l${pikat.slice(1, -1).map(([x, y], i) => `${x - pikat[i][0]} ${y - pikat[i][1]}`).join(' ')}z`;
}

const { features } = JSON.parse(await readFile(process.argv[2], 'utf8'));
const pjeset = (g) => (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]);
const krejt = features.flatMap((f) => pjeset(f.geometry).flat(2));
const [majtas, djathtas] = [Math.min, Math.max].map((m) => krejt.reduce((a, [x]) => m(a, x), krejt[0][0]));
const [poshte, lart] = [Math.min, Math.max].map((m) => krejt.reduce((a, [, y]) => m(a, y), krejt[0][1]));
const shkalla = GJERESIA / (djathtas - majtas);
const pika = ([x, y]) => [Math.round((x - majtas) * shkalla), Math.round((lart - y) * shkalla)];

const komunat = {};
for (const f of features) {
  const emri = f.properties.shapeName.replace(/^Municipality of /, '');
  const rrathet = pjeset(f.geometry).map((p) => p.map((r) => r.map(pika)));
  const madhi = rrathet.map((p) => p[0]).reduce((a, b) => (b.length > a.length ? b : a));
  komunat[EMRAT[emri] ?? emri] = { vija: rrathet.flat().map(vija).join(''), qendra: qendra(madhi) };
}
const teTonat = Object.keys(JSON.parse(await readFile(join(DATA, 'komunat.json'), 'utf8')));
const mungojne = teTonat.filter((k) => !komunat[k]);
if (mungojne.length || Object.keys(komunat).length !== teTonat.length) throw new Error(`Komunat nuk përputhen. Mungojnë: ${mungojne.join(', ') || 'asnjë'}.`);

const dalja = {
  burimi: 'geoBoundaries, XKX ADM2, https://www.geoboundaries.org, nga OpenStreetMap',
  licenca: 'ODbL 1.0, © kontribuesit e OpenStreetMap, https://www.openstreetmap.org/copyright',
  gjeresia: GJERESIA,
  lartesia: Math.round((lart - poshte) * shkalla),
  komunat: Object.fromEntries(teTonat.map((k) => [k, komunat[k]])),
};
await writeFile(join(DATA, 'kufijte.json'), `${JSON.stringify(dalja, null, 1)}\n`);
console.log(`${teTonat.length} komuna, ${dalja.gjeresia} me ${dalja.lartesia}.`);

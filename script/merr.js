// Komanda: node script/merr.js --dosja ../pa-rryme-arkiv

import { realpath, stat } from 'node:fs/promises';
import { dirname, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { kalimi } from './kalimi.js';
import { RAJONET, shtoDite } from './keds.js';

const NDIHMA = `Merr njoftimet e KEDS-it dhe i ruan te arkivi.

  node script/merr.js --dosja ../pa-rryme-arkiv

  --dosja   ku ruhen origjinalet; duhet të jetë jashtë kësaj repoje
  --nga     dita e parë, për shembull 2027-01-31 (pa të: sot)
  --dite    sa ditë merren (pa të: 5)
  --faqja   adresë tjetër në vend të KEDS-it, vetëm për prova`;

const FJALET = {
  i_ri: 'i ri',
  ndryshoi: 'ndryshoi',
  u_hoq: 'u hoq',
  njesoj: 'njësoj',
  pa_njoftim: '–',
  gabim: 'GABIM',
};

function ndalu(arsyeja) {
  console.error(`${arsyeja}\n\n${NDIHMA}`);
  process.exit(2);
}

/** Origjinalet nuk guxojnë të bien te repoja publike, as rastësisht. */
async function kontrolloDosjen(dosja) {
  const info = await stat(dosja).catch(() => null);
  if (!info?.isDirectory()) ndalu(`Dosja "${dosja}" nuk ekziston.`);
  const repoja = await realpath(dirname(dirname(fileURLToPath(import.meta.url))));
  const rruga = relative(repoja, await realpath(dosja));
  if (!rruga.startsWith('..') && !isAbsolute(rruga)) ndalu('Origjinalet nuk ruhen te repoja publike. Zgjidh një dosje jashtë saj.');
}

let opsionet;
try {
  opsionet = parseArgs({
    options: {
      dosja: { type: 'string' },
      nga: { type: 'string' },
      dite: { type: 'string', default: '5' },
      faqja: { type: 'string' },
      ndihma: { type: 'boolean' },
    },
  }).values;
} catch (e) {
  ndalu(e.message);
}

const { dosja, nga, faqja, ndihma } = opsionet;
const dite = Number(opsionet.dite);
if (ndihma) {
  console.log(NDIHMA);
  process.exit(0);
}
if (!dosja) ndalu('Mungon --dosja.');
if (nga && !(/^\d{4}-\d{2}-\d{2}$/.test(nga) && shtoDite(nga, 0) === nga)) ndalu(`"${nga}" nuk është datë.`);
if (!Number.isInteger(dite) || dite < 1 || dite > 366) ndalu('--dite duhet të jetë numër nga 1 deri në 366.');
await kontrolloDosjen(dosja);

const emrat = Object.keys(RAJONET);
const rreshti = (fillimi, qelizat) => [fillimi.padEnd(10), ...qelizat.map((q) => q.padEnd(9))].join('  ').trimEnd();
console.log(rreshti('data', emrat));
const p = await kalimi({
  dosja,
  nga,
  dite,
  faqja,
  trego: (data, ndodhi) => console.log(rreshti(data, emrat.map((e) => FJALET[ndodhi[e]] ?? ''))),
});

const uLexuan = p.i_ri + p.ndryshoi + p.u_hoq + p.njesoj + p.pa_njoftim;
console.log(`\n${p.kerkesa} kërkesa. U lexuan ${uLexuan}, gabime ${p.gabim}.`);
console.log(`Njoftime: ${p.i_ri} të reja, ${p.ndryshoi} të ndryshuara, ${p.u_hoq} të hequra, ${p.njesoj} njësoj si më parë.`);
if (p.vit_tjeter) console.log(`Kujdes: ${p.vit_tjeter} përgjigje ishin nga një vit tjetër dhe nuk u ruajtën.`);
for (const [gabimi, sa] of Object.entries(p.gabimet)) console.log(`Gabim: ${gabimi} (${sa})`);

// Gabimet e pakta lexohen vetë në kalimin tjetër. Kodi 1 do të thotë që nuk u lexua asgjë.
if (!uLexuan) process.exitCode = 1;

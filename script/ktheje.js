// Komanda: node script/ktheje.js --dosja ../pa-rryme-arkiv --data 2026-12-18
// I kthen njoftimet e ruajtura të një dite në JSON sipas data/skema.json.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { lexoDiten } from './arkivi.js';
import { nxirr } from './fushat.js';
import { FAQJA, RAJONET, shtoDite } from './keds.js';
import { ndaj } from './ndarja.js';
import { celesi } from './vendet.js';

/** Vendimet për emrat ruhen te `vendimet.json` e arkivit, sepse përmbajnë edhe emra që nuk publikohen. */
export function vendimetPer(rajoni, { rruget = {}, miratuar = [], ndreqje = {} } = {}) {
  return {
    rruget: new Set(rruget[rajoni] ?? []),
    miratuar: new Set(miratuar.map(celesi)),
    ndreqje: new Map(Object.entries(ndreqje).map(([para, pas]) => [celesi(para), pas])),
  };
}

/**
 * `rajonet`: { Prishtinë: { gjendja, lexuar, html } }.
 * Kthen { dita, pritje }: dita është gati për skemën, `pritje` janë emrat që duhet t'i shohë dikush.
 */
export function ktheDiten(data, rajonet, vendimet) {
  const nderprerjet = [];
  const pritje = [];
  const gjendjet = {};
  const numrat = new Map();
  let lexuar = null;
  for (const rajoni of Object.keys(RAJONET)) {
    const r = rajonet[rajoni];
    if (!r) continue;
    gjendjet[rajoni] = r.gjendja;
    if (r.lexuar && (!lexuar || r.lexuar > lexuar)) lexuar = r.lexuar;
    if (!r.html) continue;
    for (const blloku of ndaj(r.html)) {
      for (const { rekordi, pritje: p } of nxirr(blloku, { data, rajoni, vendimet: vendimetPer(rajoni, vendimet) })) {
        const n = (numrat.get(rekordi.id) ?? 0) + 1;
        numrat.set(rekordi.id, n);
        if (n > 1) rekordi.id += `-${n}`;
        nderprerjet.push(rekordi);
        if (p.length) pritje.push({ id: rekordi.id, emrat: p });
      }
    }
  }
  const burimi = { emri: 'KEDS', faqja: `${FAQJA}/shq/punime-ne-rrjet/njoftime-per-punime-ne-rrjet/`, lexuar: lexuar?.slice(0, 10) ?? null };
  return { dita: { data, burimi, rajonet: gjendjet, nderprerjet }, pritje };
}

async function main() {
  const { values: o } = parseArgs({ options: { dosja: { type: 'string' }, data: { type: 'string' } } });
  if (!o.dosja || !o.data || !/^\d{4}-\d{2}-\d{2}$/.test(o.data) || shtoDite(o.data, 0) !== o.data) {
    console.error('Përdorimi: node script/ktheje.js --dosja ../pa-rryme-arkiv --data 2027-01-31');
    process.exit(2);
  }
  const ruajtur = await lexoDiten(o.dosja, o.data);
  if (!Object.keys(ruajtur.rajonet).length) {
    console.error(`Te arkivi nuk ka asgjë për ${o.data}.`);
    process.exit(1);
  }
  const rajonet = Object.fromEntries(
    Object.entries(ruajtur.rajonet).map(([rajoni, r]) => [rajoni, { ...r, html: r.gjendja === 'njoftim' ? r.versionet.at(-1).pergjigjja.Description.Description : null }]),
  );
  const vendimet = JSON.parse(await readFile(join(o.dosja, 'vendimet.json'), 'utf8').catch((e) => (e.code === 'ENOENT' ? '{}' : Promise.reject(e))));
  const { dita, pritje } = ktheDiten(o.data, rajonet, vendimet);

  // Rezultati mbetet te arkivi privat derisa ta kalojë kontrollin e fazës 12.
  for (const [dosja, permbajtja] of [['pastruar', dita], ['pritje', pritje]]) {
    const vendi = join(o.dosja, dosja, o.data.slice(0, 4), `${o.data}.json`);
    await mkdir(dirname(vendi), { recursive: true });
    await writeFile(vendi, JSON.stringify(permbajtja, null, 2) + '\n');
  }
  console.log(`${o.data}: ${dita.nderprerjet.length} ndërprerje. ${new Set(pritje.flatMap((p) => p.emrat)).size} emra presin miratim.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();

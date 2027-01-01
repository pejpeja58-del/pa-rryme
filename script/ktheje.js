// Komanda: node script/ktheje.js --dosja ../pa-rryme-arkiv --data 2026-12-18
// I kthen njoftimet e ruajtura të një dite në JSON sipas data/skema.json.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { lexoDiten } from './arkivi.js';
import { bashkoDyfishat, ndiqNdryshimet } from './bashkimi.js';
import { nxirr } from './fushat.js';
import { FAQJA, RAJONET, dataLokale, shtoDite } from './keds.js';
import { ndaj, rreshtat } from './ndarja.js';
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
 * `rajonet`: { Prishtinë: { gjendja, lexuar, versionet: [{ lexuar, html }] } }, ku `html: null` do të thotë që njoftimi u hoq.
 * Kthen { dita, pritje }: dita është gati për skemën, `pritje` janë emrat që duhet t'i shohë dikush: [{ rajoni, emri }].
 */
export function ktheDiten(data, rajonet, vendimet) {
  const rekordet = [];
  const pritje = new Map();
  const gjendjet = {};
  let lexuar = null;
  for (const rajoni of Object.keys(RAJONET)) {
    const r = rajonet[rajoni];
    if (!r) continue;
    gjendjet[rajoni] = r.gjendja;
    if (r.lexuar && (!lexuar || r.lexuar > lexuar)) lexuar = r.lexuar;
    rekordet.push(
      ...ndiqNdryshimet(
        (r.versionet ?? []).map(({ lexuar, html }) => ({
          lexuar,
          kaloiDita: dataLokale(new Date(lexuar)) > data,
          teksti: html ? rreshtat(html).join('\n').trim() : '',
          rekordet: (html ? ndaj(html) : []).flatMap((blloku) =>
            nxirr(blloku, { data, rajoni, vendimet: vendimetPer(rajoni, vendimet) }).map(({ rekordi, pritje: emrat }) => {
              for (const emri of emrat) pritje.set(`${rajoni} ${emri}`, { rajoni, emri });
              return rekordi;
            }),
          ),
        })),
      ),
    );
  }
  // ID-ja e njëjtë merr `-2` sipas radhës kur u pa, që një rekord i ri të mos ia ndërrojë ID-në të vjetrit.
  const bashkuar = bashkoDyfishat(rekordet);
  const numrat = new Map();
  const idte = new Map();
  for (const r of [...bashkuar].sort((a, b) => (a.pare < b.pare ? -1 : a.pare > b.pare ? 1 : 0))) {
    const n = (numrat.get(r.id) ?? 0) + 1;
    numrat.set(r.id, n);
    idte.set(r, n > 1 ? `${r.id}-${n}` : r.id);
  }
  const nderprerjet = bashkuar.map((r) => {
    const { pare, ...rekordi } = { ...r, id: idte.get(r) };
    return rekordi;
  });
  const burimi = { emri: 'KEDS', faqja: `${FAQJA}/shq/punime-ne-rrjet/njoftime-per-punime-ne-rrjet/`, lexuar: lexuar?.slice(0, 10) ?? null };
  return { dita: { data, burimi, rajonet: gjendjet, nderprerjet }, pritje: [...pritje.values()] };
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
    Object.entries(ruajtur.rajonet).map(([rajoni, r]) => [rajoni, { ...r, versionet: r.versionet.map((v) => ({ lexuar: v.lexuar, html: v.pergjigjja?.Description.Description ?? null })) }]),
  );
  const vendimet = JSON.parse(await readFile(join(o.dosja, 'vendimet.json'), 'utf8').catch((e) => (e.code === 'ENOENT' ? '{}' : Promise.reject(e))));
  const { dita, pritje } = ktheDiten(o.data, rajonet, vendimet);

  // Rezultati mbetet te arkivi privat derisa ta kalojë kontrollin e fazës 12.
  for (const [dosja, permbajtja] of [['pastruar', dita], ['pritje', pritje]]) {
    const vendi = join(o.dosja, dosja, o.data.slice(0, 4), `${o.data}.json`);
    await mkdir(dirname(vendi), { recursive: true });
    await writeFile(vendi, JSON.stringify(permbajtja, null, 2) + '\n');
  }
  console.log(`${o.data}: ${dita.nderprerjet.length} ndërprerje. ${new Set(pritje.map((p) => p.emri)).size} emra presin miratim.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();

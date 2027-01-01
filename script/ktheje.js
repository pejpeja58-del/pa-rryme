// Komanda: node script/ktheje.js --dosja ../pa-rryme-arkiv
// I kthen njoftimet e ruajtura në JSON sipas data/skema.json dhe i ndal rekordet që duken gabim.

import { readFileSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { lexoDiten } from './arkivi.js';
import { bashkoDyfishat, ndiqNdryshimet } from './bashkimi.js';
import { lidhVendet } from './fjalori.js';
import { nxirr } from './fushat.js';
import { FAQJA, RAJONET, dataLokale, shtoDite } from './keds.js';
import { kontrollo } from './kontrolli.js';
import { ndaj, rreshtat } from './ndarja.js';
import { celesi, celesiIFjalorit } from './vendet.js';

/** Kalimet janë 12 orë larg njëri-tjetrit. Kush mbetet kaq prapa nuk u përgjigj në kalimin e fundit. */
const VONESA = 6 * 3_600_000;

const SKEMA = JSON.parse(readFileSync(new URL('../data/skema.json', import.meta.url), 'utf8'));

/** Vendimet për emrat ruhen te `vendimet.json` e arkivit, sepse përmbajnë edhe emra që nuk publikohen. */
export function vendimetPer(rajoni, { rruget = {}, miratuar = [], ndreqje = {}, fjalori = {} } = {}) {
  return {
    fshatrat: new Set(fjalori.fshatrat ?? []),
    njohura: new Set(fjalori.rruget ?? []),
    rruget: new Set((rruget[rajoni] ?? []).map(celesiIFjalorit)),
    miratuar: new Set(miratuar.map(celesi)),
    ndreqje: new Map(Object.entries(ndreqje).map(([para, pas]) => [celesi(para), pas])),
  };
}

/**
 * `rajonet`: { Prishtinë: { gjendja, lexuar, versionet: [{ lexuar, html }] } }, ku `html: null` do të thotë që njoftimi u hoq.
 * Kthen { dita, pritje, dyshimta }: `dita` ka vetëm rekordet që e kaluan kontrollin, `pritje` janë emrat që nuk
 * publikohen pa i parë dikush ([{ rajoni, emri }]), dhe `dyshimta` çka u ndal, me arsyen.
 */
export function ktheDiten(data, rajonet, vendimet) {
  const rekordet = [];
  const pritje = new Map();
  const njoftimet = {};
  const gjendjet = {};
  let lexuar = null;
  for (const rajoni of Object.keys(RAJONET)) {
    const r = rajonet[rajoni];
    if (!r) continue;
    gjendjet[rajoni] = r.gjendja;
    if (r.lexuar && (!lexuar || r.lexuar > lexuar)) lexuar = r.lexuar;
    const teRajonit = vendimetPer(rajoni, vendimet);
    const versionet = (r.versionet ?? []).map((v) => ({ ...v, teksti: v.html ? rreshtat(v.html).join('\n').trim() : '' }));
    if (versionet.at(-1)?.html) {
      njoftimet[rajoni] = versionet.at(-1).teksti;
      if (!njoftimet[rajoni]) gjendjet[rajoni] = 'njoftim_bosh';
    }
    rekordet.push(
      ...ndiqNdryshimet(
        versionet.map(({ lexuar, html, teksti }) => ({
          lexuar,
          kaloiDita: dataLokale(new Date(lexuar)) > data,
          teksti,
          rekordet: (html ? ndaj(html) : []).flatMap((blloku) =>
            nxirr(blloku, { data, rajoni, vendimet: teRajonit }).map(({ rekordi, pritje: emrat }) => {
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
    // Vendet mund të jenë bashkuar nga dy njoftime, prandaj komunat llogariten në fund.
    const { pare, ...rekordi } = { ...r, id: idte.get(r), komunat: lidhVendet(r).komunat };
    return rekordi;
  });
  const vonuar = Object.entries(rajonet).filter(([, r]) => r.lexuar && new Date(lexuar) - new Date(r.lexuar) > VONESA);
  const burimi = {
    emri: 'KEDS',
    faqja: `${FAQJA}/shq/punime-ne-rrjet/njoftime-per-punime-ne-rrjet/`,
    lexuar: lexuar?.slice(0, 10) ?? null,
    ...(vonuar.length && { vonuar: Object.fromEntries(vonuar.map(([rajoni, r]) => [rajoni, r.lexuar])) }),
  };
  return { ...kontrollo({ data, burimi, rajonet: gjendjet, ne_kontroll: 0, nderprerjet }, njoftimet, SKEMA, vendimet?.shqyrtuar), pritje: [...pritje.values()] };
}

/** Ditët që janë te arkivi, nga më e vjetra. */
async function ditetEArkivit(dosja) {
  const vitet = (await readdir(dosja)).filter((emri) => /^\d{4}$/.test(emri));
  const skedaret = await Promise.all(vitet.map((viti) => readdir(join(dosja, viti))));
  return skedaret
    .flat()
    .filter((emri) => /^\d{4}-\d{2}-\d{2}\.json$/.test(emri))
    .map((emri) => emri.slice(0, 10))
    .sort();
}

const lexoJson = async (rruga) => JSON.parse(await readFile(rruga, 'utf8').catch((e) => (e.code === 'ENOENT' ? '{}' : Promise.reject(e))));

/** Lista bosh nuk lë skedar pas vetes, që dosja `dyshimta` të ketë vetëm ditët që duhen parë. */
async function shkruaj(vendi, permbajtja) {
  if (Array.isArray(permbajtja) && !permbajtja.length) return rm(vendi, { force: true });
  await mkdir(dirname(vendi), { recursive: true });
  await writeFile(vendi, JSON.stringify(permbajtja, null, 2) + '\n');
}

async function main() {
  const { values: o } = parseArgs({ options: { dosja: { type: 'string' }, data: { type: 'string' } } });
  if (!o.dosja || (o.data && (!/^\d{4}-\d{2}-\d{2}$/.test(o.data) || shtoDite(o.data, 0) !== o.data))) {
    console.error('Përdorimi: node script/ktheje.js --dosja ../pa-rryme-arkiv [--data 2027-01-31]');
    process.exit(2);
  }
  // Ditët e vjetra kthehen prapë çdo herë, që një emër i miratuar ose një ndreqje e kodit të hyjë kudo.
  const ditet = o.data ? [o.data] : await ditetEArkivit(o.dosja);
  const vendimet = { ...(await lexoJson(join(o.dosja, 'vendimet.json'))), fjalori: await lexoJson(join(o.dosja, 'fjalori.json')) };
  const numri = { nderprerje: 0, arsyet: new Map(), emra: new Set() };
  for (const data of ditet) {
    const ruajtur = await lexoDiten(o.dosja, data);
    if (!Object.keys(ruajtur.rajonet).length) {
      console.error(`Te arkivi nuk ka asgjë për ${data}.`);
      process.exit(1);
    }
    const rajonet = Object.fromEntries(
      Object.entries(ruajtur.rajonet).map(([rajoni, r]) => [rajoni, { ...r, versionet: r.versionet.map((v) => ({ lexuar: v.lexuar, html: v.pergjigjja?.Description.Description ?? null })) }]),
    );
    let rezultati;
    try {
      rezultati = ktheDiten(data, rajonet, vendimet);
    } catch (e) {
      // Një ditë që e rrëzon skriptin nuk guxon t'i ndalë të tjerat. Skedari i vjetër i asaj dite mbetet.
      numri.arsyet.set(`${data}: skripti dështoi, ${e.message}`, true);
      process.exitCode = 1;
      continue;
    }
    const { dita, pritje, dyshimta } = rezultati;
    for (const [dosja, permbajtja] of Object.entries({ pastruar: dita, dyshimta, pritje })) await shkruaj(join(o.dosja, dosja, data.slice(0, 4), `${data}.json`), permbajtja);
    numri.nderprerje += dita.nderprerjet.length;
    for (const { rajoni, arsyet } of dyshimta) numri.arsyet.set(`${data} ${rajoni}: ${arsyet.join(', ')}`, true);
    for (const { emri } of pritje) numri.emra.add(emri);
  }
  console.log(`${ditet.length} ditë: ${numri.nderprerje} ndërprerje të pastruara, ${numri.arsyet.size} në kontroll, ${numri.emra.size} emra të panjohur.`);
  for (const arsyeja of numri.arsyet.keys()) console.log(`Kontroll: ${arsyeja}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();

// Komanda: node site/ndertoj.js --dosja ../pa-rryme-arkiv --dalja ../faqja
// E ndërton faqen "Sot dhe nesër" nga ditët e pastruara. Origjinalet nuk i lexon.

import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { RAJONET, celesi, esc, grupet, kurU, meFjale, mesazhet, neKosove, rreshti, shtoDite } from './faqja.js';

const BURIMI = fileURLToPath(new URL('.', import.meta.url));
const KOPJOHEN = ['stili.css', 'pa-js.css', 'faqja.js', 'ikona.svg', 'shkronjat'];
const DITE = 5; // aq sa i jep KEDS-i përpara; kështu faqja vlen edhe kur një lexim dështon

const ROMAKE = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };

/**
 * Dy çelësa për të njëjtin vend: njëri për emrat e ngjitur ("Llapna sellë", "Llapnasella"), tjetri për mbaresat
 * brenda emrit ("Zabeli i Naltë", "Zabel i Naltë"). Numri mbetet, sepse "Drenasi I" dhe "Drenasi II" janë dy vende.
 */
function celesatEShfaqjes(v) {
  const k = celesi(v.replace(/(?<=[\p{Ll}\s.])(?:IX|IV|V?I{1,3}|V|X)$/u, (r) => ` ${ROMAKE[r]}`));
  return [/(?<=\p{L}{3})[aeiu]$/u, /(?<=\p{L}{3})[aeiu](?!\p{L})/gu].map((mbaresa) => k.replace(mbaresa, '').replaceAll(' ', ''));
}

/** "Fsh. Lebanë" bëhet "Lebanë", "KUVENDI I ARBËRIT" bëhet "Kuvendi i Arbërit". Shkurtesat si "EULEX" mbeten. */
function shkruajBukur(v) {
  let e = v.replace(/^fsh\.\s*/iu, '');
  if (/\p{Lu}{6}/u.test(e) && !/\p{Ll}{2}/u.test(e)) e = e.toLowerCase().replace(/(?<![\p{L}\d])\p{L}(?=\p{L}{2})/gu, (c) => c.toUpperCase());
  return e.charAt(0).toUpperCase() + e.slice(1);
}

const theksat = (v) => (v.match(/[ëçËÇ]/g) ?? []).length;

/** I njëjti vend i shkruar disa herë, si "Çagllavica, Çagllavicë", del një herë. Gabimet e shtypit mbeten për fjalorin. */
export function pastroEmrat(vendet) {
  const dalin = [];
  const ku = new Map();
  for (const v of vendet) {
    const emri = shkruajBukur(v);
    const celesat = celesatEShfaqjes(emri);
    const i = ku.get(celesat[0]) ?? ku.get(celesat[1]) ?? dalin.length;
    for (const k of celesat) ku.set(k, i);
    if (!dalin[i] || theksat(emri) > theksat(dalin[i])) dalin[i] = emri;
  }
  return dalin;
}

/** Vetëm fushat që i duhen faqes, që ajo të hapet shpejt edhe me internet të dobët. */
export const perFaqen = ({ data, burimi, rajonet, ne_kontroll, nderprerjet }) => ({
  data,
  ...(burimi.vonuar && { vonuar: burimi.vonuar }),
  rajonet,
  ne_kontroll,
  nderprerjet: nderprerjet.map(({ id, rajoni, stacioni, daljet, oraret, vendet, arsyeja, shenimet, gjendja, ndryshimet }) => ({
    id, rajoni, stacioni, oraret, arsyeja, gjendja,
    daljet: daljet.map(({ emri, kodi }) => ({ emri, kodi })),
    vendet: pastroEmrat(vendet),
    shenimet: shenimet.filter((s) => s === 'emra_te_panjohur'),
    ndryshimet: ndryshimet.filter((n) => n.fusha === 'oraret').map(({ fusha, para }) => ({ fusha, para })),
  })),
});

/** Faqja pa JavaScript: dy ditët njëra pas tjetrës, me orarin e plotë. */
function listaPaJs(T, tani) {
  const { data: sot } = neKosove(tani);
  return [sot, shtoDite(sot, 1)]
    .map((data, i) => {
      const dita = T.ditet.find((d) => d.data === data);
      const g = grupet(dita?.nderprerjet ?? [], false, '');
      const rreshtat = g.flatMap((x) => x.rreshtat).map((x) => rreshti(x, { meRajon: true }));
      const m = mesazhet(dita, { eshteSot: i === 0, gjetur: rreshtat.length, tani });
      return `<section><h2>${i ? 'Nesër' : 'Sot'}, ${meFjale(data)}</h2>${m.join('')}<ul>${rreshtat.join('')}</ul></section>`;
    })
    .join('');
}

/** `T`: { lexuar, ditet, prova? }. Kthen HTML-në e plotë. */
export function faqja(shablloni, T, tani) {
  const { data: sot } = neKosove(tani);
  const vendos = {
    prova: T.prova ? `<p class="prova">Provë me një ditë të kaluar: ${meFjale(sot)} ${sot.slice(0, 4)}, ora ${neKosove(tani).ora}.</p>` : '',
    ditet: [0, 1].map((i) => `<button type="button" aria-pressed="${!i}">${i ? 'Nesër' : 'Sot'}, ${meFjale(shtoDite(sot, i))}</button>`).join(''),
    rajonet: [null, ...RAJONET].map((q) => `<button type="button" aria-pressed="${!q}"${q ? ` data-rajoni="${esc(q)}"` : ''}><b>${esc(q ?? 'Krejt')}</b><span>–</span></button>`).join(''),
    lista: listaPaJs(T, tani),
    lexuar: kurU(T.lexuar, tani),
    'te-dhenat': JSON.stringify(T).replaceAll('<', '\\u003c'),
  };
  return shablloni.replace(/<!-- ([\w-]+) -->/g, (e, emri) => vendos[emri] ?? e);
}

const lexoJson = async (rruga) => JSON.parse(await readFile(rruga, 'utf8'));

/** Koha e leximit të fundit që dha diçka, nga ditari i kalimeve. Ditët para tij e kanë vetëm datën. */
async function leximiIFundit(dosja, ditet) {
  const vitet = (await readdir(join(dosja, 'kalimet')).catch(() => [])).filter((s) => s.endsWith('.jsonl')).sort();
  for (const s of vitet.reverse()) {
    const kalimet = (await readFile(join(dosja, 'kalimet', s), 'utf8')).split('\n').filter(Boolean).map((r) => JSON.parse(r));
    const mire = kalimet.findLast((k) => k.gabim < k.kerkesa && k.nga <= ditet.at(-1).data && k.koha.slice(0, 10) >= shtoDite(ditet[0].data, -2));
    if (mire) return mire.koha;
  }
  return ditet[0].burimi.lexuar;
}

async function main() {
  const { values: o } = parseArgs({ options: { dosja: { type: 'string' }, dalja: { type: 'string' }, prova: { type: 'string' } } });
  if (!o.dosja || !o.dalja || (o.prova && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(o.prova))) {
    console.error('Përdorimi: node site/ndertoj.js --dosja ../pa-rryme-arkiv --dalja ../faqja [--prova 2026-12-18T12:20]');
    process.exit(2);
  }
  // Ora e provës jepet si në Kosovë. Zhvendosja merret nga vetë kalendari, sepse ndryshon verës dhe dimrit.
  const sikurUtc = o.prova && new Date(`${o.prova}:00Z`);
  const { data, ora } = sikurUtc ? neKosove(sikurUtc) : {};
  const tani = sikurUtc ? new Date(2 * sikurUtc - new Date(`${data}T${ora}:00Z`)) : new Date();
  const { data: sot } = neKosove(tani);

  const ditet = [];
  for (let i = 0; i < DITE; i++) {
    const d = shtoDite(sot, i);
    const dita = await lexoJson(join(o.dosja, 'pastruar', d.slice(0, 4), `${d}.json`)).catch((e) => (e.code === 'ENOENT' ? null : Promise.reject(e)));
    if (dita) ditet.push(dita);
  }
  // Një faqe pa asnjë ditë do të dukej sikur rryma nuk ndalet askund.
  if (ditet[0]?.data !== sot) {
    console.error(`Te arkivi nuk është dita e sotme, ${sot}. Faqja nuk u ndërtua.`);
    process.exit(1);
  }

  const T = { lexuar: await leximiIFundit(o.dosja, ditet), ...(o.prova && { prova: tani.toISOString() }), ditet: ditet.map(perFaqen) };
  await mkdir(o.dalja, { recursive: true });
  for (const emri of KOPJOHEN) await cp(join(BURIMI, emri), join(o.dalja, emri), { recursive: true });
  let shablloni = await readFile(join(BURIMI, 'index.html'), 'utf8');
  for (const emri of ['stili.css', 'faqja.js']) {
    const v = createHash('sha256').update(await readFile(join(BURIMI, emri))).digest('hex').slice(0, 8);
    shablloni = shablloni.replace(`"${emri}"`, `"${emri}?v=${v}"`);
  }
  await writeFile(join(o.dalja, 'index.html'), faqja(shablloni, T, tani));
  await writeFile(join(o.dalja, 'te-dhenat.json'), JSON.stringify(T) + '\n');
  console.log(`Faqja u ndërtua për ${sot}: ${T.ditet.length} ditë, ${T.ditet.reduce((n, d) => n + d.nderprerjet.length, 0)} ndërprerje.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();

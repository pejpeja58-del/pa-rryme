// Komanda: node site/ndertoj.js --dosja ../pa-rryme-arkiv --dalja ../faqja
// E ndërton faqen "Sot dhe nesër" nga ditët e pastruara. Origjinalet nuk i lexon.

import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { RAJONET, esc, grupet, kurU, meFjale, mesazhet, neKosove, rreshti, shtoDite } from './faqja.js';

const BURIMI = fileURLToPath(new URL('.', import.meta.url));
const KOPJOHEN = ['stili.css', 'pa-js.css', 'faqja.js', 'ikona.svg', 'shkronjat'];
const DITE = 5; // aq sa i jep KEDS-i përpara; kështu faqja vlen edhe kur një lexim dështon

/** Vetëm fushat që i duhen faqes, që ajo të hapet shpejt edhe me internet të dobët. */
export const perFaqen = ({ data, burimi, rajonet, ne_kontroll, nderprerjet }) => ({
  data,
  ...(burimi.vonuar && { vonuar: burimi.vonuar }),
  rajonet,
  ne_kontroll,
  nderprerjet: nderprerjet.map(({ id, rajoni, stacioni, daljet, oraret, vendet, komunat, arsyeja, shenimet, gjendja, ndryshimet }) => ({
    id, rajoni, stacioni, oraret, vendet, komunat, arsyeja, gjendja,
    daljet: daljet.map(({ emri, kodi }) => ({ emri, kodi })),
    shenimet: shenimet.filter((s) => s === 'emra_te_panjohur'),
    ndryshimet: ndryshimet.filter((n) => n.fusha === 'oraret').map(({ fusha, para }) => ({ fusha, para })),
  })),
});

/** Shkrimet e tjera të vendeve që janë te këto ditë: { Llapllasellë: ["Laplje Selo", …] }. I duhen kërkimit. */
export function shkrimetETjera(ditet, vendet, rruget) {
  const tjera = {};
  for (const { vendet: emrat, komunat } of ditet.flatMap((d) => d.nderprerjet)) {
    for (const emri of emrat.map((v) => v.replace(' (një pjesë)', ''))) {
      const shkrimet = [rruget[emri], ...komunat.map((komuna) => vendet[komuna]?.[emri])].flatMap((x) => x ?? []);
      if (shkrimet.length) tjera[emri] = [...new Set([...(tjera[emri] ?? []), ...shkrimet])];
    }
  }
  return tjera;
}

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

/** `T`: { lexuar, ditet, tjera, prova? }. Kthen HTML-në e plotë. */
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

  const [vendet, rruget] = await Promise.all(['vendet', 'rruget'].map((emri) => lexoJson(join(BURIMI, `../data/${emri}.json`))));
  const T = { lexuar: await leximiIFundit(o.dosja, ditet), ...(o.prova && { prova: tani.toISOString() }), ditet: ditet.map(perFaqen), tjera: shkrimetETjera(ditet, vendet, rruget) };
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

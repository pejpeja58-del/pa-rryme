// Komanda: node site/ndertoj.js --dosja ../pa-rryme-arkiv --dalja ../faqja
// E ndërton faqen nga ditët e pastruara: sot, katër ditët në vijim dhe historinë. Origjinalet nuk i lexon.

import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { skedaret } from '../script/shkarkimi.js';
import { komunatPaNderprerje, statistikat } from '../script/statistikat.js';
import { RAJONET, esc, grupet, kurU, meFjale, mesazhet, neKosove, rreshti, shtoDite } from './faqja.js';
import { celesiIVendit, paPjese, perLink } from './kerkimi.js';
import { kaNumra, linketEViteve, vitiMeNumra } from './numrat.js';
import { kolonatHtml, skedari, vitetHtml } from './shkarko.js';

const BURIMI = fileURLToPath(new URL('.', import.meta.url));
const MODULET = ['kerkimi.js', 'faqja.js', 'lagjja.js', 'butonat.js']; // secili i merr vetëm ata para tij
const KOPJOHEN = ['stili.css', 'pa-js.css', 'ikona.svg', 'shkronjat', 'harta.js', ...MODULET];
const DITE = 5; // aq sa i jep KEDS-i përpara; kështu faqja vlen edhe kur një lexim dështon

/** Vetëm fushat që i duhen faqes, që ajo të hapet shpejt edhe me internet të dobët. */
const shkurto = ({ id, rajoni, lloji, stacioni, daljet, shtrirja, oraret, vendet, komunat, arsyeja, shenimet }) => ({
  id, rajoni, lloji, stacioni, shtrirja, oraret, vendet, komunat, arsyeja,
  daljet: daljet.map(({ emri, kodi }) => ({ emri, kodi })),
  shenimet: shenimet.filter((s) => s === 'emra_te_panjohur'),
});

export const perFaqen = ({ data, burimi, rajonet, ne_kontroll, nderprerjet }) => ({
  data,
  ...(burimi.vonuar && { vonuar: burimi.vonuar }),
  rajonet,
  ne_kontroll,
  nderprerjet: nderprerjet.map((r) => ({
    ...shkurto(r),
    gjendja: r.gjendja,
    ndryshimet: r.ndryshimet.filter((n) => n.fusha === 'oraret').map(({ fusha, para }) => ({ fusha, para })),
  })),
});

/**
 * Historia e një viti deri dje, sipas komunave: { Pejë: { mungojne, nderprerjet } }. `mungojne` janë ditët kur nuk e dimë
 * çka ka njoftuar KEDS-i për rajonin e komunës: dita nuk është te arkivi, nuk u lexua, ose njoftimi doli bosh.
 */
export function historiaEVitit(viti, ditet, komunat, sot) {
  const teKaluarat = new Map(ditet.filter((d) => d.data < sot).map((d) => [d.data, d]));
  const krejt = [];
  for (let d = `${viti}-01-01`; d < sot && d.startsWith(viti); d = shtoDite(d, 1)) krejt.push(d);
  const nderprerjet = [...teKaluarat.values()].flatMap((d) => d.nderprerjet.filter((r) => r.gjendja !== 'hequr').map((r) => ({ data: d.data, ...shkurto(r) })));
  const paDitur = (gjendja) => !gjendja || gjendja === 'gabim' || gjendja === 'njoftim_bosh';
  return Object.fromEntries(
    Object.entries(komunat).map(([k, { rajoni }]) => [
      k,
      { mungojne: krejt.filter((d) => paDitur(teKaluarat.get(d)?.rajonet[rajoni])).length, nderprerjet: nderprerjet.filter((r) => r.komunat.includes(k)) },
    ]),
  );
}

/**
 * Rrugët që i përmend historia, për kërkimin: { Pejë: ["Rr. …"] }. Emri pa "Rr." nuk merret, sepse mund të jetë njeri.
 * "Rr. Alfa te shkolla" gjendet te "Rr. Alfa", prandaj mbetet vetëm emri më i shkurtër.
 */
export function rrugetNga(nderprerjet) {
  const rruget = {};
  for (const r of nderprerjet) {
    for (const v of r.vendet.map(paPjese)) if (r.komunat.length && /^(?:Rr\.|Rruga|Bulevardi|Sheshi)\s/.test(v)) (rruget[r.komunat[0]] ??= new Map()).set(celesiIVendit(v), v);
  }
  const shkurto = (emrat) => [...emrat].filter(([k]) => ![...emrat.keys()].some((x) => k.startsWith(`${x} `))).map(([, v]) => v);
  return Object.fromEntries(Object.entries(rruget).map(([k, emrat]) => [k, shkurto(emrat).sort((a, b) => a.localeCompare(b, 'sq'))]));
}

/** Sa ndërprerje nuk hyjnë te asnjë vend, sepse nuk e kanë vendin ose komunën: "Rreth 7% e ndërprerjeve". */
export function paVend(nderprerjet) {
  const krejt = nderprerjet.filter((r) => r.gjendja !== 'hequr');
  const perqindja = Math.round((100 * krejt.filter((r) => !r.vendet.length || !r.komunat.length).length) / krejt.length);
  return perqindja ? `Rreth ${perqindja}% e ndërprerjeve` : 'Disa ndërprerje';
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

/** I mbush vendet si `<!-- emri -->`. Ato që nuk janë te `vlerat` mbeten siç janë. */
const mbush = (shablloni, vlerat) => shablloni.replace(/<!-- ([\w-]+) -->/g, (e, emri) => vlerat[emri] ?? e);

/** `T`: { lexuar, ditet, prova? }. `linket` janë linket e faqeve të tjera, në fund. Kthen HTML-në e plotë. */
export function faqja(shablloni, T, tani, linket = '') {
  const { data: sot } = neKosove(tani);
  return mbush(shablloni, {
    prova: T.prova ? `<p class="prova">Provë me një ditë të kaluar: ${meFjale(sot)} ${sot.slice(0, 4)}, ora ${neKosove(tani).ora}.</p>` : '',
    ditet: [0, 1].map((i) => `<button type="button" aria-pressed="${!i}">${i ? 'Nesër' : 'Sot'}, ${meFjale(shtoDite(sot, i))}</button>`).join(''),
    rajonet: [null, ...RAJONET].map((q) => `<button type="button" aria-pressed="${!q}"${q ? ` data-rajoni="${esc(q)}"` : ''}><b>${esc(q ?? 'Krejt')}</b><span>–</span></button>`).join(''),
    lista: listaPaJs(T, tani),
    lexuar: kurU(T.lexuar, tani),
    linket,
    'te-dhenat': JSON.stringify(T).replaceAll('<', '\\u003c'),
  });
}

const versioni = (teksti) => createHash('sha256').update(teksti).digest('hex').slice(0, 8);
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

  const lexoFjalorin = async (emri) => [emri, await lexoJson(join(BURIMI, `../data/${emri}.json`))];
  const fjalori = Object.fromEntries(await Promise.all(['komunat', 'vendet', 'lagjet'].map(lexoFjalorin)));

  // Historia ndahet sipas viteve dhe komunave, që kush e kërkon lagjen e vet të marrë vetëm pak KB.
  const vitet = {};
  const meNumra = {}; // vitet që kanë mjaft ditë për faqen „Viti me numra“
  const shkarkimet = [];
  const neHistori = [];
  for (const viti of (await readdir(join(o.dosja, 'pastruar'))).filter((v) => /^\d{4}$/.test(v) && v <= sot.slice(0, 4)).sort()) {
    const emrat = (await readdir(join(o.dosja, 'pastruar', viti))).filter((s) => s.endsWith('.json')).sort();
    const ditetEVitit = await Promise.all(emrat.map((s) => lexoJson(join(o.dosja, 'pastruar', viti, s))));
    if (sot <= `${viti}-01-01`) continue;
    const historia = historiaEVitit(viti, ditetEVitit, fjalori.komunat, sot);
    vitet[viti] = versioni(JSON.stringify(historia));
    const teKaluarat = ditetEVitit.filter((d) => d.data < sot);
    const rreshtat = teKaluarat.flatMap((d) => d.nderprerjet);
    neHistori.push(...rreshtat);
    const s = teKaluarat.length && statistikat(teKaluarat);
    if (s && kaNumra(s)) meNumra[viti] = s;
    if (rreshtat.length) {
      await mkdir(join(o.dalja, 'shkarko'), { recursive: true });
      const madhesite = {};
      for (const [lloji, permbajtja] of Object.entries(skedaret(teKaluarat))) {
        await writeFile(join(o.dalja, skedari(viti, lloji)), permbajtja);
        madhesite[lloji] = Buffer.byteLength(permbajtja);
      }
      const hequr = rreshtat.filter((r) => r.gjendja === 'hequr').length;
      shkarkimet.push({ viti, deri: s.deri, nderprerje: rreshtat.length - hequr, hequr, pa_lexuar: s.pa_lexuar, madhesite });
    }
    await mkdir(join(o.dalja, 'historia', viti), { recursive: true });
    for (const [k, x] of Object.entries(historia)) await writeFile(join(o.dalja, 'historia', viti, `${perLink(k)}.json`), JSON.stringify(x) + '\n');
  }

  // Kjo thuhet vetëm kur arkivi ka së paku një vit të plotë. Te pak ditë mungojnë edhe komuna që njoftohen rregullisht.
  const paNjoftim = Object.values(meNumra).some((s) => s.deri.endsWith('-12-31')) ? komunatPaNderprerje(neHistori) : [];
  for (const k of paNjoftim) fjalori.komunat[k].pa_njoftim = true;
  await writeFile(join(o.dalja, 'kerkimi.json'), JSON.stringify({ ...fjalori, rruget: rrugetNga(neHistori) }) + '\n');

  const T = { lexuar: await leximiIFundit(o.dosja, ditet), ...(o.prova && { prova: tani.toISOString() }), vitet, ditet: ditet.map(perFaqen) };
  for (const emri of KOPJOHEN) await cp(join(BURIMI, emri), join(o.dalja, emri), { recursive: true });
  // Me versionin te adresa, shfletuesi nuk i përzien skedarët e vjetër me të rinjtë. Modulet e marrin njëri-tjetrin vetë.
  const meVersion = async (teksti, emri) => teksti.replace(new RegExp(`(?<=["'](?:\\./)?)${emri}(?=["'])`), `${emri}?v=${versioni(await readFile(join(o.dalja, emri)))}`);
  const meVersione = async (teksti, emrat) => {
    for (const emri of emrat) teksti = await meVersion(teksti, emri);
    return teksti;
  };
  for (const [i, emri] of MODULET.entries()) await writeFile(join(o.dalja, emri), await meVersione(await readFile(join(BURIMI, emri), 'utf8'), MODULET.slice(0, i)));
  const shablloni = await meVersione(await readFile(join(BURIMI, 'index.html'), 'utf8'), ['stili.css', ...MODULET]);
  const linket = linketEViteve(Object.keys(meNumra)) + (shkarkimet.length ? '<p><a href="shkarko.html">Merri të dhënat</a> për Excel, si CSV ose JSON.</p>' : '');
  await writeFile(join(o.dalja, 'index.html'), faqja(shablloni, T, tani, linket));
  const shkruaj = async (burimi, emri, vlerat) => writeFile(join(o.dalja, emri), mbush(await meVersione(await readFile(join(BURIMI, burimi), 'utf8'), ['stili.css', 'harta.js']), vlerat));
  await shkruaj('si-numerohet.html', 'si-numerohet.html', {
    'pa-vend': paVend(neHistori),
    'pa-komuna': paNjoftim.length ? `<li>Njoftimet nuk i përmendin kurrë këto komuna: ${paNjoftim.join(', ')}. Për to nuk dimë gjë.</li>` : '',
  });
  if (shkarkimet.length) await shkruaj('shkarko.html', 'shkarko.html', { vitet: vitetHtml(shkarkimet), kolonat: kolonatHtml() });
  const [, kufijte] = await lexoFjalorin('kufijte');
  for (const [viti, s] of Object.entries(meNumra)) await shkruaj('viti.html', `viti-${viti}.html`, vitiMeNumra(s, Object.keys(meNumra), kufijte));
  await writeFile(join(o.dalja, 'te-dhenat.json'), JSON.stringify(T) + '\n');
  console.log(`Faqja u ndërtua për ${sot}: ${T.ditet.length} ditë me ${T.ditet.reduce((n, d) => n + d.nderprerjet.length, 0)} ndërprerje, dhe ${neHistori.length} te historia.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();

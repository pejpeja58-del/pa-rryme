// Komanda: node script/statistikat.js --dosja ../pa-rryme-arkiv [--viti 2026] [--deri 2026-12-31] [--json]
// I llogarit numrat e një viti nga ditët e pastruara: sa ndërprerje dhe sa orë, sipas muajit, rajonit, komunës dhe llojit.
// Faqja „Viti me numra“ i merr numrat nga këtu. Rregullat janë te README.md.

import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { MUAJT, RAJONET, meFjale, neKosove, shtoDite } from '../site/faqja.js';
import { bashko, kohezgjatja } from '../site/lagjja.js';
import { numri } from '../site/numrat.js';

export const LLOJET = ['siguria', 'investimi', 'pala_e_trete', 'kostt', null];
const KOMUNAT = Object.keys(JSON.parse(await readFile(new URL('../data/komunat.json', import.meta.url), 'utf8')));
const GJATE = 8 * 60;

const mblidh = (lista, f) => lista.reduce((n, x) => n + f(x), 0);
/** Gjysma e vlerave janë aq ose më pak. */
const mesorja = (vlerat) => [...vlerat].sort((a, b) => a - b)[Math.ceil(vlerat.length / 2) - 1] ?? null;
export const zgjatja = (oraret) => mblidh(bashko(oraret), ([nga, deri]) => deri - nga);
const celesi = (stacioni, d) => d.kodi ?? `${stacioni}, ${d.emri}`;

/**
 * Orët numërohen për dalje. Kur dy ndërprerje e ndalin të njëjtën dalje në të njëjtën kohë, ora numërohet një herë dhe i
 * takon të parës, që pjesët ta japin gjithmonë shumën. Kur bie krejt stacioni, njoftimi nuk thotë gjithmonë cilat dalje
 * bien, prandaj stacioni numërohet si një dalje.
 */
function numero({ data, nderprerjet }) {
  const numeruar = new Map();
  return nderprerjet
    .filter((r) => r.gjendja !== 'hequr')
    .map(({ rajoni, komunat, lloji, stacioni, daljet, oraret }) => {
      const celesat = daljet.length ? daljet.map((d) => celesi(stacioni, d)) : [stacioni];
      const ndalur = celesat.map((k, i) => {
        const para = numeruar.get(k) ?? [];
        numeruar.set(k, [...para, ...oraret]);
        return { kodi: daljet[i]?.kodi ?? null, minuta: zgjatja([...para, ...oraret]) - zgjatja(para) };
      });
      return { data, muaji: data.slice(5, 7), rajoni, komunat, lloji, meOrar: oraret.length > 0, zgjatja: zgjatja(oraret), ndalur, minuta: mblidh(ndalur, (d) => d.minuta) };
    });
}

/** `minuta` janë minutat e daljeve, `mesatarja` sa zgjat një ndërprerje. */
function shuma(lista) {
  const meOrar = lista.filter((r) => r.meOrar);
  return {
    nderprerje: lista.length,
    minuta: mblidh(lista, (r) => r.minuta),
    mesatarja: meOrar.length ? Math.round(mblidh(meOrar, (r) => r.zgjatja) / meOrar.length) : null,
  };
}

/** Daljet me kod: { rajoni, minuta }. Kur një dalje del te dy rajone, i takon atij ku u njoftua më shpesh. */
function daljet(rekordet) {
  const d = new Map();
  for (const r of rekordet) {
    for (const { kodi, minuta } of r.ndalur) {
      if (!kodi) continue;
      if (!d.has(kodi)) d.set(kodi, { minuta: 0, rajonet: {} });
      const x = d.get(kodi);
      x.minuta += minuta;
      x.rajonet[r.rajoni] = (x.rajonet[r.rajoni] ?? 0) + 1;
    }
  }
  return [...d.values()].map(({ minuta, rajonet }) => ({ minuta, rajoni: RAJONET.reduce((a, b) => ((rajonet[b] ?? 0) > (rajonet[a] ?? 0) ? b : a)) }));
}

/**
 * Cilat dalje të një ndërprerjeje i takojnë komunës. Kur ndalet krejt stacioni, njoftimi i rendit të gjitha daljet dhe të
 * gjitha komunat bashkë. Cila e furnizon cilën tregojnë ndërprerjet ku dalja del vetëm. Ajo që nuk del kurrë vetëm i takon
 * komunës së parë, sepse aty janë më shumë vende.
 */
function ndarjaSipasKomunes(nderprerjet) {
  const furnizon = new Map();
  for (const r of nderprerjet) {
    if (r.daljet.length !== 1) continue;
    const k = celesi(r.stacioni, r.daljet[0]);
    furnizon.set(k, new Set([...(furnizon.get(k) ?? []), ...r.komunat]));
  }
  const komunatE = (r, d) => {
    const teNjohura = r.komunat.filter((k) => furnizon.get(celesi(r.stacioni, d))?.has(k));
    return teNjohura.length ? teNjohura : r.komunat.slice(0, 1);
  };
  return (r, komuna) => (r.daljet.length > 1 && r.komunat.length > 1 ? r.daljet.filter((d) => komunatE(r, d).includes(komuna)) : r.daljet);
}

/** Njoftimet që mungojnë: nuk u lexuan, dolën bosh, ose dita nuk është fare te arkivi. */
function paLexuar(ditet) {
  const lexuar = new Map(ditet.map((d) => [d.data, d.rajonet]));
  const mungojne = [];
  for (let data = ditet[0].data; data <= ditet.at(-1).data; data = shtoDite(data, 1)) {
    for (const rajoni of RAJONET) if (!['njoftim', 'pa_njoftim'].includes(lexuar.get(data)?.[rajoni])) mungojne.push({ data, rajoni });
  }
  return mungojne;
}

/** Komunat që nuk i përmend asnjë ndërprerje. Për to arkivi nuk di gjë: kjo nuk do të thotë që atje rryma nuk u ndal. */
export function komunatPaNderprerje(nderprerjet) {
  const teThena = new Set(nderprerjet.filter((r) => r.gjendja !== 'hequr').flatMap((r) => r.komunat));
  return KOMUNAT.filter((k) => !teThena.has(k));
}

/** Numrat e ditëve të dhëna, që duhet të jenë të një viti të vetëm dhe të kenë kaluar. */
export function statistikat(ditet) {
  const rekordet = ditet.flatMap(numero);
  const krejtDaljet = daljet(rekordet);
  const zgjatjet = rekordet.filter((r) => r.meOrar).map((r) => r.zgjatja);
  const meDalje = (x, lista) => ({ ...x, dalje: lista.length, minuta_per_dalje: lista.length ? Math.round(x.minuta / lista.length) : null });
  // Komuna numërohet sikur të kishte vetëm ndërprerjet e saj. Dalja që i furnizon dy komuna hyn te të dyja, prandaj komunat nuk mblidhen.
  const daljetE = ndarjaSipasKomunes(ditet.flatMap((d) => d.nderprerjet));
  const komuna = (emri) => {
    const teSajat = ditet.flatMap((d) => numero({ ...d, nderprerjet: d.nderprerjet.filter((r) => r.komunat.includes(emri)).map((r) => ({ ...r, daljet: daljetE(r, emri) })) }));
    return { emri, ...meDalje(shuma(teSajat), daljet(teSajat)) };
  };
  const ndaj = (celesat, f) => celesat.map((k) => [k, rekordet.filter((r) => f(r) === k)]).filter(([, lista]) => lista.length).map(([emri, lista]) => ({ emri, ...shuma(lista) }));
  return {
    nga: ditet[0].data,
    deri: ditet.at(-1).data,
    dite: ditet.length,
    dite_me_nderprerje: new Set(rekordet.map((r) => r.data)).size,
    pa_lexuar: paLexuar(ditet),
    gjithsej: {
      ...meDalje(shuma(rekordet), krejtDaljet),
      pa_orar: rekordet.length - zgjatjet.length,
      pa_komune: rekordet.filter((r) => !r.komunat.length).length,
      mesorja: mesorja(zgjatjet),
      gjate: zgjatjet.filter((m) => m >= GJATE).length,
      mesorja_e_daljes: mesorja(krejtDaljet.map((d) => d.minuta)),
    },
    muajt: ndaj(MUAJT.map((_, i) => String(i + 1).padStart(2, '0')), (r) => r.muaji),
    rajonet: ndaj(RAJONET, (r) => r.rajoni).map((x) => meDalje(x, krejtDaljet.filter((d) => d.rajoni === x.emri))),
    komunat: KOMUNAT.map(komuna),
    llojet: ndaj(LLOJET, (r) => r.lloji ?? null),
    // Pjesët më të vogla, nga të cilat mblidhen të gjitha shumat.
    pjeset: MUAJT.flatMap((_, i) => RAJONET.flatMap((rajoni) => LLOJET.map((lloji) => ({ muaji: String(i + 1).padStart(2, '0'), rajoni, lloji }))))
      .map((p) => ({ ...p, ...shuma(rekordet.filter((r) => r.muaji === p.muaji && r.rajoni === p.rajoni && (r.lloji ?? null) === p.lloji)) }))
      .filter((p) => p.nderprerje),
  };
}

/** Ditët e pastruara të një viti, deri te `deri`. */
export async function lexoVitin(dosja, viti, deri) {
  const rruga = join(dosja, 'pastruar', viti);
  const emrat = (await readdir(rruga)).filter((s) => /^\d{4}-\d{2}-\d{2}\.json$/.test(s) && s.slice(0, 10) <= deri).sort();
  return Promise.all(emrat.map(async (s) => JSON.parse(await readFile(join(rruga, s), 'utf8'))));
}

function tabela(kokat, rreshtat) {
  const gjeresite = kokat.map((k, i) => Math.max(...[k, ...rreshtat.map((r) => r[i])].map((x) => x.length)));
  return [kokat, ...rreshtat].map((r) => r.map((x, i) => (i ? x.padStart(gjeresite[i]) : x.padEnd(gjeresite[i]))).join('   ')).join('\n');
}

/** Numrat si tekst, për terminal. */
export function teksti(s) {
  const ore = (m) => (m === null ? '–' : numri(Math.round(m / 60)));
  const baza = (x) => [numri(x.nderprerje), ore(x.minuta), x.mesatarja === null ? 'pa orar' : kohezgjatja(x.mesatarja)];
  const KOKAT = ['Ndërprerje', 'Orë të daljeve', 'Zgjati mesatarisht'];
  const g = s.gjithsej;
  const meDalje = (x) => [x.emri, ...baza(x), numri(x.dalje), ore(x.minuta_per_dalje)];
  const komunat = s.komunat.filter((x) => x.nderprerje).sort((a, b) => b.minuta_per_dalje - a.minuta_per_dalje);
  const pa = s.komunat.filter((x) => !x.nderprerje).map((x) => x.emri);
  return [
    `Viti ${s.nga.slice(0, 4)}, ${meFjale(s.nga)} deri ${meFjale(s.deri)}: ${numri(g.nderprerje)} ndërprerje në ${s.dite_me_nderprerje} nga ${s.dite} ditë.`,
    `${tabela(['Muaji', ...KOKAT], [...s.muajt.map((x) => [MUAJT[Number(x.emri) - 1], ...baza(x)]), ['Gjithsej', ...baza(g)]])}`,
    `${tabela(['Rajoni', ...KOKAT, 'Dalje', 'Orë për një dalje'], [...s.rajonet, { ...g, emri: 'Gjithsej' }].map(meDalje))}`,
    `${tabela(['Komuna', ...KOKAT, 'Dalje', 'Orë për një dalje'], komunat.map(meDalje))}\nTe ${numri(g.pa_komune)} ndërprerje njoftimi nuk e tregon komunën.`,
    `${tabela(['Lloji', ...KOKAT], s.llojet.map((x) => [x.emri ?? 'pa lloj', ...baza(x)]))}`,
    `Gjysma e ndërprerjeve zgjatën deri në ${kohezgjatja(g.mesorja ?? 0)}. ${numri(g.gjate)} zgjatën 8 orë ose më shumë. ${g.pa_orar} nuk kanë orar të qartë.\nGjysma e daljeve u ndalën ${ore(g.mesorja_e_daljes ?? 0)} orë ose më pak.`,
    s.pa_lexuar.length ? `Pa njoftim të lexuar: ${s.pa_lexuar.map((x) => `${meFjale(x.data)} ${x.rajoni}`).join(', ')}.` : 'Të gjitha njoftimet u lexuan.',
    ...(pa.length ? [`Komuna pa asnjë ndërprerje te njoftimet: ${pa.join(', ')}.`] : []),
  ].join('\n\n');
}

async function main() {
  const { values: o } = parseArgs({ options: { dosja: { type: 'string' }, viti: { type: 'string' }, deri: { type: 'string' }, json: { type: 'boolean' } } });
  const dje = shtoDite(neKosove(new Date()).data, -1);
  const deri = o.deri ?? dje;
  const viti = o.viti ?? deri.slice(0, 4);
  if (!o.dosja || !/^\d{4}$/.test(viti) || !/^\d{4}-\d{2}-\d{2}$/.test(deri)) {
    console.error('Përdorimi: node script/statistikat.js --dosja ../pa-rryme-arkiv [--viti 2026] [--deri 2026-12-31] [--json]');
    process.exit(2);
  }
  // Dita e sotme dhe ato në vijim mund të ndryshojnë ende, prandaj nuk numërohen.
  const ditet = await lexoVitin(o.dosja, viti, deri < dje ? deri : dje);
  if (!ditet.length) {
    console.error(`Te arkivi nuk ka asnjë ditë të kaluar të vitit ${viti}.`);
    process.exit(1);
  }
  const s = statistikat(ditet);
  console.log(o.json ? JSON.stringify(s, null, 2) : teksti(s));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();

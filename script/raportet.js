// Komanda: KUTIA_CELESI=… node script/raportet.js --dosja ../pa-rryme-arkiv --kutia https://…
// I merr raportet e reja nga kutia dhe i shton te raporte/<viti>.jsonl i arkivit. Këtu janë edhe rregullat si bëhen prej
// tyre ndërprerjet që dalin te faqja. Ato nuk i lexon as historia, as statistikat, as shkarkimi.

import { appendFile, mkdir, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { lexo } from '../kutia/kutia.js';
import { neKosove, shtoDite } from '../site/faqja.js';
import { adresa, meKujtese, ngaAdresa } from '../site/kerkimi.js';
import { AFER, intervali, minutaPas, paNjoftim, pranohet, teLajmeruarat } from '../site/raporti.js';
import { siKomande } from './nisja.js';

const SE_PAKU = 2; // një raport i vetëm nuk del
const MINUTA = 60_000;

const mesorja = (vlerat) => [...vlerat].sort((a, b) => a - b)[Math.ceil(vlerat.length / 2) - 1];
const rrumbullak = (minuta) => 5 * Math.round(minuta / 5);
const iso = (minuta) => new Date(minuta * MINUTA).toISOString();

/** Një ndërprerje nga disa raporte. Mesorja nuk lëviz kur njëri prej tyre e ka orën krejt ndryshe. */
function bashko(grupi) {
  const nga = rrumbullak(mesorja(grupi.map((x) => x.a)));
  const fundet = grupi.map((x) => x.b).filter((b) => b !== null);
  const deri = fundet.length ? rrumbullak(mesorja(fundet)) : 0;
  return { data: iso(nga).slice(0, 10), nga: iso(nga).slice(11, 16), deri: deri > nga ? iso(deri).slice(11, 16) : null, sa: grupi.length };
}

/**
 * Ndërprerjet e raportuara sipas vendit, nga më e reja: { "peje/vitomirice": [{ data, nga, deri, sa }] }. `nderprerjetE(data)`
 * i jep ndërprerjet e lajmëruara të një dite, secilën me datën e saj. Orët e tyre hiqen nga raportet.
 */
export function ngjarjet(raportet, indeksi, nderprerjetE) {
  const vendiI = meKujtese((a) => ngaAdresa(indeksi, a));
  const sipasVendit = Map.groupBy(raportet.filter((r) => !r.hequr), (r) => vendiI(r.vendi));
  const dalin = {};
  for (const [h, lista] of sipasVendit) {
    if (!h || !pranohet(h, indeksi)) continue;
    const pjeset = lista.flatMap((r) => {
      const [a, b] = intervali(r);
      const lajmeruar = teLajmeruarat([r.data, shtoDite(r.data, 1)].flatMap(nderprerjetE), h, r.data);
      const mesnata = Date.parse(r.data) / MINUTA; // minutat numërohen nga viti 1970, që mbrëmja dhe nata pas saj të jenë bashkë
      return paNjoftim([a, b], lajmeruar, minutaPas(r.data, neKosove(new Date(r.marre)))).map(([x, y]) => ({ a: mesnata + x, b: b === null ? null : mesnata + y }));
    });
    const grupet = [];
    for (const x of pjeset.sort((x, y) => x.a - y.a)) {
      if (grupet.length && x.a - grupet.at(-1)[0].a <= AFER) grupet.at(-1).push(x);
      else grupet.push([x]);
    }
    const gati = grupet.filter((g) => g.length >= SE_PAKU).map(bashko).reverse();
    if (gati.length) dalin[adresa(h)] = gati;
  }
  return dalin;
}

/** Krejt raportet e arkivit. Rreshti i prishur me dorë kapërcehet, që faqja të mos mbetet pa u ndërtuar për një presje. */
export async function lexoRaportet(dosja) {
  const emrat = (await readdir(join(dosja, 'raporte')).catch(() => [])).filter((s) => s.endsWith('.jsonl')).sort();
  const raportet = [];
  for (const emri of emrat) {
    for (const [i, rreshti] of (await readFile(join(dosja, 'raporte', emri), 'utf8')).split('\n').entries()) {
      try {
        if (rreshti) raportet.push(JSON.parse(rreshti));
      } catch {
        console.error(`raporte/${emri}, rreshti ${i + 1}: nuk lexohet si JSON, prandaj u kapërcye.`);
      }
    }
  }
  return raportet;
}

/** I shkruan raportet te viti i vet, nga një rresht për secilin. */
export async function shtoRaportet(dosja, raportet) {
  await mkdir(join(dosja, 'raporte'), { recursive: true });
  for (const [viti, lista] of Map.groupBy(raportet, (r) => r.data.slice(0, 4))) {
    await appendFile(join(dosja, 'raporte', `${viti}.jsonl`), lista.map((r) => `${JSON.stringify(r)}\n`).join(''));
  }
}

async function main() {
  const { values: o } = parseArgs({ options: { dosja: { type: 'string' }, kutia: { type: 'string' } } });
  // Çelësi nuk dërgohet kurrë i hapur, përveç te prova në të njëjtin kompjuter.
  if (!o.dosja || !/^https:\/\/|^http:\/\/127\.0\.0\.1:/.test(o.kutia ?? '') || !process.env.KUTIA_CELESI) {
    console.error('Përdorimi: KUTIA_CELESI=… node script/raportet.js --dosja ../pa-rryme-arkiv --kutia https://…');
    process.exit(2);
  }
  const fundit = (await lexoRaportet(o.dosja)).reduce((m, r) => Math.max(m, r.id), 0);
  const p = await fetch(`${o.kutia}?pas=${fundit}`, { headers: { Authorization: `Bearer ${process.env.KUTIA_CELESI}` }, redirect: 'error', signal: AbortSignal.timeout(30_000) });
  if (!p.ok) throw new Error(`Kutia u përgjigj me kodin ${p.status}.`);
  // Kutia i ka kontrolluar tashmë, por te arkivi nuk hyn asgjë vetëm me fjalën e një serveri.
  const teRinj = (await p.json()).flatMap((r) => {
    const raporti = lexo({ ...r, deri: r.deri ?? '' }, new Date(r.marre));
    return raporti ? [{ id: r.id, ...raporti }] : [];
  });
  await shtoRaportet(o.dosja, teRinj);
  console.log(`Raporte të reja: ${teRinj.length}.`);
}

if (siKomande(import.meta.url)) await main();

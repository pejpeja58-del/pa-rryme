// Ndërprerjet e një viti si tabelë për Excel dhe CSV, dhe si një skedar JSON. Skedarët i shkruan site/ndertoj.js.

import { ARSYET } from '../site/faqja.js';
import { zgjatja } from './statistikat.js';
import { xlsx } from './xlsx.js';

const BURIMI = 'Pa Rrymë, sipas njoftimeve të KEDS-it për punime në rrjet';
const LICENCA = 'CC BY 4.0, https://creativecommons.org/licenses/by/4.0/';
const SHPJEGIMI = 'https://github.com/pejpeja58-del/pa-rryme/blob/main/data/README.md';

/** Shënimet e tjera i tregon vetë qeliza e zbrazët: pa_kod, pa_orar, pa_vende dhe pa_lloj. */
export const SHENIMET = {
  emra_te_panjohur: 'lista e vendeve mund të mos jetë e plotë',
  kod_nga_trafostacioni: 'kodi u nxor nga trafostacioni',
  kod_i_dyshimte: 'kodi i dyshimtë',
  orar_i_dyshimte: 'orari i dyshimtë',
  rajon_tjeter: 'kodi tregon rajon tjetër',
};

const bashkuar = (lista) => lista.filter(Boolean).join('; ') || null;
const shtrirja = (r) => (r.shtrirja === 'pjese' ? 'një pjesë e daljes' : r.daljet.length ? 'krejt dalja' : 'stacioni');

/** Kolonat e tabelës. Prej këtej vijnë edhe shpjegimet te faqja dhe te fleta e dytë e Excel-it. */
export const KOLONAT = [
  { emri: 'data', gjeresia: 12, tipi: 'data', shpjegimi: 'Dita e ndërprerjes.', vlera: (r, data) => data },
  { emri: 'rajoni', gjeresia: 12, shpjegimi: 'Një nga shtatë rajonet e KEDS-it.', vlera: (r) => r.rajoni },
  { emri: 'komunat', gjeresia: 24, shpjegimi: 'Komunat ku janë vendet, së pari ajo me më shumë vende.', vlera: (r) => bashkuar(r.komunat) },
  { emri: 'stacioni', gjeresia: 34, shpjegimi: 'Stacioni që e furnizon daljen, ose ai që bie i tëri.', vlera: (r) => r.stacioni },
  { emri: 'daljet', gjeresia: 28, shpjegimi: 'Linjat që ndalen, me emrin e njoftimit.', vlera: (r) => bashkuar(r.daljet.map((d) => d.emri)) },
  { emri: 'kodet', gjeresia: 14, shpjegimi: 'Kodet e daljeve, me nga tetë shifra.', vlera: (r) => bashkuar(r.daljet.map((d) => d.kodi)) },
  { emri: 'shtrirja', gjeresia: 20, shpjegimi: '„krejt dalja“, „një pjesë e daljes“ kur ndalen vetëm disa trafostacione, ose „stacioni“ kur njoftimi nuk përmend dalje.', vlera: shtrirja },
  { emri: 'oraret', gjeresia: 26, shpjegimi: 'Prej kur deri kur. Disa ndërprerje kanë dy orare.', vlera: (r) => bashkuar(r.oraret.map((o) => `${o.nga}-${o.deri}`)) },
  { emri: 'minuta', gjeresia: 9, tipi: 'numri', shpjegimi: 'Sa zgjat ndërprerja, sipas orareve.', vlera: (r) => (r.oraret.length ? zgjatja(r.oraret) : null) },
  { emri: 'lloji', gjeresia: 19, shpjegimi: '„siguria e sistemit“, „investime“, „pala e tretë“ ose „KOSTT-i“, ashtu si i ndan KEDS-i.', vlera: (r) => ARSYET[r.lloji]?.() ?? null },
  { emri: 'arsyeja', gjeresia: 50, shpjegimi: 'Arsyeja ashtu si e shkruan njoftimi.', vlera: (r) => r.arsyeja },
  { emri: 'vendet', gjeresia: 70, shpjegimi: 'Fshatra, lagje, rrugë dhe pika orientuese.', vlera: (r) => bashkuar(r.vendet) },
  { emri: 'gjendja', gjeresia: 13, shpjegimi: '„planifikuar“, ose „hequr“ kur KEDS-i e hoqi para se të kalonte dita. Të hequrat nuk numërohen te faqja.', vlera: (r) => r.gjendja },
  { emri: 'shenimet', gjeresia: 40, shpjegimi: 'Çka duhet pasur parasysh, për shembull „lista e vendeve mund të mos jetë e plotë“.', vlera: (r) => bashkuar(r.shenimet.map((s) => SHENIMET[s])) },
  { emri: 'id', gjeresia: 30, shpjegimi: 'Shenja e ndërprerjes, e njëjtë edhe te JSON-i.', vlera: (r) => r.id },
];

// Tekstin që fillon kështu Excel-i e merr si formulë.
const paFormule = (v) => (typeof v === 'string' ? v.replace(/^[=+\-@\s]+/, '') || null : v);

/** Një rresht për secilën ndërprerje. */
export const rreshtat = (ditet) => ditet.flatMap(({ data, nderprerjet }) => nderprerjet.map((r) => KOLONAT.map((k) => paFormule(k.vlera(r, data)))));

/** CSV me presje, sipas RFC 4180. Shenja e parë i tregon Excel-it se teksti është UTF-8, që ë dhe ç të dalin mirë. */
function csv(lista) {
  const fusha = (v) => (/[",\r\n]/.test(v ?? '') ? `"${v.replaceAll('"', '""')}"` : (v ?? ''));
  return `\ufeff${[KOLONAT.map((k) => k.emri), ...lista].map((r) => `${r.map(fusha).join(',')}\r\n`).join('')}`;
}

/** Një ditë për rresht, sepse disa programe nuk e hapin një rresht prej 2 MB. */
function json(koka, ditet) {
  return `${JSON.stringify(koka).slice(0, -1)},"ditet":[\n${ditet.map((d) => JSON.stringify(d)).join(',\n')}\n]}\n`;
}

/** Të tre skedarët e një viti: { xlsx, csv, json }. */
export function skedaret(ditet) {
  const [nga, deri] = [ditet[0].data, ditet[ditet.length - 1].data];
  const lista = rreshtat(ditet);
  return {
    xlsx: xlsx([
      { emri: 'Ndërprerjet', meFiltra: true, kolonat: KOLONAT, rreshtat: lista },
      {
        emri: 'Shpjegimi',
        kolonat: [
          { emri: 'kolona', gjeresia: 14 },
          { emri: 'çka mban', gjeresia: 120 },
        ],
        rreshtat: [...KOLONAT.map((k) => [k.emri, k.shpjegimi]), [], ['ditët', `${nga} deri ${deri}`], ['burimi', BURIMI], ['licenca', LICENCA]],
      },
    ]),
    csv: csv(lista),
    json: json({ burimi: BURIMI, licenca: LICENCA, shpjegimi: SHPJEGIMI, nga, deri }, ditet),
  };
}

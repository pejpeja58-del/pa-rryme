// I jep çdo vendi një emër të vetëm dhe e gjen komunën. Vendet janë te data/vendet.json, kurse rrugët dhe lagjet që i
// kanë shumë qytete te data/rruget.json. Cilat komuna i furnizon secili stacion, e thotë data/stacionet.json. Te
// data/lagjet.json janë lagjet që komunën ua tregon vetëm qyteti i stacionit, si "Kurila 2".

import { readFileSync } from 'node:fs';
import { celesi, celesiIVendit } from '../site/kerkimi.js';

const PJESE_PARA = /^(?:nj[eë]\s+)?pjes[eë]\s+(?:e|t[eë])\s+/i;
const PJESE_PAS = /\s*[-–,]?\s*\(?\s*(?:nj[eë]\s+pjes[eë]|pjes[eë]risht)\s*\)?$/i;
// "F. Henc" është fshat, kurse "F. Berisha" mund të jetë njeri.
const LLOJI = /^(?:f\.?\s?sh|[fl](?=\.\s?\p{L}+(?<![ia])$)|fshati[nt]?|lagj\p{L}{0,4}|qyteti[nt]?(?:\s+t[eë])?)(?!\p{L})[.:\s]*/iu;
const RRUGE = /^(?:(?:p[eë]r)?gjat[eë]\s+)?(?:rr(?:[.:]|\s)|rrug|magj|autostr|bulevard|sheshi(?!\p{L}))/iu;
const ME_RRUGE = /(?<!\p{L})(?:rr\.|rrug|magj|autostr)/iu;
// Janë edhe fshatra, por "Marin Barleti" është rrugë.
const EMER_NJERIU = /^(?:Arban[aë]?|Artan[aë]?|Bardhi?|Bes[aë]|Burim|Drenusha|Kastriot|Kol[aë]?|Marina?|Mil[ei]|Mirusha?|Novak|Petrit|Shqiponja|Trimi?)\s\p{Lu}\p{Ll}/u;

/** "TS 110/10(20) kV Gjilani V" dhe "TS 35/10 kV Gjilan 5" janë i njëjti stacion. */
const celesiIStacionit = (s) =>
  celesiIVendit(s.replace(/^.*kV\]?\s*/i, '').replace(/^(?:TS\s+)?(?:shp[eë]rndar[eë]s\s*[-–]?\s*)?/i, '').replace(/\(.*?\)/g, ' ').trim());

/**
 * `vendet` dhe `lagjet`: { komuna: { emri: [shkrime të tjera] } }, `rruget`: { emri: [...] }, `stacionet`: { emri: { qyteti?,
 * tjera?, kodi? } }. `kodi` janë shifrat e para të daljeve të stacionit, kur njoftimet ndonjëherë ia shkruajnë emrin gabim.
 */
export function ndertoFjalorin(vendet, rruget = {}, stacionet = {}, lagjet = {}) {
  const teVendet = new Map();
  for (const [komuna, lista] of Object.entries(vendet)) {
    for (const [emri, tjera] of Object.entries(lista)) {
      for (const k of new Set([emri, ...tjera].map(celesiIVendit))) teVendet.set(k, [...(teVendet.get(k) ?? []), { emri, komuna }]);
    }
  }
  const teRruget = Object.entries(rruget).flatMap(([emri, tjera]) => [emri.replace(/^Rr\. /, ''), ...tjera].map((s) => [celesiIVendit(s), emri]));
  const teStacionet = Object.entries(stacionet).map(([emri, { qyteti, tjera = [], kodi }]) => [celesiIStacionit(emri), { qyteti, komunat: [qyteti, ...tjera].filter(Boolean), kodi }]);
  const teLagjet = Object.entries(lagjet).map(([komuna, lista]) => [komuna, new Map(Object.entries(lista).flatMap(([emri, tjera]) => [emri, ...tjera].map((x) => [celesiIVendit(x), emri])))]);
  return { vendet: teVendet, rruget: new Map(teRruget), stacionet: new Map(teStacionet), lagjet: new Map(teLagjet) };
}

const lexo = (emri) => JSON.parse(readFileSync(new URL(`../data/${emri}.json`, import.meta.url), 'utf8'));
export const FJALORI = ndertoFjalorin(lexo('vendet'), lexo('rruget'), lexo('stacionet'), lexo('lagjet'));

/** Stacioni, edhe kur pas emrit ka diçka tjetër: "Ferizaj 1 Bibaj". */
function stacioni(emri, daljet, { stacionet }) {
  const sipasKodit = [...stacionet.values()].find((s) => s.kodi && daljet.some((d) => d.kodi?.startsWith(s.kodi)));
  if (sipasKodit) return sipasKodit;
  const fjalet = celesiIStacionit(emri ?? '').split(' ');
  for (let n = fjalet.length; n; n--) {
    const s = stacionet.get(fjalet.slice(0, n).join(' '));
    if (s) return s;
  }
}

/** "Klinës" bëhet "Klinë", "Skenderajt" bëhet "Skenderaj", "Krushevës së Madhe" bëhet "Krushevë e Madhe". */
const paGjinore = (v) => v.replace(/s s[eë] /u, ' e ').replace(/(?:[iu]|(?<=j))t t[eë] /u, ' i ').replace(/(?:s[eë]?|(?:[iu]|(?<=j))t)$/u, '');

const MBIEMRAT = {
  poshtem: ['i Poshtëm', 'e Poshtme'], eperm: ['i Epërm', 'e Epërme'], madh: ['i Madh', 'e Madhe'], vogel: ['i Vogël', 'e Vogël'],
  ri: ['i Ri', 'e Re'], re: ['i Ri', 'e Re'], vieter: ['i Vjetër', 'e Vjetër'], mesem: ['i Mesëm', 'e Mesme'], mesm: ['i Mesëm', 'e Mesme'],
  that: ['i Thatë', 'e Thatë'],
};

/** Çka vjen pas fshatit: "Vranoc I Vogel" dhe "Vranoc i Vogël" e kanë bishtin njësoj. */
function bishti(b) {
  const [krejt, nyja, fjala] = /^\s+([ie])\s+(\p{L}+)/iu.exec(b) ?? [];
  const forma = krejt && MBIEMRAT[celesiIVendit(fjala)]?.[/i/i.test(nyja) ? 0 : 1];
  return forma ? ` ${forma}${b.slice(krejt.length)}` : b.replace(/^\s*[-–]\s*/, ' - ');
}

/**
 * Kandidatët për një vend, vetëm nga komunat e lejuara: [{ emri, komuna }]. Te "Barilevë te shkolla" fshati është
 * Barileva, dhe pjesa tjetër mbetet. Te "Lagjja Filani - Llaushë" fshati vjen në fund, prandaj prej tij merret vetëm komuna.
 */
function kandidatet(v, { vendet, rruget }, lejuar) {
  const emri = v.replace(PJESE_PAS, '').replace(PJESE_PARA, '');
  if (RRUGE.test(emri) || rruget.has(celesiIVendit(emri))) return [];
  const paLloj = emri.replace(LLOJI, '');
  // Mbaresa hiqet vetëm pas "një pjesë e" dhe "fshatit": "e Ferizajt" vetë është rrugë.
  const gjinore = PJESE_PARA.test(v) || paLloj !== emri;
  const gjej = (x) => {
    for (const forma of gjinore ? [x, paGjinore(x)] : [x]) {
      const gjetur = (vendet.get(celesiIVendit(forma)) ?? []).filter((k) => !lejuar || lejuar.includes(k.komuna));
      if (gjetur.length) return gjetur;
    }
  };
  const [para, pas] = emri.split(/\s*[-–]\s*(?=[^-–]+$)/);
  const neFund = ME_RRUGE.test(emri) ? undefined : gjej(pas ?? '')?.map((k) => ({ emri: `${shkruajBukur(para)} - ${k.emri}`, komuna: k.komuna }));
  if (neFund && /^(?:lagj|te\s)/i.test(emri)) return neFund;
  // "Lagjja Berisha" mban emrin e një familjeje, jo të fshatit Berishë, prandaj te lagjja emri duhet të jetë i plotë.
  const lagje = /^lagj/i.test(emri);
  const plot = gjej(emri) ?? gjej(paLloj)?.filter((k) => !lagje || celesi(k.emri) === celesi(paLloj));
  if (plot?.length || lagje) return plot?.length ? plot : (neFund ?? []);
  const ndarjet = EMER_NJERIU.test(paLloj) ? [] : [...paLloj.matchAll(/(?<=[\p{L}\d.])(?=[\s(–-])/gu)].map((m) => m.index).reverse();
  for (const i of ndarjet) {
    const gjetur = i > 3 && gjej(paLloj.slice(0, i));
    if (!gjetur) continue;
    // "Trim (Tërni)" i ka të dy emrat e të njëjtit fshat.
    const neKllapa = vendet.get(celesiIVendit(paGjinore(/^\s*\(([^)]+)\)$/.exec(paLloj.slice(i))?.[1] ?? ''))) ?? [];
    return gjetur.map((k) => ({ ...k, emri: neKllapa.some((x) => x.emri === k.emri) ? k.emri : k.emri + bishti(paLloj.slice(i)) }));
  }
  return neFund ?? [];
}

const meNjePjese = (v) => (PJESE_PAS.test(v) || PJESE_PARA.test(v) ? ' (një pjesë)' : '');

/** "Fsh. Alfa" bëhet "Alfa", "lagj.Beta" bëhet "Lagjja Beta", "KUVENDI I ARBËRIT" bëhet "Kuvendi i Arbërit". */
function shkruajBukur(v) {
  let e = v.replace(/^f\.?\s?sh(?:[.:]\s*|\s+)+/iu, '').replace(/^(?:[Ll][Aa][Gg][Jj](?!et)\p{L}{0,4}[.:]?|L\.(?=\s?e\s))\s*(?=[\p{Lu}\d"“]|e\s)/u, 'Lagjja ');
  if (/\p{Lu}{6}/u.test(e) && !/\p{Ll}{2}/u.test(e.replace(PJESE_PAS, ''))) e = e.toLowerCase().replace(/(?<![\p{L}\d(])\p{L}(?=\p{L}{2})/gu, (c) => c.toUpperCase());
  e = e.replace(/(?<=\p{Ll}\s)[EI](?=\s\p{L}{2})/gu, (nyja) => nyja.toLowerCase()); // "Kodra E Madhe"
  return e.charAt(0).toUpperCase() + e.slice(1);
}

const E_QYTETIT = /^e\s+\p{Lu}[^ ]+(?:s[eë]?|t)$/iu; // "e Prishtinës" është rrugë

/** Rruga me një shkrim: "rr.Skenderbeu", "Skënderbeu" dhe "një pjesë e rrugës Skënderbeu" bëhen "Rr. Skënderbeu", pa e humbur pjesën. */
function rruga(shkrimi, { rruget }) {
  const v = shkrimi.replace(/^rr[.:\s]+(?=(?:rrug|magj|lagj|sheshi|bulevard|af[eë]r))/iu, ''); // "Rr. Rruga Tirana", "Rr. Lagjja e Re"
  const [, rr, krejt] = /^(rr[.:\s]+|rrug(?:a|[eë][sn]|[eë]ve\s*[-–:]?)\s+(?=\p{L}{2}|\d))?(.*)$/isu.exec(v.replace(PJESE_PAS, '').replace(PJESE_PARA, ''));
  if (rr && /^e\s/i.test(krejt) && !/^rr[.:\s]/i.test(rr)) return shkruajBukur(v); // "Rruga e Dëshmorëve"
  // "487 Filan Fisteku" është rruga me numrin e saj te komuna, kurse "28 Nëntori" është emër.
  const emri = krejt.replace(/^\d{1,3}\.?\s+(?=\p{Lu}\p{L}+\.?\s+\p{Lu}\p{L})/u, '').replace(/^\d{3}\.?\s+(?=[\p{Lu}\d])/u, '');
  const [, lagjja, numri = ''] = /^(.*?)((?:[\s–-]+)(?:\d{1,2}|[IVX]+))?$/su.exec(emri.replace(LLOJI, ''));
  const njohur = rruget.get(celesiIVendit(emri)) ?? [rruget.get(celesiIVendit(lagjja))].filter((x) => x && !x.startsWith('Rr.')).map((x) => x + numri)[0];
  if (!njohur && !rr && !E_QYTETIT.test(emri)) return shkruajBukur(v.replace(krejt, emri));
  const para = njohur?.startsWith('Rr.') || (njohur && !rr) ? '' : 'Rr. ';
  return `${para}${njohur ?? (E_QYTETIT.test(emri) ? emri.replace(/^E/, 'e') : shkruajBukur(emri))}${meNjePjese(v)}`;
}

const shkronjat = (v) => v.normalize('NFKD').replace(/\P{L}/gu, '').toLowerCase();
const theksat = (v) => (v.match(/[ëçËÇ]/g) ?? []).length;

/**
 * I njëjti vend i shkruar disa herë del një herë: "Rr. Filani" para "Filani", dhe shkrimi me ë e ç para atij pa to.
 * Kur del i plotë, "një pjesë" e tij nuk shton asgjë.
 */
export function paPerseritje(emrat, { vendet } = FJALORI) {
  const dalin = new Map();
  for (const v of emrat) {
    const k = celesiIVendit(v.replace(/^Rr\. /, ''));
    const vendi = vendet.get(k)?.some((x) => x.emri === v) ? v : k; // "Reçan" dhe "Reqan" janë dy fshatra
    const i = dalin.get(vendi);
    const meMire = !i || (v.startsWith('Rr.') === i.startsWith('Rr.') ? theksat(v) > theksat(i) : v.startsWith('Rr.'));
    if (meMire) dalin.set(vendi, v);
  }
  const mbeten = new Set(dalin.values());
  return [...mbeten].filter((v) => !PJESE_PAS.test(v) || !mbeten.has(v.replace(PJESE_PAS, '')));
}

function siRruge(v, { rruget }) {
  const emri = v.replace(PJESE_PAS, '').replace(PJESE_PARA, '');
  return RRUGE.test(emri) || rruget.has(celesiIVendit(emri)) || /^\p{Lu}\p{Ll}+\.? \p{Lu}\p{Ll}{2,}/u.test(emri);
}

/**
 * Lagjja e qytetit me një emër: në Prizren "Lagjja Ortakolli" bëhet "Ortakoll" dhe "Kurilla 2" bëhet "Kurila 2", në
 * Prishtinë "një pjesë e Arbërisë" bëhet "Arbëria (një pjesë)". Vetë emri nuk e tregon komunën, prandaj ajo duhet të dihet.
 */
function lagjja(v, komunat, { lagjet, rruget }) {
  const emri = v.replace(PJESE_PAS, '').replace(PJESE_PARA, '');
  const [, lagje, numri = ''] = /^(.*?)([\s–-]+(?:\d{1,2}|[IVX]+))?$/su.exec(emri);
  for (const forma of [lagje, lagje.replace(LLOJI, ''), paGjinore(lagje.replace(LLOJI, ''))]) {
    if (RRUGE.test(emri) || rruget.get(celesiIVendit(forma))?.startsWith('Rr.')) return null;
    const gjetur = komunat.map((k) => lagjet.get(k)?.get(celesiIVendit(forma))).find(Boolean);
    if (gjetur) return gjetur + numri.replace(/^[\s–-]+/, ' ') + meNjePjese(v);
  }
  return null;
}

/** "Graçanicë Preoc" dhe "Ozdrim-Vojnik" janë dy fshatra të së njëjtës komunë, pa presje mes tyre. */
function dyFshatra(v, { vendet }) {
  const emri = v.replace(PJESE_PAS, '').replace(PJESE_PARA, '').replace(LLOJI, '');
  if (vendet.has(celesiIVendit(emri)) || EMER_NJERIU.test(emri)) return null;
  for (const { index, 0: ndarja } of emri.matchAll(/\s*[-–]\s*|\s(?=\p{Lu})/gu)) {
    const dy = [emri.slice(0, index), emri.slice(index + ndarja.length)];
    const [a, b] = dy.map((x) => (vendet.get(celesiIVendit(x)) ?? vendet.get(celesiIVendit(paGjinore(x))) ?? []).map((k) => k.komuna));
    if (a.some((komuna) => b.includes(komuna))) return dy.map((x) => `${PJESE_PARA.test(v) ? paGjinore(x) : x}${meNjePjese(v)}`);
  }
  return null;
}

/**
 * A është me siguri vend i fjalorit? "Babaj Bokës" po, edhe pse duket si emër e mbiemër. Dy fshatra pa vizë mes tyre
 * nuk mjaftojnë, sepse "Besa Koliqi" mund të jetë njeri.
 */
export const eshteVend = (v, fjalori = FJALORI) =>
  fjalori.vendet.has(celesiIVendit(v.replace(PJESE_PAS, '').replace(PJESE_PARA, ''))) || (/[-–]/.test(v) && !/\p{L}\s+\p{Lu}/u.test(v) && !!dyFshatra(v, fjalori));

/** A është te fjalori: fshat, rrugë që e kanë shumë qytete ("N. Tereza") ose lagje qyteti ("L. Mati")? */
export function njihet(v, fjalori = FJALORI) {
  const emri = v.replace(PJESE_PAS, '').replace(PJESE_PARA, '').replace(/^rr[.:\s]+/i, '');
  const teLagjet = celesiIVendit(emri.replace(/^l\.\s*/i, ''));
  return eshteVend(emri.replace(LLOJI, ''), fjalori) || fjalori.rruget.has(celesiIVendit(emri)) || [...fjalori.lagjet.values()].some((lista) => lista.has(teLagjet));
}

const njeKomune = (kandidatet) => new Set(kandidatet.map((k) => k.komuna)).size === 1;

/**
 * Tabela e stacioneve vjen nga njoftimet e vjetra dhe mund të jetë e mangët, ose KEDS-i e ka ngatërruar stacionin.
 * Kur tri vende të një njoftimi janë vetëm në një komunë tjetër, edhe ajo lejohet.
 */
function meKomunaTjera(hyrjet, fjalori, lejuar) {
  const jasht = new Map();
  for (const k of hyrjet.map((v) => kandidatet(v, fjalori))) {
    if (!njeKomune(k) || lejuar.includes(k[0].komuna)) continue;
    jasht.set(k[0].komuna, new Set([...(jasht.get(k[0].komuna) ?? []), k[0].emri]));
  }
  return [...lejuar, ...[...jasht].filter(([, emrat]) => emrat.size > 2).map(([komuna]) => komuna)];
}

/**
 * Kthen { vendet, komunat } për një ndërprerje. I njëjti emër gjendet në disa komuna ("Drenoc" në gjashtë), prandaj
 * vlejnë vetëm komunat që i furnizon stacioni, dhe nga ato së pari komuna e fshatrave të tjerë të së njëjtës ndërprerje.
 * Kur asgjë nuk e tregon komunën, lista mbetet bosh: më mirë pa komunë se me komunë të gabuar.
 */
export function lidhVendet(r, fjalori = FJALORI) {
  const s = stacioni(r.stacioni, r.daljet ?? [], fjalori);
  const hyrjet = r.vendet
    .map((v) => v.replace(/(?:\p{Lu} ){3,}\p{Lu}(?!\p{L})/u, (x) => x.replaceAll(' ', ''))) // "M A Z G I T"
    .flatMap((v) => dyFshatra(v, fjalori) ?? [v]);
  const lejuar = s && meKomunaTjera(hyrjet, fjalori, s.komunat);
  const gjetur = hyrjet.map((v) => kandidatet(v, fjalori, lejuar));
  const numri = new Map();
  const numero = (komuna) => numri.set(komuna, (numri.get(komuna) ?? 0) + 1);
  for (const k of gjetur) if (njeKomune(k)) numero(k[0].komuna);
  const sigurt = new Map(numri);

  const fshatrat = hyrjet.map((v, i) => {
    const radha = (k) => [-(sigurt.get(k.komuna) ?? 0), shkronjat(k.emri) === shkronjat(v.replace(PJESE_PAS, '')) ? 0 : 1, lejuar ? lejuar.indexOf(k.komuna) : 0];
    const [k] = [...gjetur[i]].sort((a, b) => radha(a).reduce((d, x, n) => d || x - radha(b)[n], 0));
    // Pa stacion dhe pa fshatra të tjerë, emri që gjendet në disa komuna nuk tregon asnjërën.
    if (!k || (!njeKomune(gjetur[i]) && !lejuar && !sigurt.has(k.komuna))) return null;
    if (!njeKomune(gjetur[i])) numero(k.komuna);
    return k.emri + meNjePjese(v);
  });

  // Pa asnjë fshat: stacioni me një komunë e tregon vetë, kurse rrugët dhe lagjet janë në qytetin e stacionit. Kur bie
  // krejt stacioni, preken të gjitha komunat e tij.
  if (!numri.size && lejuar) {
    if (lejuar.length === 1 || (!r.daljet?.length && !r.vendet.length)) lejuar.forEach(numero);
    else if (s.qyteti && hyrjet.some((v) => siRruge(v, fjalori) || lagjja(v, [s.qyteti], fjalori))) numero(s.qyteti);
  }
  const radhaEStacionit = (komuna) => (lejuar ? lejuar.indexOf(komuna) : 0);
  const komunat = [...numri].sort(([a, m], [b, n]) => n - m || radhaEStacionit(a) - radhaEStacionit(b)).map(([komuna]) => komuna);
  const vendet = hyrjet.map((v, i) => fshatrat[i] ?? lagjja(v, komunat, fjalori) ?? rruga(v, fjalori));
  return { vendet: paPerseritje(vendet, fjalori), komunat };
}


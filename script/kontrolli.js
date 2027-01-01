// Kontrolli i fundit para se rekordet të hyjnë te të dhënat e pastruara. I lexon vetëm fushat e gata dhe
// nuk i beson pjesës tjetër të skriptit: çka duket gabim ndalet, bashkë me arsyen.

import { RAJONI_I_KODIT } from './keds.js';
import { VEREJTJE } from './ndarja.js';
import { gabimet } from './skema.js';

const TENSIONET = /(?<!\d)(?:220|110|35|20|10|6)(?:\s*\/\s*(?:110|35|20|10|6|0?[.,]4))+(?!\d)/g; // "110/35/10" nuk është telefon
const kodRrjeti = (n) => /^[1-9](?:\d{7}|\d{10})$/.test(n);

/** Kjo duhet të jetë e zbrazët për çdo tekst që del publik. */
const PRIVATE = [
  ['numër i gjatë', (t) => [...t.replace(TENSIONET, ' kV ').matchAll(/(?<![\d.])\+?\d(?:[\s/-]?\d){6,}/g)].some(([n]) => !kodRrjeti(n))],
  ['shifër konsumatori', (t) => /(?<!\p{L})D[A-Z]{2}\s*[-–:]?\s*\d{3,}|shif[eë]r/iu.test(t)],
  ['adresë interneti ose e-mail', (t) => /@|https?:|www\./i.test(t)],
];

/** Kjo duhet të jetë e zbrazët për çdo vend. */
const TE_VENDET = [
  ['firmë te vendet', (v) => /(?<!\p{L})(?:sh\.?\s?p\.?\s?k|sh\.?\s?a|n\.?\s?t\.?\s?[pns]|n\.?\s?p\.?\s?t|d\.?\s?o\.?\s?o|l\.?\s?l\.?\s?c)(?!\p{L})/iu.test(v)],
  ['hyrje, kat ose lokal te vendet', (v) => /(?<!\p{L})(?:[Hh][Yy](?:rja)?|[Kk][Aa][Tt]i?|[Ll][Oo][Kk](?:ali)?|[Ll]lam\p{L}*|[Oo]bj)\.?\s*[-–]?\s*(?:\d|[A-Z](?!\p{L})|[IVX]+(?!\p{L}))/u.test(v)],
  ['tekst i prishur te vendet', (v) => /[+=<>{}[\]|\\]|\p{L}{2}\d{3}/u.test(v) || v.length > 160],
];

/** Të gjitha tekstet e një rekordi, edhe vlerat e vjetra te `ndryshimet`. Kodet kanë formën e vet te skema. */
function tekstet(vlera, celesi) {
  if (typeof vlera === 'string') return ['id', 'kodi', 'trafostacionet', 'lexuar'].includes(celesi) ? [] : [vlera];
  if (Array.isArray(vlera)) return vlera.flatMap((v) => tekstet(v, celesi));
  if (!vlera || typeof vlera !== 'object') return [];
  const fusha = vlera.fusha;
  return Object.entries(vlera).flatMap(([k, v]) => tekstet(v, fusha && (k === 'para' || k === 'pas') ? fusha : k));
}

/** Blloku që skripti nuk e kuptoi: pa dalje, pa orar e pa stacion. */
export const bosh = (r) => !r.daljet.length && !r.oraret.length && !r.trafostacionet.length && !r.stacioni;

/** Pse ndalet një rekord. Lista bosh do të thotë që kalon. */
export function arsyetENdaljes(r, skema) {
  const keq = gabimet(r, skema.$defs.nderprerja, skema).map((g) => `skema ${g}`);
  if (keq.length) return keq;
  if (bosh(r)) return ['teksti nuk u kuptua'];
  const arsyet = [];
  if (r.shenimet.includes('orar_i_dyshimte')) arsyet.push('orar i dyshimtë');
  else if (!r.oraret.length) arsyet.push('pa orar');
  if (r.shenimet.includes('lista_e_palexuar')) arsyet.push('lista e vendeve nuk u lexua');
  // Kur bie krejt stacioni, vendin e tregon emri i tij.
  if (!r.vendet.length && !r.daljet.some((d) => d.kodi) && (r.daljet.length || !r.stacioni)) arsyet.push('pa vend dhe pa kod');
  const teksti = tekstet(r);
  for (const [emri, provo] of PRIVATE) if (teksti.some(provo)) arsyet.push(emri);
  const vendet = [r.vendet, ...r.ndryshimet.filter((n) => n.fusha === 'vendet').flatMap((n) => [n.para, n.pas])].flat();
  for (const [emri, provo] of TE_VENDET) if (vendet.some(provo)) arsyet.push(emri);
  return arsyet;
}

/** Shënimet që nuk e ndalin rekordin, por i duhen lexuesit. */
function meShenime(r) {
  const kodi = r.daljet.find((d) => d.kodi)?.kodi;
  const tjeter = kodi && RAJONI_I_KODIT[kodi[0]] !== r.rajoni;
  return tjeter ? { ...r, shenimet: [...new Set([...r.shenimet, 'rajon_tjeter'])] } : r;
}

/** Çka është në tekstin e njoftimit, por nuk doli te rekordet e ditës. */
export function mungesat(teksti, rekordet) {
  if (!teksti) return ['njoftim pa tekst'];
  if (!rekordet.length) return ['njoftim me tekst, por pa asnjë ndërprerje'];
  const gjetur = JSON.stringify(rekordet);
  const pa = teksti
    .split('\n')
    .filter((r) => !VEREJTJE.test(r))
    .flatMap((r) =>
      (r.match(/(?<!\d)(?:\d{8}|\d{11})(?!\d)/g) ?? [])
        // "Arsyeja: Energjizimi i TS 11112222003": trafostacioni vetëm përmendet, kur dalja e tij është te rekordet
        .filter((k) => !(k.length === 11 && /^Arsy/.test(r) && gjetur.includes(`"${k.slice(0, 8)}"`))),
    )
    .filter((k) => kodRrjeti(k) && !gjetur.includes(k));
  return [...new Set(pa)].map((k) => `kodi ${k} është në njoftim, por jo te rekordet`);
}

/** Vetëm këto mund t'i pranojë dikush. Arsyet që i mbrojnë të dhënat private nuk hapen me vendim. */
const PRANOHEN = ['pa orar', 'orar i dyshimtë'];

/**
 * `njoftimet`: { Prishtinë: teksti i versionit të fundit }, vetëm për rajonet që kanë njoftim.
 * `shqyrtuar`: { celesi: { pse, prano? } } për çka e ka parë dikush. Me `prano` rekordi hyn te lista me shënimin e vet,
 * pa të mbetet jashtë. Në të dyja rastet nuk pret më kontroll.
 * Kthen ditën me rekordet që kaluan dhe `dyshimta`: [{ celesi, rajoni, arsyet, rekordi? }].
 */
export function kontrollo(dita, njoftimet, skema, shqyrtuar = {}) {
  const dyshimta = [];
  const nderprerjet = [];
  const ndal = (rajoni, arsyet, rekordi) => {
    // Arsyet janë pjesë e çelësit: kur del një arsye e re, vendimi i vjetër nuk vlen.
    const celesi = `${rekordi?.id ?? `${dita.data} ${rajoni}`}: ${arsyet.join(', ')}`;
    const vendimi = shqyrtuar[celesi];
    if (vendimi?.prano && arsyet.every((a) => PRANOHEN.includes(a))) nderprerjet.push(meShenime(rekordi));
    else if (!vendimi || vendimi.prano) dyshimta.push({ celesi, rajoni, arsyet, ...(rekordi && { rekordi }) });
  };
  for (const r of dita.nderprerjet) {
    const arsyet = arsyetENdaljes(r, skema);
    if (arsyet.length) ndal(r.rajoni, arsyet, r);
    else nderprerjet.push(meShenime(r));
  }
  for (const [rajoni, teksti] of Object.entries(njoftimet)) {
    const arsyet = mungesat(teksti, dita.nderprerjet);
    if (arsyet.length) ndal(rajoni, arsyet);
  }
  return { dita: { ...dita, ne_kontroll: dyshimta.length, nderprerjet }, dyshimta };
}

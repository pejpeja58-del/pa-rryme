// Nga një bllok i ndarë te ndarja.js nxjerr ndërprerjet sipas modelit te data/skema.json.

import { lidhVendet } from './fjalori.js';
import { VEREJTJE } from './ndarja.js';
import { mbuloEmrat, ndajVendet } from './vendet.js';

// "16:0" është 16:00 me një zero të harruar.
const ORARI = /(\d{1,2})\s*[:.]\s*(\d{2}|0(?!\d))\s*\)?\s*(?:deri|-|–)\s*(?:(?:n[eë]|te)\s+)?(?:or[aëe]s?n?\s+)?(\d{1,2})\s*[:.]\s*(\d{2}|0(?!\d))/g;
const NISJA_E_ORARIT = /\(?(?:\bn[eë] dy \w+,?\s*)?\b(?:(?:nga|prej)\s+(?:or[aëe]s?n?\b|\(?\d{1,2}[:.])|ora\s+\d)/i;
const TENSIONI = /(\d{1,3})\s*(\(\s*\d{2}\s*\))?\s*[[(]?\s*kV\s*[\])]?/i;
const DALJA = /\b(?:dalj(?:a|en|ja|ës)?|L\.?\s?P\.?|furnizuesi)\s*(?=(?:nr|J\s?\d{1,2}\b|[^\n(]{1,30}\(\s*(?:me )?kodi?\s*:?\s*\d{8}(?!\d)|\d{1,3}\s*(?:\(\s*\d{2}\s*\))?\s*[[(]?\s*kV))/i;
const TRAFO = /^(?:\S{1,3}\s+)?(?:(?:TS|NS|S)\s*:?\s*(?:10|20|35)\s*(?:\(\d+\)\s*)?(?:[[(]?kV[\])]?\s*)?\/\s*0?\s*[.,]?\s*0?4|\d{11}\s*[-–])/;
const KODI = /(?:\bkod(?:i|in|et)?\b\s*:?\s*\(?\s*|[-–]\s*(?=\d{8}(?!\d)))(\d{4,13})/i;

// "(kodi: 11112222 & 11113333)": dy dalje me një emër
const KODET_TJERA = /(?<=\d{8}\s*(?:&|dhe|,|\/)\s*)\d{8}(?!\d)/g;

const dy = (n) => String(n).padStart(2, '0');

/** Të gjitha oraret e një teksti, si [{ nga: "09:00", deri: "09:15" }]. */
export function oraret(teksti) {
  return [...teksti.matchAll(ORARI)].map(([, a, b, c, d]) => ({ nga: `${dy(a)}:${b.padEnd(2, '0')}`, deri: `${dy(c)}:${d.padEnd(2, '0')}` }));
}

const iMundshem = ({ nga, deri }) => nga < deri && deri < '24:00' && nga.slice(3) < '60' && deri.slice(3) < '60';

const VOLTAZHI = /(?:220|110|35|10)(?:(?:[\s/()[\]]|kV)*(?:110|35|20|10|6)(?!\d|[:.]\d))*/i;
const FUNDI_I_STACIONIT = /\s*(?:[,;:]|\.(?=\s|$)|\(\s*(?:[HJ]\d|(?:me )?kod)|\bH\d\d\b|\bTS\b|\s\d{2,3}\/|\b(?:me )?kod(?:i|in)?\b|(?:\bdo )?\bt[eë] nd[eë]r|\bdo t[eë]|\s[–-]\s|\b(?:dhe )?pa tension|\b(?:nga|prej|p[eë]rmes)\s|\bn[eë] (?:stabil|dalj)|\bdalja\b|\bNS\b|\bme \d+ dalje|me dat[eë])/i;

/** "Nga TS TS 35/10 KV Shtime do të ndërpritet:" dhe "NS Shtime 35/10[kV]" bëhen "TS 35/10 kV Shtime". */
export function stacioni(rreshti) {
  let t = rreshti.replace(/^(?:(?:N ?ga|N[eë]|Ng)\s*)+(?=\S)/, '').replace(/^(?:(?:T?TS|NS|DS|T(?=\d)|stabiliment\w*)[\s-]*)+/i, '');
  const volt = VOLTAZHI.exec(t);
  let tensioni = '';
  if (volt) {
    // "110/10)(20" dhe "110 kV /6kV" janë i njëjti shënim i shkruar keq
    const numrat = [...volt[0].matchAll(/(\()?\s*(\d+)/g)].map((m, n, te) => (m[1] && n && n === te.length - 1 && n > 1 ? `(${m[2]})` : m[2]));
    tensioni = numrat.reduce((a, b) => (b[0] === '(' ? a + b : `${a}/${b}`));
    t = `${t.slice(0, volt.index)} ${t.slice(volt.index + volt[0].length).replace(/^[\s()[\]]*(?:kV)?[\s()[\]]*/i, '')}`;
  }
  const emri = t.trim().split(FUNDI_I_STACIONIT)[0].replace(/^(?:TS|DS)\s+/, '').replace(/(\d)do$/, '$1').replace(/[\s\]–-]+$/, '').replace(/\s+/g, ' ');
  return ['TS', tensioni && `${tensioni} kV`, emri].filter(Boolean).join(' ');
}

/** "Nga TS A do të ndërpritet: NS 35/10 kV B, pa tension mbesin të gjitha daljet": stacioni që bie është B, jo A. */
function stacioniQeBie(rreshtat) {
  const teksti = rreshtat.join(' ');
  const pas = teksti.slice(/\bdo t[eë] nd[eë]r\w*/i.exec(teksti)?.index ?? 0);
  const emrat = [...pas.matchAll(/\b(?:TS|NS|LP)\s*(?=(?:110|35|10)\s*(?:\/|\[?kV)\s*\/?\s*(?:35|20|10)(?!\s*\[?kV\]?\s*\/?\s*0))/g)].map((m) => stacioni(pas.slice(m.index).replace(/^LP/, 'TS')));
  return new Set(emrat).size === 1 ? emrat[0] : null;
}

/** Emri, kodi dhe tensioni i një daljeje, nga teksti që nis me "Dalja" ose "LP". */
export function dalja(teksti) {
  let pas = teksti.trim();
  while (DALJA.exec(pas)?.index === 0) pas = pas.replace(DALJA, '').trim().replace(/^(?:\d{2}\s*\[?kV\]?\s*)(?=Dalja\s+\d)/, '');
  const volt = TENSIONI.exec(pas);
  const mbetja = volt && volt.index < 3 ? pas.slice(volt.index + volt[0].length) : pas;
  const emri = mbetja
    .split(/\s*(?:\(\s*(?:me\s+)?kod|\b(?:me\s+)?kod(?:i|in)?\b\s*:?\s*\(?\s*\d|\bme kod\b|\bdo t[eë] |\bpa tension|\(?\b(?:nga|prej)\s+(?:or|\(?\d)|\bora\s+\d|\bn[eë] dy (?:inter|term)|[;:]|,?\s*[–-]?\s*\bdeg[eë]zim|[\s,–-]*\b(?:n[eë] )?(?:stabiliment|SSh\b|ndar[eë]s)|[\s–-]*\(H\d\d\)|\s+n[eë] NS\b|\s(?:dhe|n[eë])$|\s*[-–]\s*\d{8})/i)[0]
    .replace(/\d{1,2}[:.]\d{2}.*$/, '')
    .replace(/[\s,.–-]+$/, '')
    .replace(/^[\s,.–-]+/, '')
    .trim();
  const shifrat = KODI.exec(mbetja)?.[1] ?? null;
  return {
    emri: emri || null,
    kodi: shifrat?.length === 8 ? shifrat : null,
    tensioni: volt ? `${volt[1]}${volt[2] ? volt[2].replace(/\s/g, '') : ''} kV` : null,
    shifrat,
  };
}

const celesi = (o) => JSON.stringify(o);

/** I lexon rreshtat para "Vendet:" dhe i lidh daljet e trafostacionet me oraret e tyre. */
function pjesaESiperme(rreshtat) {
  const teksti = rreshtat
    .join('\n')
    // rreshti i thyer në mes: "nga ora 09:00" / "deri ora 18:00", ose kodi dhe orari nën emrin e daljes
    .replace(/\n(?=\s*(?:\(|deri\b|(?:nga|prej)\s+or))/gi, ' ')
    // njoftimet e shkruara në një rresht: çdo dalje dhe çdo trafostacion nis rresht të ri
    .replace(/([:;,.]|\bdhe)\s+(?=(?:\d{1,2}\.\s*)?(?:Dalja|LP|(?:TS|NS)\s*(?:10|20)\s*(?:\[?kV\]?\s*)?\/)\s*\d?)/g, '$1\n')
    .replace(/(\S)\s+(?=(?:Nga|Në)\s+[Dd]alj)/g, '$1\n')
    .replace(/(?<!(?:^|\n|nga|n[eë]|\d\.)\s*)\s*(?=Dalja\s+\d{1,3}\s*[[(]?\s*kV)/gi, '\n');
  const koka = { oraret: [], daljet: [] };
  const njesite = []; // çdo dalje ose trafostacion me oraret e veta

  for (const r of teksti.split('\n').map((x) => x.replace(/^(?:\d{1,2}\s*[.)]\s*)+(?!\d)/, '').trim())) {
    if (!r || VEREJTJE.test(r)) continue;
    const o = oraret(r);
    const kodet = [...r.matchAll(/(?<!\d)\d{11}(?!\d)/g)].map((m) => m[0]);
    const koke = /^(?:N ?ga|N[eë])\s+(?:dalj|LP|l\.p)/i.test(r) && DALJA.test(r);
    if (TRAFO.test(r) || (kodet.length && !DALJA.test(r))) {
      njesite.push({ trafo: true, kodet, shifrat: KODI.exec(r)?.[1] ?? null, oraret: o });
    } else if (DALJA.test(r) || /^\p{Lu}[^:\n]{2,40}\bme kod\s*:?\s*\d{8}(?!\d)/u.test(r)) {
      const d = dalja(r.slice(DALJA.exec(r)?.index ?? 0));
      const daljet = [d, ...(d.kodi ? (r.match(KODET_TJERA) ?? []) : []).map((kodi) => ({ ...d, kodi, shifrat: kodi }))];
      if (koke) {
        koka.daljet.push(...daljet);
        koka.oraret.push(...o);
      } else njesite.push(...daljet.map((dalja) => ({ dalja, oraret: o })));
      if (kodet.length) njesite.push({ trafo: true, kodet, oraret: o });
    } else if (o.length) {
      const pa = njesite.filter((n) => !n.oraret.length);
      if (pa.length && !koka.oraret.length) for (const n of pa) n.oraret = o;
      else koka.oraret.push(...o);
    }
  }
  // "Dalja A / Dalja B nga ora 9 deri 10": orari u takon të dyjave. Kur koka ka orar, vlen ai.
  for (let i = njesite.length - 1; i >= 0; i--) if (!njesite[i].oraret.length) njesite[i].oraret = koka.oraret.length ? koka.oraret : (njesite[i + 1]?.oraret ?? []);
  for (let i = 1; i < njesite.length; i++) if (!njesite[i].oraret.length) njesite[i].oraret = njesite[i - 1].oraret;
  return { koka, njesite };
}

const pastro = (t) => t.replace(/\s+/g, ' ').trim();

/** Teksti pas "Arsyeja:", pa personin përgjegjës dhe pa pikën e fundit, përveç te shkurtesat si "T.M.". */
function arsyeja(rreshtat) {
  const i = rreshtat.findIndex((r) => /^Arsy/.test(r));
  if (i < 0) return null;
  const t = pastro(
    rreshtat
      .slice(i)
      .filter((r) => !VEREJTJE.test(r))
      .map((r) => r.replace(/^Arsy\w*\s*:?[\s:]*/, ''))
      .join(' ')
      .replace(/[\s.,;–-]*\bperson\w*\s+p[eë]rgjegj[eë]s\b.*$/i, ''),
  );
  return (/\.\p{L}\.$/u.test(t) ? t : t.replace(/[\s.,;]+$/, '')) || null;
}

/** Rreshtat e listës së vendeve, pa fjalën "Vendet:". */
function listaEVendeve(rreshtat) {
  const i = rreshtat.findIndex((r) => /^Vend/.test(r));
  if (i < 0) return [];
  const j = rreshtat.findIndex((r, n) => n > i && /^Arsy/.test(r));
  return rreshtat
    .slice(i, j < 0 ? undefined : j)
    .filter((r) => !VEREJTJE.test(r))
    .map((r) => r.replace(/^Vend\w*[^:,.]{0,14}:\s*/, ''));
}

const ID_RAJONI = { Prishtinë: 'prishtine', Pejë: 'peje', Prizren: 'prizren', Ferizaj: 'ferizaj', Mitrovicë: 'mitrovice', Gjakovë: 'gjakove', Gjilan: 'gjilan' };

/**
 * Një bllok jep një ndërprerje, ose disa kur daljet kanë orare të ndryshme.
 * `vendimet` shpjegohen te vendet.js. `pritje` janë emrat që nuk publikohen pa i parë dikush.
 */
export function nxirr(blloku, { data, rajoni, vendimet }) {
  const fillimi = blloku.rreshtat.findIndex((r) => /^(?:Vend|Arsy)/.test(r));
  const siper = blloku.rreshtat.slice(0, fillimi < 0 ? undefined : fillimi);
  const { koka, njesite } = pjesaESiperme(siper);
  const kandidatet = siper.filter((r) => /^(?:N ?ga|N[eë]|Ng|T?TS|NS|Stabil|S\.?Sh)/.test(r) && !/^(?:N ?ga|N[eë])\s+(?:dalj|LP)/i.test(r) && !TRAFO.test(r));
  const rreshtiIStacionit = blloku.stacioni ?? kandidatet.find((r) => /\b(?:220|110|35)\s*\]?\s*(?:\/|\[?kV|\()/.test(r.slice(0, 60))) ?? kandidatet[0];
  const lista = listaEVendeve(blloku.rreshtat);
  const { vendet, pritje } = ndajVendet(lista, vendimet);
  // Një listë e gjatë që nuk jep asgjë është gabim i yni, jo njoftim pa vende.
  const hyrje = lista.join(', ').split(/[,;]/).filter((h) => /\p{L}{3}/u.test(h) && !/\b(?:TSB?|NS)\b|konsumator/i.test(h));
  const paLexuar = !vendet.length && !pritje.length && hyrje.length > 2;
  const paNjohur = pritje.length > 0;

  const mbulo = (teksti) => {
    const m = mbuloEmrat(teksti, vendimet);
    pritje.push(...m.pritje);
    return m.teksti;
  };
  const arsye = mbulo(arsyeja(blloku.rreshtat));

  const grupet = new Map();
  const meEmer = njesite.some((n) => n.dalja && (n.dalja.emri || n.dalja.shifrat));
  for (const n of njesite) {
    if (meEmer && n.dalja && !n.dalja.emri && !n.dalja.shifrat) continue;
    const k = celesi(n.oraret);
    if (!grupet.has(k)) grupet.set(k, { oraret: n.oraret, daljet: [], kodet: [], prej: new Set(), trafo: false });
    const g = grupet.get(k);
    if (n.dalja) g.daljet.push(n.dalja);
    else {
      g.trafo = true;
      g.kodet.push(...n.kodet);
      if (n.shifrat?.length === 8) g.prej.add(n.shifrat);
      else if (n.shifrat && n.shifrat.length !== 11) g.iDyshimte = true;
    }
  }
  if (!grupet.size) grupet.set('', { oraret: koka.oraret, daljet: koka.daljet, kodet: [], prej: new Set(), trafo: false });

  return [...grupet.values()].map((g) => {
    const shenimet = [];
    const kodet = [...new Set(g.kodet)];
    let daljet = g.daljet.length ? g.daljet : koka.daljet;
    const prefikset = [...new Set([...g.prej, ...kodet.map((k) => k.slice(0, 8))])];
    if (!daljet.length && prefikset.length) daljet = prefikset.map((kodi) => ({ emri: null, kodi: null, tensioni: null }));
    daljet = daljet.map((d, i) => {
      const nxjerre = !d.kodi && (daljet.length === 1 ? (prefikset.length === 1 ? prefikset[0] : null) : d.emri === null ? prefikset[i] : null);
      if (nxjerre) shenimet.push('kod_nga_trafostacioni');
      return { emri: mbulo(d.emri), kodi: d.kodi ?? (nxjerre || null), tensioni: d.tensioni };
    });
    const burimi = g.daljet.length ? g.daljet : koka.daljet;
    if (g.iDyshimte || burimi.some((d) => d.shifrat && d.shifrat.length !== 8)) shenimet.push('kod_i_dyshimte');
    const kodi = daljet.find((d) => d.kodi)?.kodi;
    if (!kodi) shenimet.push('pa_kod');
    const mire = g.oraret.length && g.oraret.every(iMundshem);
    if (!g.oraret.length) shenimet.push('pa_orar');
    else if (!mire) shenimet.push('orar_i_dyshimte');
    if (!vendet.length) shenimet.push('pa_vende');
    if (paLexuar) shenimet.push('lista_e_palexuar');
    if (paNjohur) shenimet.push('emra_te_panjohur');
    if (!blloku.lloji) shenimet.push('pa_lloj');
    const shtrirja = g.trafo ? 'pjese' : 'dalja';
    const ora = mire ? g.oraret[0].nga.replace(':', '') : 'paore';
    const emriIStacionit = (!daljet.length && stacioniQeBie(siper)) || (rreshtiIStacionit ? stacioni(rreshtiIStacionit) : null);
    return {
      rekordi: {
        id: `${data}-${kodi ?? `pakod-${ID_RAJONI[rajoni]}`}-${ora}${shtrirja === 'pjese' ? '-pjese' : ''}`,
        rajoni,
        lloji: blloku.lloji,
        stacioni: emriIStacionit,
        daljet,
        shtrirja,
        trafostacionet: kodet,
        oraret: mire ? g.oraret : [],
        ...lidhVendet({ stacioni: emriIStacionit, daljet, vendet }),
        arsyeja: arsye,
        shenimet: [...new Set(shenimet)],
      },
      pritje: [...new Set(pritje)],
    };
  });
}

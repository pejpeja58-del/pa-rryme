// Komanda: npm run listat
// I kontrollon listat e vendeve dhe përkthimet, dhe për çdo gabim e thotë rreshtin. Te GitHub gabimi del pranë vetë
// rreshtit, që ta ndreqë edhe dikush që nuk di kod.

import { readFile } from 'node:fs/promises';
import { celesiIVendit } from '../site/kerkimi.js';
import { siKomande } from './nisja.js';

const REPOJA = new URL('..', import.meta.url);
const VENDET = 'data/vendet.json';
const LAGJET = 'data/lagjet.json';
const SERBISHT = 'data/vendet-sr.json';
const RREGULLAT = {
  [VENDET]: gabimetEVendeve,
  [LAGJET]: gabimetEVendeve,
  [SERBISHT]: gabimetEEmraveSerbisht,
  'site/gjuhet/sr.json': gabimetEPerkthimit,
  'site/gjuhet/en.json': gabimetEPerkthimit,
};
export const LISTAT = [...Object.keys(RREGULLAT), 'data/rruget.json', 'data/stacionet.json', 'data/komunat.json', 'data/ngjarjet.json'];

// Kush e ndreq serbishten ose anglishten ndoshta nuk e lexon shqipen, prandaj për skedarët e tyre mesazhi ka tri gjuhë.
const MESAZHET = {
  presje: ['Në fund të këtij rreshti mungon një presje.', 'Na kraju ovog reda nedostaje zarez.', 'A comma is missing at the end of this line.'],
  presje_brenda: ['Te ky rresht mungon një presje mes dy pjesëve.', 'U ovom redu nedostaje zarez između dva dela.', 'A comma is missing between two parts of this line.'],
  presje_tepert: ['Presja e fundit e këtij rreshti është e tepërt, sepse pas saj lista mbyllet.', 'Poslednji zarez u ovom redu je suvišan, jer se posle njega lista zatvara.', 'The last comma of this line is not needed, because the list ends after it.'],
  thonjeza: ['Thonjëzat duhet të jenë të drejta dhe të dyfishta: " dhe jo „ “ \'. Telefoni shpesh i ndërron vetë.', 'Navodnici moraju biti ravni i dvostruki: " a ne „ “ \'. Telefon ih često sam menja.', 'The quotes must be straight and double: " and not “ ” \'. Phones often change them by themselves.'],
  thonjeza_mungon: ['Te ky rresht mungon një thonjëz ".', 'U ovom redu nedostaje navodnik ".', 'A quote " is missing in this line.'],
  dy_pika: ['Pas emrit të parë mungojnë dy pikat :', 'Posle prvog naziva nedostaje dvotačka :', 'A colon : is missing after the first name.'],
  kllapa: ['Skedari mbaron para kohe: diku mungon një } ose ].', 'Datoteka se završava prerano: negde nedostaje } ili ].', 'The file ends too early: a } or ] is missing somewhere.'],
  padukshme: ['Te ky rresht ka një shenjë që nuk shihet, zakonisht një hapësirë e kopjuar nga diku tjetër. Shkruaje rreshtin prapë me dorë.', 'U ovom redu ima znak koji se ne vidi, obično razmak kopiran sa drugog mesta. Otkucajte red ponovo.', 'This line has a character you cannot see, usually a space copied from somewhere else. Type the line again.'],
  tepert: ['Kjo nuk pritej këtu: {x}', 'Ovo ovde nije očekivano: {x}', 'This was not expected here: {x}'],
  dyfish: ['„{x}“ është edhe te rreshti {y}. Mbaj vetëm njërin.', '„{x}“ je i u redu {y}. Ostavite samo jedan.', '“{x}” is also on line {y}. Keep only one of them.'],
  shenjat: ['Te përkthimi duhet të mbeten shenjat e tekstit shqip, as më shumë as më pak: {x}', 'U prevodu moraju ostati oznake iz albanskog teksta, ni manje ni više: {x}', 'The translation must keep the marks of the Albanian text, no more and no less: {x}'],
  skajet: ['Përkthimi duhet të nisë dhe të mbarojë si teksti shqip: me hapësirë ose presje kur e ka ai, pa to kur nuk i ka.', 'Prevod mora da počne i da se završi kao albanski tekst: sa razmakom ili zarezom ako ih on ima, bez njih ako ih nema.', 'The translation must start and end like the Albanian text: with a space or comma where it has one, and without where it has none.'],
  ndaluar: ['Te përkthimi nuk shkruhen < > " &. Për thonjëza janë „ “.', 'U prevodu se ne pišu < > " &. Za navodnike služe „ “.', 'A translation cannot have < > " &. For quotes use “ ”.'],
  bosh: ['Përkthimi mungon.', 'Prevod nedostaje.', 'The translation is missing.'],
  pa_vend: ['„{x}“ nuk është te data/vendet.json për këtë komunë.', '„{x}“ ne postoji u data/vendet.json za ovu opštinu.', '“{x}” is not in data/vendet.json for this municipality.'],
  latinice: ['Emri serbisht shkruhet me latinicë dhe nis me shkronjë të madhe.', 'Srpski naziv se piše latinicom i počinje velikim slovom.', 'The Serbian name is written in Latin script and starts with a capital letter.'],
};
const mesazhi = (k, { x, y } = {}) => MESAZHET[k].map((m) => m.replace(/\{([xy])\}/g, (_, c) => (c === 'x' ? x : y)));

class Ndalja extends Error {
  constructor(rreshti, teksti) {
    super(teksti[0]);
    Object.assign(this, { rreshti, teksti });
  }
}

/**
 * I njëjti rezultat si JSON.parse, por e di rreshtin e çdo emri dhe e gjen emrin që del dy herë, të cilin JSON.parse e
 * kapërcen pa thënë gjë. `rreshtat`: [{ rruga: ["Pejë", "Trestenik"], shkrimi?, rreshti }].
 */
export function lexoListen(teksti) {
  let i = 0;
  let rreshti = 1;
  let iFundit = 1; // ku mbaroi pjesa e fundit: aty mungon presja, jo te rreshti tjetër
  const rreshtat = [];
  const dyfishat = [];

  const ndal = (k, r = rreshti, x) => {
    throw new Ndalja(r, mesazhi(k, { x }));
  };
  const para = () => {
    for (; ' \t\r\n'.includes(teksti[i] ?? 'x'); i++) if (teksti[i] === '\n') rreshti++;
    if (/[\s\p{Cf}]/u.test(teksti[i] ?? '')) ndal('padukshme');
    return teksti[i];
  };
  const kalo = () => {
    i++;
    iFundit = rreshti;
  };
  const merr = (rregulla) => {
    rregulla.lastIndex = i;
    const gjetur = rregulla.exec(teksti)?.[0];
    if (gjetur) i += gjetur.length;
    iFundit = rreshti;
    return gjetur;
  };

  function fjale() {
    const c = para();
    if (/[“”„‟«»’‘'`´]/.test(c ?? '')) ndal('thonjeza');
    if (c !== '"') ndal(c ? 'thonjeza_mungon' : 'kllapa', c ? rreshti : iFundit);
    const x = merr(/"(?:[^"\\\n]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"/y) ?? ndal('thonjeza_mungon');
    return /[\0-\x1f]/.test(x) ? ndal('padukshme') : JSON.parse(x);
  }

  function pjeset(mbyllet, pjesa) {
    kalo();
    if (para() === mbyllet) return kalo();
    for (;;) {
      pjesa();
      const c = para();
      if (c === mbyllet) return kalo();
      if (c === undefined) ndal('kllapa', iFundit);
      if (/[}\]:]/.test(c)) ndal('tepert', rreshti, c);
      if (c !== ',') ndal(rreshti === iFundit ? 'presje_brenda' : 'presje', iFundit);
      kalo();
      if (para() === mbyllet) ndal('presje_tepert', iFundit);
    }
  }

  function vlera(rruga) {
    const c = para();
    if (c === '{') {
      const dalin = new Map();
      const ku = new Map();
      pjeset('}', () => {
        const emri = fjale();
        const r = rreshti;
        if (ku.has(emri)) dyfishat.push({ rreshti: r, teksti: mesazhi('dyfish', { x: emri, y: ku.get(emri) }) });
        else ku.set(emri, r);
        const pas = para();
        if (pas !== ':') ndal(/[\p{L}\d]/u.test(pas ?? '') ? 'thonjeza_mungon' : 'dy_pika', iFundit);
        kalo();
        rreshtat.push({ rruga: [...rruga, emri], rreshti: r });
        dalin.set(emri, vlera([...rruga, emri]));
      });
      return Object.fromEntries(dalin);
    }
    if (c === '[') {
      const dalin = [];
      pjeset(']', () => {
        const x = vlera(rruga);
        if (typeof x === 'string') rreshtat.push({ rruga, shkrimi: x, rreshti });
        dalin.push(x);
      });
      return dalin;
    }
    const tjeter = merr(/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y);
    if (tjeter) return JSON.parse(tjeter);
    return /[}\],:]/.test(c ?? '') ? ndal('tepert', rreshti, c) : fjale();
  }

  const rezultati = vlera([]);
  if (para() !== undefined) ndal('tepert', rreshti, teksti[i]);
  return { vlera: rezultati, rreshtat, dyfishat };
}

const shqip = (rreshti, teksti) => ({ rreshti, teksti: [teksti] });
const eshteListe = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Komuna ekziston, emri është shkruar mirë, dhe një shkrim i takon vetëm një vendi. */
function gabimetEVendeve({ vlera, rreshtat }, { komunat, vendet, rruget }, skedari) {
  const dalin = [];
  const shkrimet = (lista) => Object.entries(lista).flatMap(([emri, tjera]) => [emri, ...tjera]);
  const teVendet = new Set(skedari === LAGJET ? Object.entries(vendet).flatMap(([k, lista]) => shkrimet(lista).map((x) => `${k}\n${celesiIVendit(x)}`)) : []);
  const teRruget = new Set(skedari === VENDET ? shkrimet(rruget).map((x) => celesiIVendit(x.replace(/^Rr\. /, ''))) : []);
  const deriTani = new Map();

  for (const { rruga, shkrimi, rreshti } of rreshtat) {
    const [komuna, vendi] = rruga;
    const gabim = (teksti) => dalin.push(shqip(rreshti, teksti));
    if (rruga.length > 2 || (vendi === undefined && shkrimi !== undefined)) continue; // gabimi doli te rreshti i jashtëm
    if (vendi === undefined) {
      if (!komunat.includes(komuna)) gabim(`„${komuna}“ nuk është komunë. Emri duhet të jetë si te data/komunat.json.`);
      else if (!eshteListe(vlera[komuna])) gabim(`Vendet e një komune shkruhen mes { }.`);
      continue;
    }
    const tjera = vlera[komuna][vendi];
    if (shkrimi === undefined && !(Array.isArray(tjera) && tjera.every((x) => typeof x === 'string'))) {
      gabim(`Pas „${vendi}“ duhen kllapat [ ], edhe kur nuk ka shkrime të tjera: "${vendi}": []`);
      continue;
    }
    const emri = shkrimi ?? vendi;
    const celesi = `${komuna}\n${celesiIVendit(emri)}`;
    const tjetri = deriTani.get(celesi);
    if (emri !== emri.trim() || / {2}/.test(emri)) gabim(`Te „${emri}“ ka një hapësirë të tepërt.`);
    else if (shkrimi === undefined && !/^(?:\p{Lu}|\d)[\p{L}\d .-]+$/u.test(emri)) gabim(`„${emri}“ duhet të nisë me shkronjë të madhe dhe të ketë vetëm shkronja, numra, hapësira dhe viza.`);
    else if (!celesiIVendit(emri)) gabim(`„${emri}“ nuk është emër vendi.`);
    else if (tjetri?.vendi === vendi && shkrimi !== undefined) gabim(`„${emri}“ njihet vetë si „${vendi}“, prandaj nuk duhet shtuar.`);
    else if (tjetri && tjetri.vendi !== vendi) gabim(`„${emri}“ është tashmë te „${tjetri.vendi}“, rreshti ${tjetri.rreshti}. Një shkrim i takon vetëm një vendi.`);
    else if (teVendet.has(celesi)) gabim(`„${emri}“ është tashmë te ${VENDET}, prandaj këtu nuk duhet.`);
    else if (teRruget.has(celesiIVendit(emri))) gabim(`„${emri}“ është te data/rruget.json, sepse e kanë shumë qytete. Lagjja shkruhet te ${LAGJET}.`);
    deriTani.set(celesi, tjetri ?? { vendi, rreshti });
  }
  return dalin;
}

function gabimetEEmraveSerbisht({ vlera, rreshtat }, { vendet }) {
  return rreshtat.flatMap(({ rruga: [komuna, vendi], rreshti }) => {
    if (vendi === undefined) return vendet[komuna] ? [] : [{ rreshti, teksti: mesazhi('pa_vend', { x: komuna }) }];
    if (!Object.hasOwn(vendet[komuna] ?? {}, vendi)) return [{ rreshti, teksti: mesazhi('pa_vend', { x: vendi }) }];
    return /^[A-ZČĆĐŠŽ][A-Za-zČĆĐŠŽčćđšž .-]+$/.test(vlera[komuna][vendi]) ? [] : [{ rreshti, teksti: mesazhi('latinice') }];
  });
}

/** `{ora}` mbushet vetë, kurse fjalët mes [ ] bëhen link. */
const shenjat = (x) => (x.match(/\{\w+\}|[[\]]/g) ?? []).sort().join(' ');
const skajet = (x) => /^[ ,]*/.exec(x)[0] + '|' + / *$/.exec(x)[0];

function gabimetEPerkthimit({ vlera, rreshtat }) {
  return rreshtat.flatMap(({ rruga: [pjesa, tekstiShqip, forma], rreshti }) => {
    if (pjesa !== 'tekstet' || tekstiShqip === undefined) return [];
    const x = forma === undefined ? vlera.tekstet[tekstiShqip] : vlera.tekstet[tekstiShqip][forma];
    if (eshteListe(x)) return [];
    const gabim = (k, y) => [{ rreshti, teksti: mesazhi(k, { x: y }) }];
    if (typeof x !== 'string' || !x) return gabim('bosh');
    if (/[<>"]|&(?!nbsp;)/.test(x)) return gabim('ndaluar'); // përkthimi hyn te HTML-ja siç është
    if (shenjat(x) !== shenjat(tekstiShqip)) return gabim('shenjat', shenjat(tekstiShqip) || '–');
    return skajet(x) === skajet(tekstiShqip) ? [] : gabim('skajet');
  });
}

/**
 * Gabimet e një skedari: [{ rreshti, teksti: [shqip, serbisht?, anglisht?] }]. `tjerat`: { komunat, vendet, rruget }, me të
 * cilat krahasohet. Pa to shikohet vetëm a është shkruar mirë skedari.
 */
export function gabimetEListes(skedari, teksti, tjerat) {
  try {
    const lista = lexoListen(teksti);
    if (lista.dyfishat.length || !tjerat || !RREGULLAT[skedari]) return lista.dyfishat;
    return eshteListe(lista.vlera) ? RREGULLAT[skedari](lista, tjerat, skedari) : [shqip(1, 'Skedari duhet të nisë me {.')];
  } catch (e) {
    if (e instanceof Ndalja) return [{ rreshti: e.rreshti, teksti: e.teksti }];
    throw e;
  }
}

/** Mesazhi shqip, dhe te skedarët e një gjuhe tjetër edhe në atë gjuhë. Shenjat e kontrollit hiqen, që të mbetet një rresht. */
export const fjalia = (skedari, teksti) =>
  [teksti[0], /\bsr\.json$/.test(skedari) ? teksti[1] : /\ben\.json$/.test(skedari) ? teksti[2] : null].filter(Boolean).join(' / ').replace(/\p{Cc}+/gu, ' ');

/** Me këtë rresht GitHub-i e vë mesazhin pranë rreshtit të gabuar, te „Files changed“. */
export const perGitHub = (skedari, rreshti, mesazhi) => `::error file=${skedari},line=${rreshti}::${mesazhi.replace(/%/g, '%25')}`;

/** Të gjitha gabimet e listave të repos: [{ skedari, rreshti, mesazhi }]. */
export async function gabimetERepos() {
  const tekstet = Object.fromEntries(await Promise.all(LISTAT.map(async (s) => [s, await readFile(new URL(s, REPOJA), 'utf8')])));
  let tjerat;
  try {
    const [komunat, vendet, rruget] = ['data/komunat.json', VENDET, 'data/rruget.json'].map((s) => JSON.parse(tekstet[s]));
    tjerat = { komunat: Object.keys(komunat), vendet, rruget };
  } catch {
    // Njëra prej tyre është e prishur. Ai gabim del vetë, dhe krahasimi pret derisa të ndreqet.
  }
  return LISTAT.flatMap((skedari) => gabimetEListes(skedari, tekstet[skedari], tjerat).map(({ rreshti, teksti }) => ({ skedari, rreshti, mesazhi: fjalia(skedari, teksti) })));
}

if (siKomande(import.meta.url)) {
  const gabimet = await gabimetERepos();
  for (const { skedari, rreshti, mesazhi } of gabimet) {
    console.log(`${skedari}, rreshti ${rreshti}: ${mesazhi}`);
    if (process.env.GITHUB_ACTIONS) console.log(perGitHub(skedari, rreshti, mesazhi));
  }
  console.log(gabimet.length ? `\n${gabimet.length === 1 ? 'Një gabim' : `${gabimet.length} gabime`}.` : `${LISTAT.length} lista, pa gabime.`);
  process.exitCode = gabimet.length ? 1 : 0;
}

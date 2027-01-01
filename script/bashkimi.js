// I bashkon dyfishat e një dite dhe i ndjek ndryshimet nga një version i njoftimit te tjetri.

// Shifra e parë e kodit e tregon rajonin e daljes.
const RAJONI_I_KODIT = { 1: 'Prishtinë', 3: 'Prizren', 4: 'Ferizaj', 5: 'Pejë', 6: 'Gjilan', 7: 'Mitrovicë', 8: 'Gjakovë' };
const TE_NDJEKURA = ['rajoni', 'lloji', 'stacioni', 'daljet', 'trafostacionet', 'oraret', 'vendet', 'arsyeja', 'shenimet'];

const njesoj = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sig = (lista) => [...lista].sort().join(',');
const emri = (d) => (d.emri ?? '').replace(/^J\s?\d+\s*/, '').toLowerCase();
const fjala = (stacioni) => (stacioni ?? '').split(' kV ').at(-1).toLowerCase();

/** Dalja, ose grupi i daljeve, që e dallon një ndërprerje nga tjetra brenda ditës. */
function dalja(r) {
  const kodet = r.daljet.map((d) => d.kodi).filter(Boolean);
  return [r.shtrirja, kodet.length ? sig(kodet) : `${fjala(r.stacioni)}|${sig(r.daljet.map(emri))}`].join('|');
}

/** Blloku që skripti nuk e kuptoi: pa dalje, pa orar e pa stacion. */
const bosh = (r) => !r.daljet.length && !r.oraret.length && !r.trafostacionet.length && !r.stacioni;

/**
 * Dalja dhe orari janë njësoj; a është vërtet e njëjta ndërprerje?
 * Kodi mund të jetë shkruar gabim, prandaj kërkohet edhe një shenjë tjetër. Pa kod duhet të përputhen vendet.
 */
function ngjajne(a, b) {
  if (bosh(a) || bosh(b)) return false;
  const njejte = a.vendet.filter((v) => b.vendet.includes(v)).length;
  if (!a.daljet.some((d) => d.kodi)) return njejte * 2 >= Math.min(a.vendet.length, b.vendet.length);
  return njejte > 0 || fjala(a.stacioni) === fjala(b.stacioni) || a.daljet.some((x) => emri(x) && b.daljet.some((y) => emri(x) === emri(y)));
}

/** A del njoftimi nën rajonin e vet? Pa kod shikohet emri i stacionit: "Prizreni 1" është në Prizren. */
function neRajonin(r) {
  const kodi = r.daljet.find((d) => d.kodi)?.kodi;
  return kodi ? RAJONI_I_KODIT[kodi[0]] === r.rajoni : fjala(r.stacioni).startsWith(r.rajoni.slice(0, 4).toLowerCase());
}

/** U pa `a` në një kalim më të hershëm se `b`? Brenda një kalimi rajonet lexohen me pak sekonda dallim. */
const meHeret = (a, b) => Date.parse(b.pare) - Date.parse(a.pare) > 3_600_000;

function bashko(a, b) {
  // I hequr nën një rajon e i gjallë nën tjetrin: KEDS-i vetëm e zhvendosi njoftimin, pra vlen i gjalli.
  const neVend = a.gjendja === b.gjendja ? !neRajonin(a) && neRajonin(b) : a.gjendja === 'hequr';
  const [baza, tjetri] = neVend ? [b, a] : [a, b];
  const pari = meHeret(tjetri, baza) ? tjetri : baza;
  const ruaj = { id: pari.id, pare: pari.pare };
  if (a.gjendja !== b.gjendja) return { ...baza, ...ruaj };
  const vendet = [...new Set([...baza.vendet, ...tjetri.vendet])];
  const lloji = baza.lloji ?? tjetri.lloji;
  return {
    ...baza,
    ...ruaj,
    lloji,
    stacioni: baza.stacioni ?? tjetri.stacioni,
    vendet,
    arsyeja: baza.arsyeja ?? tjetri.arsyeja,
    shenimet: [...new Set([...baza.shenimet, ...tjetri.shenimet])].filter((s) => !(s === 'pa_vende' && vendet.length) && !(s === 'pa_lloj' && lloji)),
  };
}

const mbivendosen = (a, b) => a.oraret.some((x) => b.oraret.some((y) => x.nga < y.deri && y.nga < x.deri));

/**
 * Dyfish: e njëjta dalje, të njëjtat trafostacione dhe i njëjti orar, edhe kur del nën dy rajone ose me arsye tjetër.
 * Kur gjithçka është njësoj dhe vetëm orari ndryshon pa u mbivendosur, dalja ndalet dy herë: një rekord me dy orare.
 */
export function bashkoDyfishat(rekordet) {
  const dalin = [];
  for (const r of rekordet) {
    const i = dalin.findIndex((x) => {
      if (dalja(x) !== dalja(r) || sig(x.trafostacionet) !== sig(r.trafostacionet)) return false;
      if (njesoj(x.oraret, r.oraret)) return r.shtrirja === 'pjese' && !r.trafostacionet.length ? sig(x.vendet) === sig(r.vendet) : ngjajne(x, r);
      return x.gjendja === r.gjendja && x.oraret.length && r.oraret.length && !mbivendosen(x, r) && x.rajoni === r.rajoni && x.arsyeja === r.arsyeja && sig(x.vendet) === sig(r.vendet);
    });
    if (i < 0) {
      dalin.push(r);
      continue;
    }
    const x = dalin[i];
    if (njesoj(x.oraret, r.oraret)) dalin[i] = bashko(x, r);
    else {
      const [para] = [x, r].sort((a, b) => (a.oraret[0].nga < b.oraret[0].nga ? -1 : 1));
      dalin[i] = { ...para, oraret: [...x.oraret, ...r.oraret].sort((a, b) => (a.nga < b.nga ? -1 : 1)) };
    }
  }
  return dalin;
}

const orari = (a, b) => njesoj(a.oraret, b.oraret);
const lista = (a, b) => sig(a.trafostacionet) === sig(b.trafostacionet);
const ndajneListen = (a, b) => a.trafostacionet.some((t) => b.trafostacionet.includes(t));
const kaKodin = (a, b) => a.shtrirja === b.shtrirja && b.daljet.some((d) => d.kodi && a.id.includes(d.kodi)) && (lista(a, b) || ndajneListen(a, b));

// Nga përputhja e saktë te më e lira: orari tjetër, lista tjetër, grupi i daljeve që u nda.
const PERPUTHJET = [
  (a, b) => dalja(a) === dalja(b) && orari(a, b) && lista(a, b),
  (a, b) => dalja(a) === dalja(b) && lista(a, b),
  (a, b) => dalja(a) === dalja(b) && orari(a, b) && ndajneListen(a, b),
  (a, b) => dalja(a) === dalja(b) && (orari(a, b) || ndajneListen(a, b)),
  kaKodin,
];

/**
 * A mungon vërtet ndërprerja te versioni i ri? Kur teksti ekziston por nuk po e lexojmë dot, nuk themi "hequr":
 * dikush do të mendonte që rryma s'i ndalet.
 */
function mungon(a, teksti, teRejat) {
  if (!teksti) return true;
  if (!teRejat.length || teRejat.some(bosh)) return false;
  const shifrat = teksti.replace(/(?<=\d)\s+(?=\d)/g, '');
  return a.daljet.every(({ kodi }) => !kodi || !shifrat.includes(kodi) || teRejat.some((r) => r.daljet.some((d) => d.kodi === kodi)));
}

/**
 * `versionet`: [{ lexuar, kaloiDita, teksti, rekordet }], nga më i vjetri te më i riu, për një rajon.
 * Rekordi e mban ID-në e parë. Çdo ndryshim shënohet me kohën kur u pa, vlerën e vjetër dhe të renë.
 * `pare` është koha kur rekordi u pa për herë të parë; hiqet para se dita të shkruhet.
 */
export function ndiqNdryshimet(versionet) {
  let gjendja = [];
  for (const [n, { lexuar, kaloiDita, teksti, rekordet }] of versionet.entries()) {
    const teRejat = bashkoDyfishat(rekordet.map((r) => ({ ...r, gjendja: 'planifikuar', ndryshimet: [], pare: lexuar })));
    if (!n) {
      gjendja = teRejat;
      continue;
    }
    const lira = new Set(teRejat);
    const cifti = new Map();
    for (const kriteri of PERPUTHJET) {
      for (const a of gjendja) {
        if (cifti.has(a)) continue;
        const b = [...lira].find((x) => kriteri(a, x));
        if (!b) continue;
        cifti.set(a, b);
        lira.delete(b);
      }
    }
    gjendja = gjendja.map((a) => {
      const b = cifti.get(a);
      if (!b && (kaloiDita || !mungon(a, teksti, teRejat))) return a;
      const re = b ? { ...b, id: a.id, pare: a.pare } : { ...a, gjendja: 'hequr' };
      const ndryshimet = ['gjendja', ...TE_NDJEKURA]
        .filter((fusha) => !njesoj(a[fusha], re[fusha]))
        .map((fusha) => ({ lexuar, fusha, para: a[fusha], pas: re[fusha] }));
      return { ...re, ndryshimet: [...a.ndryshimet, ...ndryshimet] };
    });
    gjendja.push(...lira);
  }
  return gjendja;
}

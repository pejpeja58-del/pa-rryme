// Kërkimi: cilat shkrime janë i njëjti vend, dhe cili vend del i pari kur dikush shkruan. Provohet te kerkimi.test.js.
// Telefonat e vjetër (iPhone me iOS 15 e poshtë) nuk i njohin lookbehind-in, .at() dhe findLast(), prandaj këtu s'përdoren.

/** E njëjta fjalë kërkohet shumë herë, prandaj përgjigjja mbahet mend. */
export function meKujtese(f) {
  const kujtesa = new Map();
  return (t) => {
    if (!kujtesa.has(t)) kujtesa.set(t, f(t));
    return kujtesa.get(t);
  };
}

const CIRILICA = Object.fromEntries('а=a б=b в=v г=g д=d ђ=dj е=e ж=z з=z и=i ј=j к=k л=l љ=lj м=m н=n њ=nj о=o п=p р=r с=s т=t ћ=c у=u ф=f х=h ц=c ч=c џ=dz ш=s'.split(' ').map((x) => x.split('=')));

/** Me shkronja të vogla, pa shenja. Serbishtja gjendet edhe me cirilicë: "Чаглавица", "Čaglavica" dhe "caglavica" janë njësoj. */
const thjesht = (t) =>
  t
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\u0430-\u045f]/g, (c) => CIRILICA[c] ?? c)
    .replace(/đ/g, 'dj');

/** Për krahasim: pa ë e ç, pa shkronja dyfishe. "Vragolli" dhe "vragoli" bëhen njësoj. */
export const celesi = meKujtese((t) =>
  thjesht(t)
    .replace(/(\p{L})\1/gu, '$1')
    .replace(/[^\p{L}\d]+/gu, ' ')
    .trim(),
);

const ROMAKE = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };

/**
 * Çelësi i një vendi, edhe për fjalorin te script/fjalori.js. Të njëjtin vend KEDS-i dhe njerëzit e shkruajnë ndryshe:
 * "Vragoli" dhe "Vragolli", "Gramaçel" dhe "Gramaqeli", "Prugoc" dhe "Prugovc", "i Ulët" dhe "i Poshtëm".
 */
export const celesiIVendit = meKujtese((v) =>
  thjesht(v.replace(/([\p{Ll}\s.])(IX|IV|V?I{1,3}|V|X)$/u, (e, para, numri) => `${para} ${ROMAKE[numri]}`))
    .replace(/(\p{L})\1+/gu, '$1')
    .replace(/[^\p{L}\d]+/gu, ' ')
    .replace(/ [ie](?= )/g, ' ')
    .trim()
    .replace(/q/g, 'c')
    .replace(/xh/g, 'gj')
    .replace(/[jy]/g, 'i')
    .replace(/i{2,}/g, 'i')
    .replace(/[vf](?=c[aeiu]?(?!\p{L}))/gu, '')
    .replace(/(^| )(?:ulte?|ulete?|posht?e?me?|posh)(?= |$)/g, '$1poshtem')
    .replace(/(^| )(?:eper[mt]?|eperme|nalte?)(?= |$)/g, '$1eperm')
    .replace(/(\p{L}{3})(?:i?[ae]|[iu])(?!\p{L})/gu, '$1')
    .replace(/ +/g, ' '),
);

/** Kushdo e shkruan vendin me mbaresën e vet: "Komorani", "Komoranit" dhe "Komoran" kërkojnë të njëjtën gjë. */
const trungu = (t) => celesi(t).replace(/(\p{L}{3})(?:it|ut|es|se|[aeiu])$/u, '$1');
const celesiIKerkimit = meKujtese((t) => celesiIVendit(trungu(t)).replace(/ [ie]$/, ''));

export const kaKerkim = (t) => trungu(t).length > 1;

export const paPjese = (v) => v.replace(' (një pjesë)', '');
export const stacioniI = (r) => r.stacioni?.replace(/^TS (?:[\d/()]+ kV )?/, '');

// "Lagjja e Spitalit" kërkohet edhe si "spitali", dhe "Rr. Adem Jashari" edhe pa "Rr.".
const LLOJI = /^(?:rr(?:ug\p{L}{1,2})?\.?|lagj\p{L}{0,4}\.?|mahall\p{L}{1,2}|fsh(?:at\p{L}{0,2})?\.?|komun\p{L}{1,2}|ul(?:ica)?\.?|op[sš]tin\p{L})\s+(?:[ie]\s+)?(?=\S)/iu;

/**
 * Format me të cilat krahasohet një emër: { s, l, prapa, shkrimi, meKomune }. `s` dhe `l` janë dy çelësat, kurse `prapa`
 * sa prapa del. Me komunën pas emrit gjendet edhe "Dardania Pejë". Emri serbisht vlen sa ai shqip.
 */
function format(emri, tjera, serbisht, komunat, krejt) {
  return [emri, ...serbisht, ...tjera].flatMap((shkrimi, i) => {
    const pa = shkrimi.replace(LLOJI, '');
    const prapa = i > serbisht.length && !krejt ? 0.5 : 0;
    return [[shkrimi, prapa], ...(pa === shkrimi ? [] : [[pa, prapa + 0.25]])].flatMap(([x, n]) => [
      { s: celesi(x), l: celesiIVendit(x), prapa: n, shkrimi },
      ...(krejt ? [] : komunat.map((k) => ({ s: celesi(`${x} ${k}`), l: celesiIVendit(`${x} ${k}`), prapa: n + 0.6, shkrimi, meKomune: true }))),
    ]);
  });
}

/**
 * Lista ku kërkohet. `fjalori`: { komunat, vendet, lagjet, serbisht? } nga data/, dhe { rruget: { komuna: [emrat] } } nga
 * historia. `serbisht` i ka emrat serbisht të fshatrave, dhe vlen vetëm për kërkimin, jo për lidhjen me njoftimet.
 * `ditet`: ditët e faqes, prej nga vijnë vendet që fjalori nuk i ka. Një hyrje: { emri, komunat, tjera, krejt?, lagje?,
 * vetem?, paNjoftim, ngaNjoftimi? }. `krejt` është komuna vetë, `vetem` është fshati që emrin e ka vetëm një komunë,
 * `paNjoftim` e ka vendi i një komune që njoftimet nuk e përmendin kurrë, dhe `ngaNjoftimi` ai që fjalori nuk e njeh.
 */
export function ndertoIndeksin(fjalori, ditet) {
  const hapat = hapatEIndeksit(fjalori, ditet);
  let hapi = hapat.next();
  while (!hapi.done) hapi = hapat.next();
  return hapi.value;
}

/** E njëjta listë, e ndërtuar me pushime të shkurtra, që telefoni i dobët të mos ngrijë derisa bëhet gati. */
export async function ndertoIndeksinPakNgaPak(fjalori, ditet) {
  const hapat = hapatEIndeksit(fjalori, ditet);
  let hapi = hapat.next();
  for (let nisi = Date.now(); !hapi.done; hapi = hapat.next()) {
    if (Date.now() - nisi < 15) continue;
    await new Promise((vazhdo) => setTimeout(vazhdo));
    nisi = Date.now();
  }
  return hapi.value;
}

/** Hapat e ndërtimit: pas secilit `yield` mund të bëhet pushim. */
function* hapatEIndeksit(fjalori, ditet = []) {
  const { komunat = {}, vendet = {}, lagjet = {}, rruget = {}, serbisht = {} } = fjalori ?? {};
  const radhaEKomunes = Object.keys(komunat);
  const hyrjet = [];
  const shkrimet = new Map();
  const ku = new Map(); // çelësi i vendit: komunat që e kanë
  const njihen = new Set();

  const brendaVendeve = [];

  const shto = (emri, tjera, teKomunat, ndryshe = {}, lista = hyrjet) => {
    const sr = ndryshe.krejt ? [] : teKomunat.flatMap((k) => serbisht[k]?.[emri] ?? []);
    lista.push({
      emri,
      tjera,
      komunat: teKomunat,
      format: format(emri, tjera, sr, teKomunat, ndryshe.krejt),
      fjalet: ` ${[emri, ...sr, ...tjera].map(celesiIVendit).join(' ')} `,
      fjaletEKomunes: ` ${teKomunat.map(celesiIVendit).join(' ')} `,
      rajoni: komunat[teKomunat[0]]?.rajoni,
      paNjoftim: teKomunat.length > 0 && teKomunat.every((k) => komunat[k]?.pa_njoftim),
      radha: (radhaEKomunes.indexOf(teKomunat[0]) + 1 || 99) + (teKomunat.length - 1) / 10,
      ...ndryshe,
    });
  };

  for (const [k, { tjera = [] }] of Object.entries(komunat)) {
    const krejt = [...new Set([...tjera, ...(vendet[k]?.[k] ?? [])])];
    shkrimet.set(k, krejt);
    shto(k, krejt, [k], { krejt: true });
  }
  for (const lista of [vendet, lagjet]) {
    for (const [k, emrat] of Object.entries(lista)) {
      yield;
      for (const [emri, tjera] of Object.entries(emrat)) {
        for (const x of [emri, ...tjera]) {
          ku.set(celesiIVendit(x), new Set([...(ku.get(celesiIVendit(x)) ?? []), k]));
          njihen.add(`${k} ${celesi(x)}`);
        }
        shkrimet.set(emri, [...new Set([...(shkrimet.get(emri) ?? []), ...tjera])]);
        if (emri !== k) shto(emri, tjera, [k], { lagje: lista === lagjet });
      }
    }
  }
  for (const h of hyrjet) h.vetem = !h.krejt && !h.lagje && ku.get(celesiIVendit(h.emri))?.size === 1;
  for (const [k, emrat] of Object.entries(rruget)) {
    yield;
    for (const emri of emrat) {
      for (const x of [emri, emri.replace(RRUGA_E, '')]) njihen.add(`${k} ${celesi(x)}`);
      shto(emri, [], [k]);
    }
  }

  // Emrat e ditëve dalin me komunën e ndërprerjes. "Barilevë te xhamia" gjendet te Barileva, prandaj del vetëm kur
  // shkruhet e plotë.
  const emratEDites = new Set();
  for (const r of ditet.flatMap((d) => d.nderprerjet)) {
    yield;
    for (const emri of r.vendet.map(paPjese)) {
      const k = `${r.komunat.join()} ${celesiIVendit(emri)}`;
      if (emratEDites.has(k) || celesi(emri).length < 3) continue;
      emratEDites.add(k);
      const fjalet = celesi(emri).split(' ');
      const brenda = fjalet.some((e, i) => fjalet.slice(i, i + 4).some((e, n) => r.komunat.some((q) => njihen.has(`${q} ${fjalet.slice(i, i + n + 1).join(' ')}`))));
      shto(emri, [], r.komunat, { ngaNjoftimi: true, ...(!r.komunat.length && { rajoni: r.rajoni }) }, brenda ? brendaVendeve : hyrjet);
    }
  }
  return { hyrjet, brendaVendeve, shkrimet };
}

/**
 * Sa larg është `a` nga fillimi i `b`: shkronja të tepërta, të munguara, të ndryshme ose të ndërruara mes vete. Pjesa pas
 * presjes dhjetore tregon sa mbetet deri te fundi i `b`, që "pozhur" ta japë Pozharin para Pozharanit.
 */
function largesia(a, b, meSeShumti) {
  let dy = [];
  let para = Array.from({ length: b.length + 1 }, (e, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const tani = [i];
    for (let j = 1; j <= b.length; j++) {
      tani[j] = Math.min(para[j] + 1, tani[j - 1] + 1, para[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) tani[j] = Math.min(tani[j], dy[j - 2] + 1);
    }
    if (Math.min(...tani) > meSeShumti) return Infinity;
    [dy, para] = [para, tani];
  }
  const fillimi = Math.min(...para);
  return fillimi > meSeShumti ? Infinity : fillimi + Math.min(para[b.length] - fillimi, 9) / 10;
}

const PARAFJALA = /^(?:n[eë]|nga|tek?)\s+(?=\S)/iu;
const PA_KUPTIM = /^(?:[ie]|te|t|se|s|ne|nga|dhe|lagj\p{L}*|fshat\p{L}*|fsh|rrug\p{L}*|rr?|komun\p{L}*)$/u;

/** Sa mirë i përgjigjet hyrja pyetjes: [n, shkrimi]. Më e vogla del e para, `undefined` do të thotë që nuk i përgjigjet fare. */
function shkalla(h, pyetjet, fjalet) {
  let meEMira;
  const prano = (n, shkrimi) => {
    if (!meEMira || n < meEMira[0]) meEMira = [n, shkrimi];
  };
  for (const [s, l] of pyetjet) {
    for (const f of h.format) {
      if (f.s === s) prano(f.prapa, f.shkrimi);
      else if (f.l === l) prano(1 + f.prapa, f.shkrimi);
      else if (f.s.startsWith(s)) prano((f.s[s.length] === ' ' ? 2 : 2.1) + f.prapa, f.shkrimi);
      else if (f.l.startsWith(l)) prano((f.l[l.length] === ' ' ? 3 : 3.1) + f.prapa, f.shkrimi);
      else if (f.meKomune) continue; // "obiliq" nuk kërkon çdo fshat të Obiliqit
      else if (` ${f.s}`.includes(` ${s}`)) prano(4 + f.prapa, f.shkrimi);
      else if (` ${f.l}`.includes(` ${l}`)) prano(5 + f.prapa, f.shkrimi);
    }
  }
  // "Trimave Prishtinë" dhe "kodrës së trimave": çdo fjalë gjendet te emri ose te komuna. Fjala e plotë vlen më shumë.
  if (!meEMira && fjalet.length > 1 && fjalet.some((f) => h.fjalet.includes(` ${f}`))) {
    const krejt = h.fjalet + h.fjaletEKomunes;
    if (fjalet.every((f) => krejt.includes(` ${f}`))) prano(6 + fjalet.filter((f) => !krejt.includes(` ${f} `)).length / 10, h.emri);
  }
  return meEMira;
}

/**
 * Vendet që i përgjigjen pyetjes, së pari ai që kërkohet. Kur dy janë njësoj të mirë, vlejnë me radhë: komuna para fshatit,
 * rajoni i zgjedhur, `peshaE` (ku rryma ndalet sot) dhe madhësia e komunës. Çdo përgjigje ka edhe `n`, sa mirë përputhet,
 * dhe `shkrimi`, kur u gjet me shkrimin tjetër. Kur asgjë nuk përputhet, dalin emrat e përafërt, me `afer`.
 */
export function kerko(indeksi, pyetja, { rajoni = null, peshaE = () => 0, sa = 12 } = {}) {
  if (!indeksi || !kaKerkim(pyetja)) return [];
  const q = pyetja.trim().replace(PARAFJALA, '');
  const celesat = (format) => [...new Set(format)].filter(kaKerkim).map((x) => [celesi(x), celesiIKerkimit(x)]);
  const fjalet = celesi(q).split(' ').filter((f) => !PA_KUPTIM.test(f)).map(celesiIKerkimit);
  const gjej = (pyetjet, hyrjet = indeksi.hyrjet) =>
    hyrjet.flatMap((h) => {
      const g = shkalla(h, pyetjet, fjalet);
      return g ? [{ h, n: g[0], shkrimi: g[1] }] : [];
    });
  const pyetjet = celesat([q, q.replace(LLOJI, '')]);
  let gjetur = gjej(pyetjet);
  if (!gjetur.length) gjetur = gjej(pyetjet, indeksi.brendaVendeve);
  if (!gjetur.length) gjetur = gjej(celesat([q.replace(/(?:[eëi]n|un)$/iu, '')])); // "Istogun", "Deçanin"
  if (!gjetur.length) {
    for (const [s] of pyetjet) {
      const meSeShumti = s.length > 7 ? 2 : s.length > 3 ? 1 : 0;
      if (!meSeShumti) continue;
      for (const h of indeksi.hyrjet) {
        const larg = (f) => Math.min(...f.s.split(' ').map((e, i, pjeset) => largesia(s, pjeset.slice(i).join(' '), meSeShumti)));
        const [n, shkrimi] = h.format.map((f) => [larg(f), f.shkrimi]).reduce((a, b) => (b[0] < a[0] ? b : a));
        if (n < Infinity) gjetur.push({ h, n: 8 + n, shkrimi, afer: true });
      }
    }
  }
  // "Barilevë Sheshi" nuk është te fjalori, por Barileva po.
  for (let pjeset = q.split(/\s+/).slice(0, -1); !gjetur.length && pjeset.length; pjeset = pjeset.slice(0, -1)) {
    gjetur = gjej(celesat([pjeset.join(' ')])).flatMap((g) => (g.n < 2 ? [{ ...g, afer: true }] : []));
  }
  const radhit = (a, b) =>
    a.n - b.n || !a.h.krejt - !b.h.krejt || (rajoni ? (b.h.rajoni === rajoni) - (a.h.rajoni === rajoni) : 0) || (b.pesha ?? 0) - (a.pesha ?? 0) || a.h.radha - b.h.radha || a.h.emri.length - b.h.emri.length || a.h.emri.localeCompare(b.h.emri, 'sq');
  gjetur = gjetur.sort(radhit).slice(0, 4 * sa);
  for (const g of gjetur) g.pesha = peshaE(g.h);
  return gjetur.sort(radhit).slice(0, sa).map(({ h, n, shkrimi, afer = false }) => ({ ...h, n, afer, shkrimi: shkrimi === h.emri ? null : shkrimi }));
}

const RRUGA_E = /^(?:rr(?:ug\p{L}{1,2})?|magj\p{L}*|bulevard\p{L}*)(?:\.\s*|\s+)(?:(?:[ei]|p[eë]r)\s+)?(?!\s*lagj)/iu;
const MBIEMRI = /^(?:poshtem|eperm|madh|vogel|ri|re|vieter|mesm|mesem|that|\d+)$/;

/**
 * A e përmend `v` vendin e zgjedhur? "Barilevë te xhamia" e përmend Barilevën. Edhe "Stanoc" vetë mund të jetë Stanoci i
 * Poshtëm, kurse "Istog" është qyteti, jo Istogu i Vogël.
 */
export function eKerkuar(v, h) {
  if (h.krejt) return false;
  const emri = paPjese(v);
  const celesat = [celesiIKerkimit(emri), celesiIKerkimit(emri.replace(LLOJI, ''))];
  // Fjala "Lagjja" vetë nuk mund të jetë Lagjja e Re.
  const [pak] = celesat.filter((k) => k !== celesiIVendit('Lagjja') && !h.komunat.some((q) => celesiIKerkimit(q) === k));
  const shkrimet = [h.emri, ...h.tjera];
  // KEDS-i e shkruan "Rr. Agim Ramadani" ndonjëherë edhe pa "Rr.".
  if (RRUGA_E.test(h.emri)) shkrimet.push(h.emri.replace(RRUGA_E, ''));
  return shkrimet.some((x) => {
    const k = celesiIKerkimit(x);
    return celesat.includes(k) || ` ${celesi(v)} `.includes(` ${celesi(x)} `) || (!!pak && k.startsWith(`${pak} `) && MBIEMRI.test(k.slice(pak.length + 1)));
  });
}

/**
 * A i takon ndërprerja vendit të zgjedhur? Kur komuna e saj nuk dihet, ose kur emrin e ka vetëm ky vend, mjafton emri: më
 * mirë një rresht më shumë se një ndërprerje e fshehur.
 */
export function iTakon(r, h) {
  if (h.krejt) return r.komunat.length ? r.komunat.includes(h.emri) : [r.rajoni, stacioniI(r) ?? ''].some((q) => celesiIVendit(q).startsWith(celesiIVendit(h.emri)));
  if (h.vetem && r.vendet.some((v) => paPjese(v) === h.emri)) return true;
  return (!r.komunat.length || !h.komunat.length || r.komunat.some((k) => h.komunat.includes(k))) && r.vendet.some((v) => eKerkuar(v, h));
}

/**
 * A është `v` me siguri vendi ose një pjesë e tij? Nga kjo dalin ditët dhe orët e historisë, prandaj ngjashmëria nuk
 * mjafton: "Rruga e Talinocit" është rrugë e Ferizajt, jo fshati, dhe "Qendra Tregtare" nuk është qendra e qytetit.
 */
export function eVendit(v, h) {
  if (!eKerkuar(v, h)) return false;
  const shkrimet = [h.emri, ...h.tjera].map(celesiIKerkimit);
  if (h.emri === 'Qendra') return shkrimet.includes(celesiIKerkimit(paPjese(v).replace(LLOJI, '')));
  const rruga = v.replace(RRUGA_E, '');
  if (rruga === v || h.lagje || RRUGA_E.test(h.emri)) return true;
  return !shkrimet.some((k) => `${celesiIKerkimit(rruga)} `.startsWith(`${k} `));
}

/** A numërohet ndërprerja te historia e vendit? Kur njoftimi nuk e tregon komunën, nuk numërohet. */
export const iNumerohet = (r, h) => r.komunat.some((k) => h.komunat.includes(k)) && r.vendet.some((v) => eVendit(v, h));

/** Emri i plotë i vendit ka vetëm një pjesë të tij: "Barilevë te xhamia", "Dardania 2", "Arbëria (një pjesë)". */
export function ePjesshem(v, h) {
  const celesat = [celesiIKerkimit(v), celesiIKerkimit(v.replace(LLOJI, ''))];
  return v !== paPjese(v) || ![h.emri, ...h.tjera].some((x) => celesat.some((k) => `${celesiIKerkimit(x)} `.startsWith(`${k} `)));
}

/** Teksti i lirë kërkohet nga fillimi i çdo fjale. Me shkrimet e tjera, kush kërkon "Laplje Selo" e gjen Llapllasellën. */
export const pershtatet = (v, kerkimi, indeksi) =>
  [v, ...(indeksi?.shkrimet.get(paPjese(v)) ?? [])].some((x) => ` ${celesi(x)}`.includes(` ${trungu(kerkimi)}`) || ` ${celesiIKerkimit(x)}`.includes(` ${celesiIKerkimit(kerkimi)}`));

/** Kur komuna nuk dihet, vlejnë rajoni dhe stacioni. */
function eKomunes(r, kerkimi, indeksi) {
  const k = celesiIKerkimit(kerkimi);
  const emrat = r.komunat.length ? r.komunat : [r.rajoni, stacioniI(r) ?? ''];
  return k.length > 2 && emrat.some((q) => [q, ...(indeksi?.shkrimet.get(q) ?? [])].some((x) => celesiIVendit(x).startsWith(k)));
}

/** Ndërprerjet e rajonit të zgjedhur, ose ato që e kanë vendin a komunën e shkruar. */
export function filtro(lista, rajoni, kerkimi = '', indeksi = null) {
  if (!kaKerkim(kerkimi)) return rajoni ? lista.filter((r) => r.rajoni === rajoni) : lista;
  // Kush kërkon fshatin nuk duhet ta dijë nën cilin rajon e vë KEDS-i, prandaj kërkohet gjithkund.
  return lista.filter((r) => r.vendet.some((v) => pershtatet(v, kerkimi, indeksi)) || eKomunes(r, kerkimi, indeksi));
}

export const perLink = (t) => t.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '');

/** Pjesa e linkut pas #: "peje/dardania" për një vend, "komuna/peje" për krejt komunën. */
export const adresa = (h) => `${h.krejt ? 'komuna' : perLink(h.komunat[0] ?? '')}/${perLink(h.emri)}`;

/** Vendi i një linku. Kur emri i tij ndreqet te fjalori, vlen edhe linku i vjetër, sepse shkrimi i mëparshëm mbetet aty. */
export function ngaAdresa(indeksi, a) {
  const [ku, emri] = a.split('/').map(celesi);
  if (!emri || !indeksi) return null;
  const tijat = indeksi.hyrjet.filter((h) => (h.krejt ? 'komuna' : celesi(h.komunat[0] ?? '')) === ku);
  return tijat.find((h) => celesi(h.emri) === emri) ?? tijat.find((h) => h.tjera.some((x) => celesi(x) === emri)) ?? null;
}

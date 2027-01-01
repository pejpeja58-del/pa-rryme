// E ndan njoftimin e një dite dhe një rajoni në blloqe: çdo bllok është një ndërprerje, nga stacioni te arsyeja.

const SHENJAT = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  euml: 'ë', Euml: 'Ë', ccedil: 'ç', Ccedil: 'Ç', ouml: 'ö', Ouml: 'Ö', uuml: 'ü', Uuml: 'Ü',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bdquo: '„',
  bull: '•', sup2: '²', frac14: '¼', frac12: '½', hellip: '…',
};

const shenja = (e, emri) => {
  if (emri[0] !== '#') return SHENJAT[emri] ?? e;
  return String.fromCodePoint(/^#x/i.test(emri) ? parseInt(emri.slice(2), 16) : Number(emri.slice(1)));
};

// Njoftimet e shkruara pa rreshta: këtu nis një stacion i ri në mes të tekstit.
const STACIONI_BRENDA = new RegExp(
  [
    String.raw`(?<![Nn]ga )(?:\d{1,2}\.\s*)?Nga\s+(?:TS|NS)\b`,
    String.raw`\b\d{1,2}\.\s*(?:Nga\s+\d{2,3}\s*\/|Stabilimenti\b)`,
    String.raw`(?<=\.\s)(?:TS|NS)\s*(?:220|110|35)\s*\/[^.:]{3,45}?\bNga dalja`,
  ].join('|'),
  'g',
);
const PJESET = /(?=Vend(?:et|i|e)\b[^:,.]{0,14}:)|(?=Arsy\w*\s*:)/g;
const ME_TE_VOGEL = /^(?:vend(?=(?:et|i|e)\b[^:,.]{0,14}:)|arsy(?=\w*\s*:))/;

/** HTML-ja si rreshta teksti. "Vendet:", "Arsyeja:" dhe "Nga TS" nisin gjithmonë rresht të ri. */
export function rreshtat(html) {
  return html
    .replace(/\s+/g, ' ')
    .replace(/<br\s*\/?>|<hr\s*\/?>|<\/(?:p|li|div|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#?\w+);/g, shenja)
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .split('\n')
    .flatMap((r) => r.split(PJESET))
    .flatMap((r) => (/^\s*Arsy\w*\s*:?\s*\S/.test(r) || !/^\s*Arsy/.test(r) ? r.replace(STACIONI_BRENDA, '\n$&').split('\n') : [r]))
    .map((r) => r.replace(/\s+/g, ' ').trim().replace(ME_TE_VOGEL, (x) => x[0].toUpperCase() + x.slice(1)))
    .filter(Boolean);
}

const NUMRI = /^(?:\d{1,2}\s*[.)]\s*)+/;
const VETEM_SHENJA = /^[\W\d_]*$/;
const RAJONI = /^(?:Prishtin[aë]|Pej[aë]|Prizreni?|Ferizaji?|Mitrovic[aë]?|Gjakov[aë]|Gjilani?)$/;

// "Nga TS 110/10 kV", "Në NS 35/10[kV]", "Stabilimenti 10 kV", por jo "TS 10/0.4 kV", që është trafostacion.
const TRAFO = /^(?:\S+\s+)??(?:TS|NS)\s*(?:10|20|35)\s*(?:\([\d\s]+\)\s*)?(?:\[?kV\]?\s*)?\/\s*0?\s*[.,]?\s*4/;
const STACIONI = new RegExp(
  [
    String.raw`^(?:(?:N ?ga|N[eë]|Ng)\s*)+(?:T?[TN]S\b|[Ss]tabil)`,
    String.raw`^(?:N ?ga|N[eë])\s[^:,]{0,30}?(?:220|110|35)\s*\/`,
    String.raw`^(?:TS|NS)\b[^:,]{0,30}?\b(?:220|110|35)\s*[\/k\[]`,
    String.raw`^(?:TS|NS)\s*10\s*\[?kV`,
    String.raw`^Stabil`,
  ].join('|'),
);
const HAPESI = /^(?:N ?ga|N[eë])\s+(?:dalj|LP|linj)|^Dalj|^(?:TS|NS|TSSH|NSSH)\b|^L\.?P\.?\s*\d|^TR\s?\d|^Furnizuesi|^Do të ndër|^Degëzimi/i;
const ANGLISHT = /^(?:ENGLISH\b|English version|From (?:TS|NS)\b|The following\b|Works (?:by|on)\b|Locations?:|Reason:)/i;
// Disa njoftime përsëriten në anglisht, kurse ndonjë ndërprerje del vetëm aty. Me këto fjalë blloku anglisht
// lexohet si të tjerët. Arsyeja mbetet ashtu si është shkruar.
const NGA_ANGLISHTJA = [
  [/^Works\b.*\bthird\b.*/i, 'Punime nga pala e tretë'],
  [/^Works\b.*\b(?:invest|project).*/i, 'Punime në projekte investive'],
  [/^From (?=(?:TS|NS)\b)/i, 'Nga '],
  [/,?\s*(?:the following )?will be (?:switched off|disconnected)/gi, ' do të ndërprehet'],
  [/\b(\d{2}\s*\[?kV\]?)\s+feeder\b/gi, 'Dalja $1'],
  [/,?\s*(\(?)\bcode\b/gi, ' $1kodi'],
  [/\bfrom (?=\d{1,2}[:.]\d{2})/gi, 'nga ora '],
  [/(?<=\d) to (?=\d{1,2}[:.]\d{2})/gi, ' deri në ora '],
  [/\bLocations?:/gi, 'Vendet:'],
  [/\bReason:/gi, 'Arsyeja:'],
  [/([:,]\s*)([^:,\s][^:,]*?) Street\b/g, '$1Rr. $2'],
  [/\(Businesses\)/gi, '(Bizneset)'],
];
const SHTESE = /^Shtes[eë]\W*$/i;
// "Vërejtje! Dalja ka BRRE" është shënim për centralet, jo pjesë e ndërprerjes. Kur BRRE del vetëm në fund të një
// rreshti tjetër, rreshti duhet: "Vendet: Alfa, Beta si dhe BRRE Filani".
export const VEREJTJE = /^\W*(?:V[ëe]?rejtje|BRRE\b)|^(?!\W*(?:Vend|Arsy|Nga|N[ëe])\b).*\bka\s+BRRE/i;
const ORARI = /\d{1,2}[:.]\d{2}\s*(?:deri|-|–)/;

/** Lloji i punimeve sipas titullit, ose null kur rreshti nuk është titull. */
export function llojiITitullit(rreshti) {
  const t = rreshti.replace(/^[\W\d]+/, '').toLowerCase();
  if (t.length > 90 || !/^(?:njoftime\b|punimet?\b)/.test(t)) return null;
  if (!/(?:t[eë] domosdoshme|nga pal[aeë]|nga kostt|(?:n[eë]|me|sipas) projekte)/.test(t)) return null;
  if (/\btret/.test(t)) return 'pala_e_trete';
  if (/kostt/.test(t)) return 'kostt';
  if (/projekt/.test(t)) return 'investimi';
  return /siguri/.test(t) ? 'siguria' : null;
}

const eshteStacion = (rreshti) => STACIONI.test(rreshti) && !TRAFO.test(rreshti);

function neBlloqe(rreshtat) {
  const blloqet = [];
  let lloji = null;
  let blloku = null;
  let stacioniIFundit = null;

  for (const origjinali of rreshtat) {
    if (VETEM_SHENJA.test(origjinali)) continue;
    const rreshti = origjinali.replace(NUMRI, '');
    const titulli = llojiITitullit(rreshti);
    const stacion = eshteStacion(rreshti);

    if (titulli) {
      lloji = titulli;
      blloku = null;
      continue;
    }
    const mbyllur = blloku?.arsyeja;
    if ((RAJONI.test(rreshti) || SHTESE.test(rreshti)) && (!blloku || mbyllur)) continue;

    const iPari = !blloku;
    const pasArsyes = mbyllur && !VEREJTJE.test(rreshti) && (stacion || HAPESI.test(rreshti));
    const paArsye = blloku && !mbyllur && stacion && (blloku.vendet || (blloku.stacion && blloku.orari));
    if (iPari || pasArsyes || paArsye) {
      blloku = { lloji, rreshtat: [], stacion: false, orari: false, vendet: false, arsyeja: false };
      blloqet.push(blloku);
      if (!stacion) blloku.stacioni = stacioniIFundit;
    }
    if (stacion) {
      blloku.stacion = true;
      stacioniIFundit = rreshti;
    }
    if (ORARI.test(rreshti)) blloku.orari = true;
    if (/^Vend/.test(rreshti)) blloku.vendet = true;
    if (/^Arsy/.test(rreshti)) blloku.arsyeja = true;
    blloku.rreshtat.push(pasArsyes || stacion ? rreshti : origjinali);
  }
  return blloqet.map(({ lloji, stacioni = null, rreshtat }) => ({ lloji, stacioni, rreshtat }));
}

/** Kodet e daljeve. Te trafostacioni janë tetë shifrat e para. */
const kodet = (rreshtat) => (rreshtat.join('\n').match(/(?<!\d)(?:\d{8}|\d{11})(?!\d)/g) ?? []).map((k) => k.slice(0, 8));

/**
 * Kthen blloqet sipas radhës: { lloji, stacioni, rreshtat }.
 * `stacioni` ka vlerë vetëm kur blloku nuk e përmend vetë stacionin dhe e merr nga blloku para tij.
 */
export function ndaj(html) {
  const shqip = [];
  const anglisht = [];
  let pjesa = shqip;
  for (const origjinali of rreshtat(html)) {
    const rreshti = origjinali.replace(NUMRI, '');
    if (ANGLISHT.test(rreshti)) pjesa = anglisht;
    else if (llojiITitullit(rreshti) || eshteStacion(rreshti)) pjesa = shqip;
    pjesa.push(pjesa === anglisht ? rreshti : origjinali);
    // titulli shqip vlen edhe për bllokun anglisht që e pason
    if (pjesa === shqip && llojiITitullit(rreshti)) anglisht.push(rreshti);
  }
  // Nga pjesa në anglisht merret vetëm blloku me kode që teksti shqip nuk i ka fare. Pa kod nuk dihet a është përsëritje.
  const teNjohur = new Set(kodet(shqip));
  const neShqip = anglisht.flatMap((r) => NGA_ANGLISHTJA.reduce((t, [para, pas]) => t.replace(para, pas), r).split(PJESET)).map((r) => r.trim());
  const teRi = neBlloqe(neShqip).filter((b) => {
    const k = kodet(b.rreshtat);
    return k.length && k.every((kodi) => !teNjohur.has(kodi));
  });
  return [...neBlloqe(shqip), ...teRi];
}

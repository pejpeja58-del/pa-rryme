// I ndan vendet nga gjithçka tjetër te lista "Vendet:". Skripti nuk e dallon vetë emrin e një rruge nga emri
// i një njeriu, prandaj publikohet vetëm ajo që është qartë vend ose që e ka miratuar dikush.

const MUAJT = 'janar|shkurt|mars|prill|maj|qershor|korrik|gusht|shtator|tetor|n[eë]ntor|dhjetor';
const DATE = new RegExp(`^\\d{1,2}\\.?\\s*(?:${MUAJT})`, 'i');
const GRUPI = /^\W*(?:(?:si )?dhe\s+)?(fshatrat?|rrug[eë]t?|lagjet?|afarist[eë]|bizneset)\s*:?\s+(?=\S)/i;
const RRUGA = /^(?:rr\b|rrug[aeë]|bulevardi|blv\b|bul\.|sheshi\b|magj|autostrad)/i;
const VEND = /^(?:fsh\b|fshati?\b|lagj|l\.\s|mahall|m[eë]hall|zona\b|kodra\b|qendra\b|te\s+(?:xhami|shkoll|ur[ae]|vorre|varre|zabel|kish|komun|spital|livadh|lumi))/i;
const SHOQERI = /\b(?:sh\.?\s?p\.?\s?k|n\.?\s?t\.?\s?p|n\.?\s?sh\.?\s?t?|n\.?\s?p\.?\s?t|d\.?o\.?o|l\.?l\.?c|sh\.?a)\b/i;
const FIRME = /(?<![\wçëÇË])(?!UÇK|UCK)[A-ZÇË]{3,}(?![\wçëÇË])|["“”&]|\s(?:në|ne)\s|(?:[Pp]etrol|[Hh]otel|[Rr]estora|[Mm]arket|[Bb]iznes|[Ff]abrik|[Pp]omp|[Oo]bjekt|[Cc]ompany|[Gg]roup|[Cc]onstr|[Aa]utomobil)/;
const JO_VEND = /\d(?:[\s/-]?\d){6}|^(?:[TN]\.?S\.?H?\b|TSSH|NSSH|TR\b|trafo|LP\b|privat|biznes|konsumator)|konsumator[eë]? (?:komercial|buxhet|afarist)|\d{5}|^\d*$/i;
const ADRESA = /[\s,-]*\b(?:hyr(?:ja)?\b|kati\b|banesa nr|kom\.?\s?ban|nr\.?\s*\d|p\.?\s?n\.?$|[LB]-\d|OB-).*$/i;
const MBETJE = /^(?:(?:nj[eë] )?pjes[eë]\s+(?:e|t[eë])\s+(?:rr|fsh|rrug\w*|fshat\w*)|rr|fsh|rrug[aeë]\w?|fshat\w*|e re|nj[eë] pjes[eë]|dhe)$/i;
const LIDHEZE = /\b(?:i|e|të|te|se|së|në|ne|dhe|a|afër|mbi|prapa|ndërmjet)\b/i;

const pastro = (t) => t.replace(/\s+/g, ' ').replace(/^[\s.,;:–-]+|[\s.,;:–-]+$/g, '').trim();
export const celesi = (v) => pastro(v).toLowerCase();

/** E heq numrin rendor të rrugës dhe numrin e shtëpisë: "156. Rr. Sali Nivica 12" bëhet "Rr. Sali Nivica". */
export function paNumra(hyrja) {
  let v = pastro(hyrja.replace(/\(\s*\d+\s*konsumator\w*[^)]*\)?/gi, ' '));
  let rruge = RRUGA.test(v);
  if (!DATE.test(v)) {
    const m = /^(\d+[A-Za-z]?)(\s*[.)]+\s*|\s+)(?=\S)/.exec(v);
    if (m && (/[.)]/.test(m[2]) || m[1].length > 2 || /^[A-ZÇË]\./.test(v.slice(m[0].length)))) {
      v = v.slice(m[0].length);
      rruge ||= m[1].length > 1;
    }
  }
  v = pastro(v.replace(ADRESA, '').replace(/[\s,–-]*(?:\bdisa\s+|\b\d+\s*)?konsumator.*$/i, ''));
  const fund = /^(.*\D)[\s/]+(\d{1,4})\s*[A-Za-z]?(?:\/\w+)?$/.exec(v);
  if (fund && !/brigad|uçk|kosova/i.test(fund[1]) && (rruge || Number(fund[2]) > 9)) v = pastro(fund[1]);
  return { v, rruge };
}

/** "Likovcë dhe Murgë" janë dy vende, por "Fehmi dhe Xhevë Lladrovci" është një rrugë. */
function ndajDhe(p) {
  const m = /^(.*?\S)\s+(?:si\s+)?dhe\s+(?=[A-ZÇË]|\d{2,3}\.?\s|rrug|fshat|lagj|nj[eë] pjes)(.*)$/.exec(p);
  if (!m || (m[1].split('(').length !== m[1].split(')').length)) return [p];
  if (!/\s/.test(m[1]) && /^[A-ZÇË][\wçëÇË]+ [A-ZÇË][\wçëÇË]+$/.test(m[2])) return [p];
  return [m[1], ...ndajDhe(m[2])];
}

/** Hyrjet e listës me grupin e tyre ("rrugët", "fshatrat"), të ndara me presje jashtë kllapave. */
function hyrjet(teksti) {
  const out = [];
  let grupi = null;
  // pika ndan vetëm pas një fjale të plotë, jo pas "rr." ose "Magj."
  const pjeset = teksti.split(/[,;](?![^(]*\))|(?<=[a-zëç]{4})(?<!magj)\.\s+(?=[A-ZÇË])|\.\s*(?=fshatrat)/i).flatMap(ndajDhe);
  for (let p of pjeset) {
    let m;
    while ((m = GRUPI.exec(p))) {
      grupi = m[1].toLowerCase().slice(0, 3);
      p = p.slice(m[0].length);
    }
    if (pastro(p)) out.push({ papunuar: pastro(p), grupi });
  }
  return out;
}

/** Dy fjalë radhazi me shkronjë të madhe mund të jenë emër e mbiemër. */
export const dyEmra = (t) => /(?<![\wçëÇË])[A-ZÇË][a-zA-ZçëÇË]+\.?\s+[A-ZÇË][a-zA-ZçëÇË]{2,}/.test(t);

const iQarte = (v, rruge) => {
  // firmat nuk janë rrugë, as kur dalin në fund të listës "Rrugët:"
  if (SHOQERI.test(v) || (rruge && !RRUGA.test(v) && FIRME.test(v))) return false;
  const [, bisht = ''] = /(?:\bte\b|\bafër\b|\btek\b|\(|")(.*)$/i.exec(v) ?? [];
  if (rruge || RRUGA.test(v) || VEND.test(v)) return !dyEmra(bisht);
  if (DATE.test(v)) return true;
  return !dyEmra(v) && (!/[\s-]/.test(v) || LIDHEZE.test(v) || /^[\wçëÇË]+\s*-?\s*(?:\d{1,2}|[IVX]+)$/.test(v));
};

const paPjesen = (v) => celesi(v.replace(/\(.*?\)/g, ' ').replace(/^(?:rr\w*\.?\s*:?)\s*/i, ''));

/** Emrat që në rajonin e tyre dalin diku me "Rr.", me numër rruge ose nën "Rrugët:". */
export function rrugetNga(rreshtat) {
  return hyrjet(rreshtat.join(', '))
    .filter((h) => !JO_VEND.test(h.papunuar))
    .map((h) => ({ ...paNumra(h.papunuar), grupi: h.grupi }))
    .filter(({ v, rruge, grupi }) => (rruge || grupi === 'rru') && iQarte(v, true))
    .map(({ v }) => paPjesen(v))
    .filter((v) => v.length > 2);
}

/**
 * `vendimet` mbahen te arkivi privat, sepse përmbajnë edhe emra që nuk publikohen:
 *   rruget    Set me emrat e rrugëve të rajonit
 *   miratuar  Set me vendet që i ka parë dikush
 *   ndreqje   Map nga hyrja e papërpunuar te vendi i pastër, ose te null kur hiqet
 */
export function ndajVendet(rreshtat, { rruget = new Set(), miratuar = new Set(), ndreqje = new Map() } = {}) {
  const vendet = [];
  const pritje = [];
  let pasPrivat = false;
  for (const { papunuar, grupi } of hyrjet(rreshtat.join(', '))) {
    const k = celesi(papunuar);
    const privat = pasPrivat;
    pasPrivat = /^T\.?S[\s.-]*privat$/i.test(papunuar);
    if (ndreqje.has(k)) {
      if (ndreqje.get(k)) vendet.push(ndreqje.get(k));
      continue;
    }
    if (JO_VEND.test(papunuar)) continue;
    const { v, rruge } = paNumra(papunuar);
    if (v.length < 2 || JO_VEND.test(v) || MBETJE.test(v)) continue;
    if (miratuar.has(celesi(v)) || (!privat && rruget.has(paPjesen(v))) || (!privat && iQarte(v, rruge || grupi === 'rru'))) vendet.push(v);
    else pritje.push(v);
  }
  return { vendet: [...new Set(vendet)], pritje: [...new Set(pritje)] };
}

const FJALE_TEKNIKE = new Set(
  `ts ns tss lp tr tsb xhe zt pee ssh seg lot hc sh dhe ura stac zona industriale industrial stacioni stacionin trafo hekurudhor hekurudhe hekurudhë qendra qendrës shkolla fillore
  fakulteti filozofik elektroteknik kabllovik fushë fushe kosova kosovë kosove fabrika ujit mbrojtjes mbrotjes rele projekte projekti projektin projektit investive investiv feeder mirëmbajtje mirembajtje
  preventive intervenim pastrim pastrimi pjesa montimi demontimi dislokimi vendosja përforcimi zgjidhjes zgjidhjen teknike teknik pëlqimit pelqimit pëlqimin pëlqimi elektroenergjetik elektro energjetik
  energjetike magjistralen hyrje hyrjes dalje leje transformatorit transformatorët toroidal matës pranimeve pranimit stabilimentin stabilimenti sistemi sistem dalja daljen drejtimi degzimi degëzimi
  grupit komuna komunës radio hotel petrol petroll petrolli petrolit petroli grand store holding group invest company shpk xhamia xhamija kulla mulliri pompa pompat banesat varrezat mbrapa kampi
  kampin dogana doganor terminali miniera kompleksi banesor fshati fshatrat shtëpia bizneset ndërtesa ujësjellësi ndarës ndars linjor sportive normale normalja radial urgjente sociale sigurimi`.split(/\s+/),
);

// Lejohen vetëm kodet e rrjetit: 8 shifra për daljen, 11 për trafostacionin. Çdo numër tjetër i gjatë
// mund të jetë shifër konsumatori ose telefon, prandaj hiqet pa pyetur.
const NUMER_I_GJATE = /(?<![\d.])\+?\d(?:[\s/-]?\d){6,}(?![\d.]*\d)/g;
const SHIFRA_KONSUMATORI = /\b(?:D[A-Z]{2}|shif[eë]r\w*)\s*[-:–]?\s*(?:D[A-Z]{2}\s*[-–]?\s*)?\d[\d\s/-]{3,}\d/g;
const kodRrjeti = (n) => /^(?:\d{8}|\d{11})$/.test(n) && n[0] !== '0';

export const paShifra = (teksti) => teksti.replace(SHIFRA_KONSUMATORI, '[…]').replace(NUMER_I_GJATE, (n) => (kodRrjeti(n.trim()) ? n : '[…]'));

/**
 * Te emri i daljes dhe te arsyeja, emrat e mundshëm të njerëzve mbulohen me "[…]" derisa t'i miratojë dikush.
 */
export function mbuloEmrat(teksti, { rruget = new Set(), miratuar = new Set() } = {}) {
  const pritje = [];
  if (!teksti) return { teksti, pritje };
  const fjala = String.raw`[A-ZÇË][a-zA-ZçëÇË]+\.?`;
  const i_pastruar = paShifra(teksti).replace(new RegExp(String.raw`(?<![\wçëÇË])${fjala}(?:\s+${fjala})+`, 'g'), (vargu) => {
    const fjalet = vargu.split(/\s+/);
    const teknike = (f) => f.length < 3 || FJALE_TEKNIKE.has(f.toLowerCase().replace(/\.$/, '')) || /^[IVX]+$/.test(f);
    const a = fjalet.findIndex((f) => !teknike(f));
    const b = fjalet.findLastIndex((f) => !teknike(f));
    if (b <= a) return vargu;
    const emri = fjalet.slice(a, b + 1).join(' ');
    if (rruget.has(celesi(emri)) || miratuar.has(celesi(emri))) return vargu;
    pritje.push(emri);
    return [...fjalet.slice(0, a), '[…]', ...fjalet.slice(b + 1)].join(' ');
  });
  return { teksti: i_pastruar, pritje };
}

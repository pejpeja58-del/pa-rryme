// I ndan vendet nga gjithçka tjetër te lista "Vendet:". Skripti nuk e dallon vetë emrin e një rruge nga emri
// i një njeriu, prandaj publikohet vetëm ajo që është qartë vend ose që e ka miratuar dikush.

import { eshteVend, njihet } from './fjalori.js';

const MUAJT = 'janar|shkurt|mars|prill|maj|qershor|korrik|gusht|shtator|tetor|n[eë]n[td]or|dhjetor';
const DATE = new RegExp(`^\\d{1,2}\\.?\\s*(?:${MUAJT})`, 'i');
const GRUPI = /^\W*(?:(?:si )?dhe\s+)?(fshatrat?|rrug[eë]t?|lagjet?(?!\s+e\s+re\b)|afarist[eë]|bizneset)\s*(:?)\s+(?=\S)/i;
const RRUGA = /^(?:rr\b|rrug[aeë]|bulevardi|blv\b|bul\.|sheshi\b|magj|autostrad)/i;
const VEND = /^(?:f\.?\s?sh\b|fshati\w*|qyteti\w*|lagj|l\.\s?e\s|mahall|m[eë]hall|zona\b|kodra\b|qendra\b|te\s+(?:xhami|shkoll|ur[ae]|vorre|varre|zabel|kish|komun|spital|livadh|lumi))/i;
const SHOQERI = /\b(?:sh\.?\s?p\.?\s?k|n\.?\s?t\.?\s?p|n\.?\s?sh\.?\s?t?|n\.?\s?p\.?\s?t|d\.?o\.?o|l\.?l\.?c|sh\.?a)\b/i;
const FIRME_E_SHKURTER = /\b(?:com|co|[ck]omm?er[csç]\w*|[ck]ompan\w*|transport|trade|gro?up\w*|ets|stars|graf|bnt)\b/i;
const NDERTUES = /\b(?:constr|konstr|group|grup|trade|company|plaza)/i;
const QYTET = /^(?:prishtin|prizren|pej|gjakov|gjilan|feriza|mitrovic)/i;
const LAGJE = /^(?:[A-ZÇË]?[a-zçë]+(?:aj|ajt|[eë]t|at)|[IVX]+|\d{1,2})$/;
const FIRME = /(?<![\wçëÇË])(?!UÇK|UCK)[A-ZÇË]{3,}(?![\wçëÇË])|["“”&]|\s(?:në|ne)\s|(?:[Pp]etrol|[Hh]otel|[Rr]estora|[Mm]arket|[Bb]iznes|[Ff]abrik|[Pp]omp|[Oo]bjekt|[Cc]ompany|[Gg]roup|[Cc]onstr|[Aa]utomobil)/;
const JO_VEND = /\d(?:[\s/-]?\d){6}|^(?:[TN]\.?S\.?H?\b|TSB|TSSH|NSSH|TR\b|trafo|LP\b|privat|biznes|konsumator|lidhja rezerv|projekte? invest|pa tension|arsyeja|n[eë] hyrje$|hy(?:r(?:ja)?)?\b|nr\b|nr\.?\d|obj?\b|kat\b|lok\b|ll\b|bll\b)|konsumator[eë]? (?:komercial|buxhet|afarist)|\d{5}|^\d*$|^[IVX]+$|\bBRRE\b|\b(?:fl|fk|prij)\.\s?\d|^(?:SU|BL|bl\.?|lok\.?)?[\s/-]*[A-Z]?\s?-?\d+(?:[/-]\w+)*$/i;
// Hyrja, blloku, kati, lokali dhe numri i shtëpisë: "Rr. Filan Fisteku obj. 1-Lok-4" mbetet "Rr. Filan Fisteku".
const COPEZ = String.raw`(?:[a-z]\d?|\d{1,3}|[ivx]{1,4})(?:\s*-\s*|\s+)`;
const NJESIA = new RegExp(
  [
    String.raw`[\s,(–-]*(?<!brigada\s)(?<![\wçë])(?:${COPEZ}){0,3}(?:obj?(?:ekt?i?)?|bll?(?:oku)?|hy(?:r(?:ja)?)?|kat(?:i)?|(?<!\.)k|lok(?:ali?)?|ll|llam(?:ella)?|lam|nr|banesa|stand)\b[\s./-]*(?=\d|[a-z](?![a-zçë])|[ivx]+(?![a-zçë])|[a-z]\d|urban|$).*$`,
    String.raw`[\s,(–-]+kom\.?\s?ban.*$|\s+p\.?\s?n\.?$`,
    String.raw`[\s,(–-]+\d*[a-z]?\/\s?\w+(?:[\s./-].*)?$`,
  ].join('|'),
  'i',
);
// "C-12", "A3", "L-A", "1-I", "-76" në fund të emrit
const KODI_I_NDERTESES = /[\s,(–-]+(?:[A-Z]{1,2}[.-]?\d+[A-Za-z]?|[A-Z\d]{1,2}\s*-\s*[A-Z\d]{1,2}|\d+\s*-\s*[IVX]+)(?:[\s./-]+[A-Za-z\d]{1,4})*$|\s*-\s*\d{2,3}$/;
const MAGJISTRALE = /magj|autostr/i;
const MBETJE = /^(?:(?:nj[eë] )?pjes[eë]\s+(?:e|t[eë])\s+(?:rr|fsh|rrug\w*|fshat\w*)|rr|fsh|rrug[aeë]\w?|fshat\w*|lagj\w{0,2}|e re|nj[eë] pjes[eë]|dhe|si|nga|n[eë]|prof|dr)$/i;
// "Filan (një pjesë)", "Filan- një pjesë" dhe "një pjesë e rr. Filan": pjesa nuk e ndërron emrin e vendit.
const PJESE_NE_FUND = /(?:\s*[-–,]?\s*\b(?:nga|n[eë]))?\s*[-–,]?\s*\(?\s*(?:nj[eë]\s?pjes[eë]|pjes[eë]risht)\s*\)?$/i;
const PJESE_NE_FILLIM = /^(?:(?:nj[eë] )?pjes[eë]\s+(?:e|t[eë])|p[eë]rgjat[eë]|e(?=\s+rr))\s+(?=\S)/i;
// Ndërtesat publike njihen nga fjala e parë, prandaj nuk ngatërrohen me emra njerëzish.
const PUBLIKE = /^(?:(?:ish[\s-]*)?(?:fakultet|universitet|ministri|kuvendi|komuna|ambasad|institut|bibliotek|stadium|stadion|gjimnaz|shkoll[ae]|xhami|kish[ae]|teqe|burgu?|spital|ambulanc|qkmf|qmf|policia|stacioni|aeroport|parku|sheshi|varrezat|vorret|k?fori?\b|fsk\b|tmk\b|unmik|osbe|dogana|posta\b|muzeu|teatri|kazerm|shtëpia e (?:shëndetit|kulturës|pleqve))|4 llullat|katër llullat)/i;
const PIKA = /^(?:shkoll\w*|xhami\w*|kish\w*|kull[ae]?\w{0,2}|ur[ae]\w{0,2}|vorret|varrezat|hyrje|qend[eë]r|policia|ambulanc\w*|pompat?|miniera|stacioni|tregu|bazeni|livadhet|lumi|periferi|magjistralja|udhëkryqi|n[eë]nkalim\w*)$/i;
// "Kodra e Madhe" dhe "Kroji I Bardhë" e kanë nyjën në mes. Te "A. Filani" dhe "Filan A Fisteku" shkronja është inicial.
const LIDHEZE = /(?<![\p{L}\d])(?:[iea]|[Tt]e|TE|[Ss]e|[Nn]e|[Dd]he|DHE|[Aa]fër|[Mm]bi|[Pp]rapa|[Nn]dërmjet|[IE](?=\s+(?:[Rr][Ii]|\p{L}*[^iauojIAUOJ\P{L}])(?!\p{L})))(?![\p{L}\d.])/u;
// "B. Filani" dhe "M.Filani" mund të jenë njerëz.
const INICIALI = /^(?:\p{L}{1,2}\.\s*)+\p{L}{3,}/u;

const pastro = (t) => t.replace(/(?<=[a-zçë]{2})(?=[A-ZÇË][a-zçë]{2})/g, ' ').replace(/\s+/g, ' ').replace(/^[\s.,;:–-]+|[\s.,;:–-]+$/g, '').trim();
export const celesi = (v) => pastro(v).toLowerCase();

/** E heq numrin rendor të rrugës dhe numrin e shtëpisë: "156. Rr. Sali Nivica 12" bëhet "Rr. Sali Nivica". */
export function paNumra(hyrja) {
  let v = pastro(hyrja.replace(/\(\s*\d+\s*konsumator\w*[^)]*\)?/gi, ' ')).replace(/^(?:dhe\s+|e\s+(?=rr))/i, '');
  let rruge = RRUGA.test(v);
  if (!DATE.test(v)) {
    const m = /^(\d+[A-Za-z]?)(\s*[.)]+\s*|\s+)(?=\S)/.exec(v);
    if (m && (/[.)]/.test(m[2]) || m[1].length > 2 || /^[A-ZÇË]\./.test(v.slice(m[0].length)))) {
      v = v.slice(m[0].length);
      rruge ||= m[1].length > 1;
    }
  }
  const pjese = PJESE_NE_FUND.test(v) ? ' (një pjesë)' : '';
  v = v.replace(PJESE_NE_FUND, '').replace(/(?:\s+dhe\b)?[\s,–-]*(?:\bdisa\s+|\b\d+\s*)?konsumator.*$/i, '');
  if (!MAGJISTRALE.test(v)) v = pastro(v.replace(NJESIA, '').replace(KODI_I_NDERTESES, '')) || v;
  v = pastro(v.replace(/\s*\([^)]*$/, ''));
  const fund = /^(.*\D)[\s/]+(\d{1,4})\s*[A-Za-z]?(?:\/\w+)?$/.exec(v);
  if (fund && !/brigad|kosova|autostr|magj|demonstrat/i.test(fund[1]) && (rruge || Number(fund[2]) > 9)) v = pastro(fund[1]);
  return { v: v && v + pjese, rruge };
}

/** "Likovcë dhe Murgë" janë dy vende, por "Fehmi dhe Xhevë Lladrovci" është një rrugë. */
function ndajDhe(p) {
  const m = /^(.*?\S)\s+(?:si\s+)?dhe\s+(?=[A-ZÇË]|\d{2,3}\.?\s|rr\b|rrug|fshat|lagj|biznes|(?:nj[eë] )?pjes)(.*)$/.exec(p);
  if (!m || (m[1].split('(').length !== m[1].split(')').length)) return [p];
  if (!/\s/.test(m[1]) && /^[A-ZÇË][\wçëÇË]+ [A-ZÇË][\wçëÇË]+$/.test(m[2])) return [p];
  return [m[1], ...ndajDhe(m[2])];
}

// "Dardania 1, 2 dhe 3" janë tri lagje.
const NUMERIMI = /(?<=^|[,;.]\s*|\bdhe\s+)([A-ZÇË][\wçëÇË]+(?: [A-ZÇË][\wçëÇË]+)?)[\s-]*((?:[1-9]\s*,\s*)*[1-9]\s*(?:dhe|,)\s*[1-9])(?=\s*(?:[,;]|\.(?!\s?[Rr]r)|$|dhe\b))/g;

/** Kllapa që mbyllet pa u hapur do ta bënte krejt listën një emër të vetëm, sepse brenda kllapave presja nuk ndan. */
function paKllapaTeTeperta(teksti) {
  let hapur = 0;
  return teksti.replace(/[()]/g, (k) => {
    if (k === ')' && !hapur) return '';
    hapur += k === '(' ? 1 : -1;
    return k;
  });
}

/** Hyrjet e listës me grupin e tyre ("rrugët", "fshatrat"), të ndara me presje jashtë kllapave. */
function hyrjet(teksti) {
  const out = [];
  let grupi = null;
  // pika ndan vetëm pas një fjale të plotë, jo pas "rr." ose "Magj."
  const pjeset = paKllapaTeTeperta(teksti)
    .replace(/\.\s*Arsyeja\b.*$/s, '')
    .replace(/\bobj\.\s*(?=e\s+reja\b)/gi, 'objektet ')
    .replace(/\bM\.\s?Admin\.\s?Publike\b/gi, 'Ministria e Administratës Publike')
    .replace(/\bSh\.\s?Sh[eë]ndetit\b/gi, 'Shtëpia e Shëndetit')
    // "Alfa dhe disa konsumatorë komercialë të fshatit Beta": mbetet vetëm Alfa
    .replace(/(?:\s+dhe\s+(?:disa\s+)?|[\s–-]+dalje që përfshin\s+)konsumator\S*\s+(?:komercial|buxhet|afarist)[^\s,;]*(?:\s+t[eë]\s+(?:fshatit\s+\p{Lu}\p{L}+|k[eë]saj\s+dalj[^,;]*))?/giu, '')
    // "3 konsumatorë komercialë në rrugën Filan Fisteku": mbetet vetëm rruga
    .replace(/(?:\p{L}+\s*\(\s*\d+\s*\)\s+|\b\d+\s+|\bdisa\s+)?\bkonsumator\S*(?:\s+(?:komercial|buxhet|afarist)\S*)?(?:\s+pjes[eë]risht)?\s+n[eë]\s+(?=rr|fshat|\p{Lu})/giu, '')
    .replace(/\b(rrug[eë]t|fshatrat|lagjet)\s*:?\s*\(\s*([^()]*)\)/gi, '$1: $2')
    .replace(NUMERIMI, (_, emri, numrat) => numrat.match(/\d+/g).map((n) => `${emri} ${n}`).join(', '))
    .split(/[,;](?![^(]*\))|(?<=[a-zëç]{4})(?<!magj|prof|lagj|merc)\.(?:\s+(?=[A-ZÇË]|\d{1,3}\.\s?rr)|(?=(?!publik)[A-ZÇË][a-zëç]{3}))|\.\s*(?=fshatrat)/i)
    .flatMap(ndajDhe)
    .map((p) => p.replace(/^\s*dhe\s+/, ''));
  for (let p of pjeset) {
    let m;
    while ((m = GRUPI.exec(p))) {
      // "Bizneset:" nis një listë firmash, kurse "bizneset përgjatë rrugës Alfa-Beta" tregon vendin.
      grupi = m[2] || !/^(?:afa|biz)/i.test(m[1]) ? m[1].toLowerCase().slice(0, 3) : null;
      p = p.slice(m[0].length);
    }
    if (pastro(p)) out.push({ papunuar: pastro(p), grupi });
  }
  return out;
}

/** Dy fjalë radhazi me shkronjë të madhe mund të jenë emër e mbiemër. */
export const dyEmra = (t) => /(?<![\wçëÇË])[A-ZÇË][a-zA-ZçëÇË]+\.?\s+[A-ZÇË][a-zA-ZçëÇË]{2,}/.test(t);

// Një fjalë e vetme është fshat a lagje ("Zhabar", "B.Mazgit", "Dardania-2"), por jo "U.Q", "III" ose "PLUS\"Sh.P".
const NJE_FJALE = /^(?![IVX]+$)["“”'‘’]*(?:\p{L}{1,8}\.)*\p{L}{3,}(?:[-–'’]\p{Ll}{1,3})?(?:[-–]?(?:\d{1,2}|[IVX]+))?["“”'‘’]*$/u;

const iQarte = (hyrja, rruge) => {
  const paFund = hyrja.replace(PJESE_NE_FUND, '');
  const v = paFund.replace(PJESE_NE_FILLIM, '');
  // firmat nuk janë rrugë, as kur dalin në fund të listës "Rrugët:"
  if (SHOQERI.test(v) || NDERTUES.test(v) || (rruge && !RRUGA.test(v) && FIRME.test(v))) return false;
  const [, bisht = ''] = /(?:\bte\b|\bafër\b|\btek\b|\(|")(.*)$/i.exec(v) ?? [];
  // "Lagjja Veternik-Filan Fisteku": pas vizës mund të jetë njeri
  if (!rruge && VEND.test(v) && dyEmra(/[-–](.*)$/.exec(v)?.[1] ?? '')) return false;
  if (rruge || RRUGA.test(v) || VEND.test(v)) return !dyEmra(bisht);
  if (DATE.test(v) || PUBLIKE.test(v) || /^brigada \d{2,3}$/i.test(v)) return true;
  // "Hajvali Shkolla", "Stublla-Kisha": fshati dhe një pikë e tij
  const [, , pika] = /^([A-ZÇË][a-zçë]+)\s*[-–]?\s*([A-ZÇË][a-zçë]+)$/.exec(v) ?? [];
  if (pika && PIKA.test(pika)) return true;
  if (INICIALI.test(v)) return false; // shkurtesat e fshatrave, si "D. Dubnica", janë te fjalori
  if (!/\s/.test(v)) return NJE_FJALE.test(v);
  return !dyEmra(v) && (v !== paFund || LIDHEZE.test(v) || /^[\wçëÇË]+\s*-?\s*(?:\d{1,2}|[IVX]+)$/.test(v));
};

/** Forma e krahasimit me fjalorin: pa "Rr.", pa shenja dhe pa theksa. "Rr. Ndue Përlleshi" bëhet "ndue perlleshi". */
export const celesiIFjalorit = (v) =>
  v
    .replace(/^(?:rr\w*\.?|bulevardi|sheshi|fsh\.?|fshati)\s*(?:\d{1,3}\.?\s+(?=\D))?/i, '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\d]+/gu, ' ')
    .trim();

/** Fshatrat shkruhen me dhe pa mbaresë: "Barilevë", "Barileva" dhe "Barilev" janë i njëjti vend. */
export const celesiIFshatit = (v) => celesiIFjalorit(v).replace(/(?<=\p{L}{3})[aeiu]$/u, '');

const celesiIRruges = (v) => celesiIFjalorit(v.replace(PJESE_NE_FILLIM, '').replace(/\(.*?\)/g, ' '));

/** "Rr. Filan Fisteku Royal Plaza" bëhet "Rr. Filan Fisteku": pas rrugës vijnë emrat e ndërtesave. */
function derTeRruga(v, rruget) {
  const pjese = PJESE_NE_FUND.exec(v)?.[0] ?? '';
  const [, koka = '', emri] = /^((?:(?:nj[eë] )?pjes[eë] (?:e|t[eë]) )?rr\w*\.?\s*(?:\d{1,3}\.?\s+(?=\D))?)?(.*)$/i.exec(v.slice(0, v.length - pjese.length));
  const fjalet = emri.split(' ');
  for (let n = fjalet.length; n >= 2; n--) {
    if (!rruget.has(celesiIFjalorit(fjalet.slice(0, n).join(' ')))) continue;
    const bisht = fjalet.slice(n).join(' ');
    return /^(?:|\d|[a-zçë(].*)$/.test(bisht) ? v : pastro(koka + fjalet.slice(0, n).join(' ')) + pjese;
  }
  return v;
}

/** Emrat që në rajonin e tyre dalin diku me "Rr.", me numër rruge ose nën "Rrugët:". */
export function rrugetNga(rreshtat, njohura = new Set()) {
  return hyrjet(rreshtat.join(', '))
    .filter((h) => !JO_VEND.test(h.papunuar))
    .map((h) => ({ ...paNumra(h.papunuar), grupi: h.grupi }))
    .map((h) => ({ ...h, v: derTeRruga(h.v, njohura) }))
    .filter(({ v, rruge, grupi }) => (rruge || grupi === 'rru') && !FIRME.test(v) && iQarte(v, true))
    .map(({ v }) => celesiIRruges(v))
    .filter((v) => v.length > 2);
}

/**
 * Nga fillimi i emrit te një fshat i njohur: "Muzhevin Arifaj" është lagje e fshatit dhe mbetet e plotë,
 * kurse te "Hajvali Filan Fisteku" mbetet vetëm "Hajvali". Kthen null kur emri nuk nis me fshat.
 */
function derTeFshati(v, fshatrat) {
  const paKllapa = pastro(v.replace(/\(.*$/, ''));
  if (fshatrat.has(celesiIFshatit(paKllapa))) return dyEmra(v.slice(paKllapa.length)) ? paKllapa : v;
  const m = /^(\p{L}{3,})(?:\s*[-–.:]\s*|\s+)(.+)$/u.exec(paKllapa);
  if (!m || QYTET.test(m[1]) || !fshatrat.has(celesiIFshatit(m[1])) || SHOQERI.test(v) || FIRME_E_SHKURTER.test(m[2])) return null;
  return LAGJE.test(m[2]) || fshatrat.has(celesiIFshatit(m[2])) ? v : m[1];
}

/** "Mati 1 Filani" është një ndërtesë te Mati 1. */
function derTeLagjja(v) {
  const [lagjja] = /^\p{Lu}\p{Ll}+\s+(?:\d{1,2}|[IVX]+)(?=\s)/u.exec(v) ?? [];
  return lagjja && eshteVend(lagjja) ? lagjja : null;
}

/**
 * `vendimet` mbahen te arkivi privat, sepse përmbajnë edhe emra që nuk publikohen:
 *   rruget    Set me emrat e rrugëve të rajonit
 *   miratuar  Set me vendet që i ka parë dikush
 *   ndreqje   Map nga hyrja e papërpunuar te vendi i pastër, ose te null kur hiqet
 *   fshatrat  Set me fshatrat e Kosovës (celesiIFshatit)
 *   njohura   Set me rrugët e Kosovës (celesiIFjalorit); vetëm i shkurton emrat, nuk i miraton
 */
export function ndajVendet(rreshtat, { rruget = new Set(), miratuar = new Set(), ndreqje = new Map(), fshatrat = new Set(), njohura = new Set() } = {}) {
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
    let { v, rruge } = paNumra(papunuar);
    if (v.length < 2 || JO_VEND.test(v) || MBETJE.test(v)) continue;
    rruge ||= grupi === 'rru' || RRUGA.test(v.replace(PJESE_NE_FILLIM, ''));
    if (!miratuar.has(celesi(v)) && !VEND.test(v)) v = derTeRruga(v, rruge ? njohura : rruget);
    // "Babaj Bokës" duket si emër e mbiemër, por fjalori e di që është fshat.
    // Te lista e firmave vlen vetëm ajo që është shprehimisht rrugë, lagje a fshat.
    const qarte = (rruge || VEND.test(v) || PUBLIKE.test(v) || !/^(?:afa|biz)/.test(grupi ?? '')) && iQarte(v, rruge);
    if (miratuar.has(celesi(v)) || (!privat && (rruget.has(celesiIRruges(v)) || njihet(v) || qarte))) vendet.push(v);
    else if (!privat && !rruge && (derTeLagjja(v) || derTeFshati(v, fshatrat))) vendet.push(derTeLagjja(v) || derTeFshati(v, fshatrat));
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
  kampin dogana doganor terminali miniera kompleksi banesor fshati fshatrat shtëpia bizneset ndërtesa ujësjellësi ndarës ndars linjor sportive normale normalja radial urgjente sociale sigurimi
  rruga blloku lamela banka tip bukës baterive radiatorëve popullit drenicës`.split(/\s+/),
);

// Lejohen vetëm kodet e rrjetit: 8 shifra për daljen, 11 për trafostacionin. Çdo numër tjetër i gjatë
// mund të jetë shifër konsumatori ose telefon, prandaj hiqet pa pyetur.
const NUMER_I_GJATE = /(?<![\d.])\+?\d(?:[\s/-]?\d){6,}(?![\d.]*\d)/g;
const SHIFRA_KONSUMATORI = /\b(?:D[A-Z]{2}|shif[eë]r\w*)\s*[-:–]?\s*(?:D[A-Z]{2}\s*[-–]?\s*)?\d[\d\s/-]{3,}\d/g;
const kodRrjeti = (n) => /^[1-9](?:\d{7}|\d{10})$|^(?:220|110|35|20|10)(?:\/(?:110|35|20|10|6))+$/.test(n); // edhe "110/35/10" kV

export const paShifra = (teksti) => teksti.replace(SHIFRA_KONSUMATORI, '[…]').replace(NUMER_I_GJATE, (n) => (kodRrjeti(n.trim()) ? n : '[…]'));

// Pas klientit a pronarit vjen njeri, edhe kur emri ka fjalë me shkronjë të vogël: "për klientin Filan mbi Fisteku sipas PEE".
const LIDHJE = String.raw`(?:me|n[eë]|sipas|nga|t[eë]|p[eë]r|dhe|si|q[eë]|dt|dat[eë]n?|prej|pa|i|e)(?![\p{L}])`;
const PAS_KLIENTIT = new RegExp(String.raw`(?<=(?<!\p{L})(?:klient|pronar)\p{L}*\s+)(?!${LIDHJE})\p{L}.*?(?=\s+${LIDHJE}|\s*[,;:()\d–]|[\s.]*$)`, 'giu');
// "M. Filani", "Filan M. Fisteku" dhe "MFilani". Te "T.M. Eliminimi" shkronjat janë shkurtesë e rrjetit, jo inicial.
const ME_INICIAL = /(?<![\p{L}\d]|\p{L}\.\s?)(\p{Lu}\p{Ll}{2,}\s+)?(?:(\p{Lu}\p{Ll}?)\.\s?|(\p{Lu})(?=\p{Lu}\p{Ll}{3}))(\p{Lu}\p{Ll}{2,})(?!\p{L}|\.\p{L})/gu;
// "Filan F", por jo "Filani I"
const ME_BISHT = /(?<![\p{L}\d])(\p{Lu}\p{Ll}{2,})\s+(?![IVX])\p{Lu}(?:\.(?!\s?\p{Lu}))?(?![\p{L}\d.&])/gu;

/**
 * Te emri i daljes dhe te arsyeja, emrat e mundshëm të njerëzve mbulohen me "[…]" derisa t'i miratojë dikush.
 */
export function mbuloEmrat(teksti, { rruget = new Set(), miratuar = new Set() } = {}) {
  const pritje = [];
  if (!teksti) return { teksti, pritje };
  const mbulo = (emri) => {
    pritje.push(emri);
    return '[…]';
  };
  const teknike = (f) => f.length < 3 || FJALE_TEKNIKE.has(f.toLowerCase().replace(/\.$/, '')) || /^[IVX]+$/.test(f);
  const njihet = (emri) => rruget.has(celesiIFjalorit(emri)) || miratuar.has(celesi(emri)) || eshteVend(emri);
  // "Sh. Filani" njihet kur njihet "Shaban Filani".
  const njihetInicialja = (shkronja, mbiemri) => [...rruget, ...miratuar].map(celesiIFjalorit).some((x) => x.startsWith(celesiIFjalorit(shkronja)) && x.endsWith(` ${celesiIFjalorit(mbiemri)}`));
  const fjala = String.raw`[A-ZÇË][a-zA-ZçëÇË]+\.?`;
  const i_pastruar = paShifra(teksti)
    .replace(PAS_KLIENTIT, (emri) => (emri.split(/\s+/).every(teknike) ? emri : mbulo(emri)))
    .replace(new RegExp(String.raw`(?<![\wçëÇË])${fjala}(?:\s+${fjala})+`, 'g'), (vargu) => {
      const fjalet = vargu.split(/\s+/);
      const a = fjalet.findIndex((f) => !teknike(f));
      const b = fjalet.findLastIndex((f) => !teknike(f));
      if (b <= a) return vargu;
      const emri = fjalet.slice(a, b + 1).join(' ');
      return njihet(emri) ? vargu : [...fjalet.slice(0, a), mbulo(emri), ...fjalet.slice(b + 1)].join(' ');
    })
    .replace(ME_INICIAL, (krejt, para = '', shkronja, ngjitur, mbiemri) => {
      if (teknike(mbiemri) || njihetInicialja(shkronja ?? ngjitur, mbiemri)) return krejt;
      return teknike(para.trim()) ? para + mbulo(krejt.slice(para.length)) : mbulo(krejt);
    })
    .replace(ME_BISHT, (krejt, emri) => (teknike(emri) || eshteVend(emri) ? krejt : mbulo(krejt)));
  return { teksti: i_pastruar, pritje };
}

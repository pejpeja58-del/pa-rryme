// Gjuha e faqes: përkthimi, shumësi, numrat, datat dhe emrat e vendeve. Provohet te gjuha.test.js.
// Tekstet shkruhen shqip te vetë kodi, si t('Tani pa rrymë'), dhe përkthimet janë te gjuhet/sr.json dhe gjuhet/en.json.
// Te shfletuesi tekstet vijnë tashmë të përkthyera: ndertoj.js i vë te skedarët e secilës gjuhë.

/** Gjuha që po përdoret. Kjo është shqipja; gjuhët e tjera i vë vendosGjuhen(). */
export const GJUHA = {
  kodi: 'sq',
  emri: 'Shqip',
  muajt: ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'],
  data: '{dita} {muaji}',
  ndaresit: ['.', ','],
  komunat: {},
  rajonet: {},
  vendet: {},
  tekstet: {
    'dhe {n} vende të tjera': { one: 'dhe {n} vend tjetër', other: 'dhe {n} vende të tjera' },
    '{n} minuta': { one: '{n} minutë', other: '{n} minuta' },
    'Edhe {n} më të vjetra': { one: 'Edhe {n} më i vjetër', other: 'Edhe {n} më të vjetra' },
    ', dhe {n} të tjera që KEDS-i i hoqi para kohe': { one: ', dhe një tjetër që KEDS-i e hoqi para kohe', other: ', dhe {n} të tjera që KEDS-i i hoqi para kohe' },
  },
};

const SHQIPJA = { ...GJUHA };

/** Ndërron gjuhën. Çka nuk e ka gjuha e re mbetet si te shqipja. Pa asgjë kthehet shqipja. */
export function vendosGjuhen(gjuha = {}) {
  for (const k of Object.keys(GJUHA)) delete GJUHA[k];
  Object.assign(GJUHA, SHQIPJA, gjuha);
}

export const eShqip = () => GJUHA.kodi === 'sq';

/** 3520 bëhet "3.520", dhe 0.5 bëhet "0,5". Te anglishtja ndarësit janë anasjelltas. */
export function numri(n) {
  const [plot, pjesa] = String(n).split('.');
  return plot.replace(/\B(?=(\d{3})+$)/g, GJUHA.ndaresit[0]) + (pjesa ? GJUHA.ndaresit[1] + pjesa : '');
}

const rregullat = {};
/** Forma që e kërkon numri: "one" për 1, dhe te serbishtja edhe "few" për 2, 3 e 4. */
function shumesi(n) {
  const { kodi } = GJUHA;
  rregullat[kodi] = rregullat[kodi] ?? new Intl.PluralRules(kodi);
  return rregullat[kodi].select(n);
}

/**
 * Teksti në gjuhën e faqes. Vendet si {ora} mbushen nga `vlerat`. Kur forma varet nga numri, përkthimi ka një tekst për
 * secilën, si { one, few, other }, dhe formën e zgjedh vlera `n`.
 */
export function t(teksti, vlerat = {}) {
  let x = GJUHA.tekstet[teksti] ?? teksti;
  if (typeof x === 'object') x = x[shumesi(vlerat.n)] ?? x.other;
  return x.replace(/\{(\w+)\}/g, (e, k) => (typeof vlerat[k] === 'number' ? numri(vlerat[k]) : (vlerat[k] ?? e)));
}

/** Te një tekst si "Shikoje [faqen e KEDS-it]." fjalët mes kllapave bëhen link. */
export const meLink = (teksti, adresa) => teksti.replace('[', `<a href="${adresa}">`).replace(']', '</a>');

/**
 * "18 dhjetor". Serbishtja e lakon muajin: me `rasa` "G" del "18. decembra", si te "më 18 dhjetor". Me "S" del data e
 * shkurtër, kur gjuha e ka: "18 Dec".
 */
export const meFjale = (data, rasa = '') => GJUHA.data.replace('{dita}', Number(data.slice(8))).replace('{muaji}', muaji(data.slice(5, 7), rasa));

/** Emri i muajit nga "12" ose 12. Rasat: "G" për "më 18 dhjetor", "L" për "në dhjetor", "S" për emrin e shkurtër. */
export const muaji = (nr, rasa = '') => (GJUHA[`muajt${rasa}`] ?? GJUHA.muajt)[Number(nr) - 1];

export const komuna = (k) => GJUHA.komunat[k] ?? k;
export const rajoni = (q) => GJUHA.rajonet[q] ?? q;

/** Emri i një vendi në gjuhën e faqes, kur e kemi: "Çagllavicë" te Graçanica është "Čaglavica" në serbisht. */
export function vendi(v, komunat = []) {
  const [emri, pjese] = v.split(' (një pjesë)');
  const k = komunat.find((q) => GJUHA.vendet[q]?.[emri]);
  return (k ? GJUHA.vendet[k][emri] : emri) + (pjese === undefined ? '' : t(' (një pjesë)') + pjese);
}

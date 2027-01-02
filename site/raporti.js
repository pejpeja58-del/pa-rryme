// Raportet e njerëzve për ndërprerjet që KEDS-i nuk i lajmëroi: formulari, çka pranohet, dhe si dalin te faqja e vendit.
// Ato nuk i vërteton askush, prandaj nuk hyjnë te asnjë numër. Provohet te raporti.test.js.

import { komuna, meFjale, t } from './gjuha.js';
import { KEDS, shtoDite } from './faqja.js';
import { adresa, iTakon } from './kerkimi.js';
import { neMinuta } from './lagjja.js';

export const AFER = 90; // minuta: aq mund të ndryshojnë dy njerëz për të njëjtën ndërprerje
export const DALIN = 30; // ditë: më të vjetrat nuk dalin te faqja, dhe kjo thuhet te teksti i tyre
const DITE = 7; // për më gjatë askush nuk e mban mend orën
const DITA = 1440;
const SHKURT = 30; // më pak minuta se kaq para ose pas një njoftimi nuk janë ndërprerje tjetër
const SHUME = 20; // mbi këtë numër faqja nuk i numëron, që raportet e rreme të mos duken si provë
const LAGJE = 5; // qyteti me kaq lagje te fjalori është i madh

const ditetMes = (a, b) => (Date.parse(b) - Date.parse(a)) / (DITA * 60_000);

/** Sa minuta pas mesnatës së `data` është kjo kohë në Kosovë. */
export const minutaPas = (data, koha) => ditetMes(data, koha.data) * DITA + neMinuta(koha.ora);

/** Fillimi dhe fundi në minuta nga mesnata e `data`. Kur fundi është para fillimit, rryma u kthye të nesërmen. */
export const intervali = ({ nga, deri }) => [neMinuta(nga), deri ? neMinuta(deri) + (deri < nga ? DITA : 0) : null];

/** Oraret e lajmëruara për vendin, në minuta nga mesnata e `data`. Ndërprerja pa orar të qartë e zë krejt ditën e saj. */
export const teLajmeruarat = (nderprerjet, h, data) =>
  nderprerjet
    .filter((r) => r.gjendja !== 'hequr' && Math.abs(ditetMes(data, r.data)) < 2 && iTakon(r, h))
    .flatMap((r) => (r.oraret.length ? r.oraret : [{ nga: '00:00', deri: '24:00' }]).map((o) => [o.nga, o.deri].map((x) => ditetMes(data, r.data) * DITA + neMinuta(x))));

/**
 * Pjesët e raportit që KEDS-i nuk i kishte lajmëruar, me radhë. Kur punimet zgjatën më shumë se njoftimi, mbetet koha pas
 * tij. Kur nuk dihet kur u kthye rryma (`deri` është null), vlen vetëm pjesa e parë, dhe ajo mbaron më së voni te `tani`.
 */
export function paNjoftim([nga, deri], lajmeruar, tani) {
  let pjeset = [[nga, deri ?? tani]];
  for (const [x, y] of lajmeruar) pjeset = pjeset.flatMap(([a, b]) => (y <= a || x >= b ? [[a, b]] : [[a, x], [y, b]].filter(([p, q]) => q - p >= SHKURT)));
  return deri === null ? pjeset.slice(0, 1) : pjeset;
}

/** Çka nuk shkon me atë që u shkrua: [fusha, teksti]. Kur është në rregull, kthen null. */
export function gabimi({ data, nga, deri }, koha) {
  if (!/^\d\d:\d\d$/.test(nga)) return ['nga', t('Shkruaj orën kur u ndal rryma.')];
  if (!/^\d{4}-\d\d-\d\d$/.test(data) || data < shtoDite(koha.data, -DITE)) return ['data', t('Raportohen vetëm shtatë ditët e fundit.')];
  const tani = minutaPas(data, koha);
  const [a, b] = intervali({ nga, deri });
  if (a > tani) return ['nga', t('Kjo orë ende nuk ka ardhur. Nëse rryma u ndal dje, zgjidh ditën e djeshme.')];
  if (a === b) return ['deri', t('Rryma nuk mund të kthehet në të njëjtën orë kur u ndal.')];
  return b > tani ? ['deri', t('Ora kur u kthye rryma ende nuk ka ardhur. Lëre bosh, nëse ende nuk ka rrymë.')] : null;
}

/**
 * A mund të dërgohet raporti? Kthen { gabimi: [fusha, teksti] } ose { minutat }, fillimet e pjesëve të palajmëruara.
 * `derguar` janë minutat që i ka dërguar më herët ky telefon për këtë vend: e njëjta ndërprerje nuk numërohet dy herë.
 */
export function shqyrto(r, h, koha, nderprerjet, derguar) {
  const pse = gabimi(r, koha);
  if (pse) return { gabimi: pse };
  const mesnata = Date.parse(r.data) / 60_000;
  const minutat = paNjoftim(intervali(r), teLajmeruarat(nderprerjet, h, r.data), minutaPas(r.data, koha)).map(([a]) => mesnata + a);
  if (!minutat.length) return { gabimi: ['nga', t('Për këtë kohë KEDS-i kishte lajmëruar ndërprerje këtu, prandaj nuk duhet raport.')] };
  return minutat.some((m) => derguar.some((x) => Math.abs(x - m) <= AFER)) ? { gabimi: ['nga', t('Këtë ndërprerje e ke raportuar tashmë.')] } : { minutat };
}

/**
 * A pranohen raporte për këtë vend? Te komuna raportohet për vetë qytetin, përveç kur ai është i madh: "Prishtinë" nuk tregon
 * se ku, prandaj aty duhet lagjja ose rruga. Vendin që del vetëm te njoftimet e këtyre ditëve fjalori nuk e njeh.
 */
export const pranohet = (h, indeksi) => !h.ngaNjoftimi && !(h.krejt && indeksi.hyrjet.filter((x) => x.lagje && x.komunat[0] === h.emri).length >= LAGJE);

/** Formulari i një vendi. Ditët zgjidhen nga lista, që të mos ketë si shkruhet një datë e gabuar. */
export function formulariHtml(h, sot, indeksi) {
  if (!pranohet(h, indeksi)) return h.krejt ? `<p>${t('U ndal rryma pa njoftim? Kërko lagjen, rrugën ose fshatin tënd, dhe raportoje aty.')}</p>` : '';
  const ditet = Array.from({ length: DITE + 1 }, (_, i) => shtoDite(sot, -i));
  const emri = (data, i) => [i === 0 ? t('Sot') : i === 1 && t('Dje'), meFjale(data)].filter(Boolean).join(', ');
  const ora = (fusha, teksti, ndihma = '') => `<p class="ora"><label for="raporti-${fusha}">${teksti}</label><input id="raporti-${fusha}" name="${fusha}" type="time" aria-describedby="${ndihma && 'raporti-ndihma '}raporti-thote">${ndihma && ` <span id="raporti-ndihma">${ndihma}</span>`}</p>`;
  return [
    `<details><summary>${t('U ndal rryma pa njoftim? Raportoje')}</summary>`,
    `<form novalidate data-vendi="${adresa(h)}">`,
    // Te komunat që njoftimet nuk i përmendin kurrë rrymën mund ta ketë dikush tjetër, prandaj numri i KEDS-it nuk jepet.
    `<p>${h.paNjoftim ? t('Raporti nuk e ndreq defektin. Për të lajmëro kompaninë që ta sjell rrymën.') : t('Raporti nuk shkon te KEDS-i. Që defekti të ndreqet, thirr KEDS-in në {tel}.', { tel: KEDS })}</p>`,
    h.krejt && `<p>${t('Këtu raportohet vetëm për {vendi}. Lagjen, rrugën ose fshatin tënd kërkoje te fusha lart.', { vendi: komuna(h.emri) })}</p>`,
    `<p><label for="raporti-data">${t('Dita')}</label><select id="raporti-data" name="data">${ditet.map((d, i) => `<option value="${d}">${emri(d, i)}</option>`).join('')}</select></p>`,
    ora('nga', t('U ndal në orën')),
    ora('deri', t('U kthye në orën'), t('Lëre bosh, nëse ende nuk ka rrymë.')),
    `<p>${t('Ruhen vetëm vendi, dita dhe orët. Emri nuk kërkohet.')}</p>`,
    `<button>${t('Dërgoje raportin')}</button>`,
    '<p id="raporti-thote" role="status"></p></form></details>',
  ]
    .filter(Boolean)
    .join('');
}

/** Çka i thuhet njeriut pasi e dërgoi raportin. `kodi` është ai i kutisë, ose 0 kur ajo nuk u arrit. */
export function pergjigjja(kodi) {
  if (kodi === 200) return t('Faleminderit! Raporti u ruajt. Te kjo faqe del brenda ditës, pasi ta raportojë edhe dikush tjetër.');
  if (kodi === 400) return t('Raporti nuk u pranua. Shiko a e ka telefoni orën e saktë, pastaj provo prapë.');
  if (kodi === 429) return t('Po vijnë shumë raporte njëherësh. Provo prapë pas një minute.');
  return kodi ? t('Raporti nuk u ruajt. Provo prapë pak më vonë.') : t('Raporti nuk u dërgua. Shiko a ke internet dhe provo prapë.');
}

const rreshtiHtml = ({ data, nga, deri, sa }) =>
  `<li><b>${meFjale(data)}</b> <span>${deri ? t('rreth {nga} deri {deri}', { nga, deri }) : t('rreth {nga}, nuk dihet deri kur', { nga })}</span> <span>${sa > SHUME ? t('mbi {n} raporte', { n: SHUME }) : t('{n} raporte', { n: sa })}</span></li>`;

/**
 * Raportet e një vendi, nga më i riu: [{ data, nga, deri, sa }]. Pas pesë të parëve të tjerët hapen me një prekje. Te faqja e
 * komunës janë vetëm të qytetit, prandaj titulli e ka emrin e tij.
 */
export function raportetHtml(lista, h) {
  if (!lista.length) return '';
  const [para, pas] = [lista.slice(0, 5), lista.slice(5)].map((x) => x.map(rreshtiHtml).join(''));
  return [
    `<h2>${t('Raporte të paverifikuara')}${h.krejt ? `: ${komuna(h.emri)}` : ''}</h2>`,
    `<p>${t('Këto i kanë raportuar njerëzit në {dite} ditët e fundit. Te njoftimet e KEDS-it nuk i gjetëm, askush nuk i ka vërtetuar, dhe nuk hyjnë te asnjë numër i kësaj faqeje.', { dite: DALIN })}</p>`,
    `<ul>${para}</ul>`,
    pas && `<details><summary>${t('Edhe {n} më të vjetra', { n: lista.length - 5 })}</summary><ul>${pas}</ul></details>`,
  ]
    .filter(Boolean)
    .join('');
}

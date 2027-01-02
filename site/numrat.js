// Faqja „Viti me numra“: titujt, vizatimet dhe tabelat. Numrat i jep script/statistikat.js. Provohet te numrat.test.js.

import { MUAJT, meFjale } from './faqja.js';
import { kohezgjatja } from './lagjja.js';

const LLOJET = {
  siguria: { emri: 'Siguria e sistemit', punimet: 'Punimet për sigurinë e sistemit', sqarimi: ', si për mirëmbajtje dhe testime' },
  investimi: { emri: 'Investime', punimet: 'Punimet për investime', sqarimi: ', si për kabllo dhe linja të reja' },
  pala_e_trete: { emri: 'Pala e tretë', punimet: 'Punimet nga pala e tretë', sqarimi: ' për punime të dikujt tjetër' },
  kostt: { emri: 'KOSTT-i', punimet: 'Punimet nga KOSTT-i', sqarimi: ' te rrjeti i tensionit të lartë' },
  null: { emri: 'Pa lloj të shkruar' },
};

const PAK = 10; // nga më pak ndërprerje mesatarja nuk thotë asgjë
const SHUME = 12; // lista më e gjatë thuhet vetëm me numër
const NGJYRA = 5; // sa shkallë ka harta
const QYTETET = ['Prishtinë', 'Pejë', 'Prizren', 'Ferizaj', 'Mitrovicë', 'Gjakovë', 'Gjilan']; // emrat që shkruhen te harta

/** 3520 bëhet "3.520". */
export const numri = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

const ore = (minuta) => numri(Math.round(minuta / 60));
const perqind = (pjesa, krejt) => `${Math.round((100 * pjesa) / krejt)}%`;
const radhit = (lista, f) => [...lista].sort((a, b) => f(b) - f(a));
const muaji = (x) => MUAJT[Number(x.emri) - 1];
const mbaroi = (s) => s.deri.endsWith('-12-31');
const kaMesatare = (x) => Boolean(x.emri && x.nderprerje >= PAK && x.mesatarja);
/** Orët e plota për një dalje, ose null kur komuna ka aq pak ndërprerje sa mesatarja nuk thotë asgjë. */
const oretEKomunes = (x) => (x.nderprerje >= PAK && x.dalje ? Math.round(x.minuta_per_dalje / 60) : null);

function muajtHtml(s) {
  const [shumti] = radhit(s.muajt, (x) => x.nderprerje);
  const shtylla = (x) => `<svg${x === shumti ? ' class="verdhe"' : ''} height="${Math.max(2, Math.round((x.nderprerje / shumti.nderprerje) * 128))}"></svg>`;
  return [
    `<section><h2>${mbaroi(s) ? 'Në' : 'Deri tani, në'} ${muaji(shumti)} pati më&nbsp;së&nbsp;shumti ndërprerje</h2>`,
    '<figure><figcaption>Ndërprerje sipas muajit</figcaption>',
    `<div class="muajt" role="img" aria-label="${s.muajt.map((x) => `${muaji(x)} ${x.nderprerje}`).join(', ')}">`,
    ...s.muajt.map((x) => `<span><b>${x.nderprerje}</b>${shtylla(x)}<i>${muaji(x).slice(0, 3)}</i></span>`),
    '</div></figure></section>',
  ].join('');
}

function llojetHtml({ gjithsej: g, llojet }) {
  const lista = radhit(llojet.filter(kaMesatare), (x) => x.mesatarja);
  const [gjate] = lista;
  const vija = (x) => `<svg${x === gjate ? ' class="verdhe"' : ''} width="${Math.round((1000 * x.mesatarja) / gjate.mesatarja) / 10}%" aria-hidden="true"></svg>`;
  return [
    `<section><h2>${LLOJET[gjate.emri].punimet} zgjatën më&nbsp;së&nbsp;gjati</h2>`,
    `<p>Ato ishin ${perqind(gjate.nderprerje, g.nderprerje)} e ndërprerjeve dhe ${perqind(gjate.minuta, g.minuta)} e orëve. Gjysma e të gjitha ndërprerjeve zgjatën deri në ${kohezgjatja(g.mesorja)}, kurse ${perqind(g.gjate, g.nderprerje)} zgjatën 8 orë ose më shumë.</p>`,
    '<figure><figcaption>Sa zgjati mesatarisht një ndërprerje, sipas njoftimit</figcaption><dl class="vijat">',
    ...lista.map((x) => `<dt><span>${LLOJET[x.emri].emri}</span> <b>${kohezgjatja(x.mesatarja)}</b></dt><dd>${vija(x)}${numri(x.nderprerje)} ndërprerje${LLOJET[x.emri].sqarimi}</dd>`),
    '</dl></figure></section>',
  ].join('');
}

/** Komunat me ngjyrë sipas orëve për një dalje. Numrat janë të njëjtë me ata të tabelës „Sipas komunës“. */
function hartaHtml(komunat, kufijte) {
  const oret = new Map(komunat.map((x) => [x.emri, oretEKomunes(x)]));
  const teDitur = [...oret.values()].filter((n) => n !== null);
  const krejt = Math.max(0, ...teDitur);
  const hapi = [1, 2, 5, 10, 20, 50, 100, 200].find((h) => krejt / h < NGJYRA);
  const shkalla = (n) => Math.floor(n / hapi) + 1;
  const ngjyra = (emri) => (oret.get(emri) === null ? 'fill="url(#pa)"' : `class="h${shkalla(oret.get(emri))}"`);
  const teksti = (x) => {
    if (!x.nderprerje) return `${x.emri}: njoftimet nuk përmendën asnjë ndërprerje.`;
    if (oret.get(x.emri) === null) return `${x.emri}: ${x.nderprerje} ndërprerje. Me kaq pak mesatarja nuk thotë asgjë.`;
    return `${x.emri}: ${oret.get(x.emri)} orë për një dalje. ${numri(x.nderprerje)} ndërprerje te ${numri(x.dalje)} dalje.`;
  };
  // Te shpjegimi i ngjyrave hyjnë vetëm shkallët që janë te harta, prej më të voglës deri te më e madhja.
  const kutia = (mbushja, fjala) => `<li><svg width="20" height="20" aria-hidden="true"><rect ${mbushja} width="20" height="20"/></svg>${fjala}</li>`;
  const shkallet = Array.from({ length: teDitur.length && shkalla(krejt) }, (_, i) => i + 1).filter((i) => i >= shkalla(Math.min(...teDitur)));
  const prejDeri = (i) => (hapi === 1 ? i - 1 : `${(i - 1) * hapi}–${i * hapi - 1}`);
  return [
    '<figure class="harta"><figcaption>Orë për një dalje, mesatarisht, sipas komunës</figcaption>',
    '<output>Numrat e secilës komunë janë te tabela në fund.</output>',
    `<svg viewBox="-4 -4 ${kufijte.gjeresia + 8} ${kufijte.lartesia + 8}" role="img" aria-label="Harta e komunave me ngjyrë. Të njëjtat numra janë te tabela „Sipas komunës“.">`,
    '<defs><pattern id="pa" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v16"/></pattern></defs>',
    ...komunat.map((x) => `<path ${ngjyra(x.emri)} d="${kufijte.komunat[x.emri].vija}"><title>${teksti(x)}</title></path>`),
    '<path class="zgjedhur" d=""/>',
    ...QYTETET.map((emri) => `<text${oret.get(emri) === null ? '' : ` class="h${shkalla(oret.get(emri))}"`} x="${kufijte.komunat[emri].qendra[0]}" y="${kufijte.komunat[emri].qendra[1] + 12}">${emri}</text>`),
    '</svg><ul class="shkalla">',
    ...shkallet.map((i) => kutia(`class="h${i}"`, `${prejDeri(i)}${i === shkalla(krejt) ? ' orë' : ''}`)),
    teDitur.length < komunat.length ? kutia('fill="url(#pa)"', 'pak ose aspak njoftime') : '',
    '</ul><p class="burimi">Kufijtë: <a href="https://www.openstreetmap.org/copyright">© kontribuesit e OpenStreetMap</a></p></figure>',
  ].join('');
}

function kuHtml(s, kufijte) {
  const g = s.gjithsej;
  const [gjate] = radhit(s.komunat, (x) => oretEKomunes(x) ?? -1);
  return [
    `<section><h2>${mbaroi(s) ? 'Një' : 'Deri tani një'} linjë u ndal mesatarisht ${ore(g.minuta_per_dalje)} orë</h2>`,
    `<p>Linja që e çon rrymën nga stacioni te disa fshatra ose lagje quhet dalje. Gjysma e tyre u ndalën ${ore(g.mesorja_e_daljes)} orë ose më pak, disa shumë më gjatë.${oretEKomunes(gjate) === null ? '' : ` Më së gjati u ndalën në komunën ${gjate.emri}, mesatarisht ${oretEKomunes(gjate)} orë.`}</p>`,
    hartaHtml(s.komunat, kufijte),
    '</section>',
  ].join('');
}

/** Te ekrani i ngushtë tabela rrëshqet anash brenda kutisë së vet, prandaj kutia merr edhe fokusin. */
function tabela(emri, kokat, rreshtat, shuma) {
  const rreshti = ([koka, ...qelizat]) => `<tr><th scope="row">${koka}</th>${qelizat.map((x) => `<td>${x}</td>`).join('')}</tr>`;
  return [
    `<div class="gjere" role="region" aria-label="${emri}" tabindex="0"><table>`,
    `<thead><tr>${kokat.map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead>`,
    `<tbody>${rreshtat.map(rreshti).join('')}</tbody>${shuma ? `<tfoot>${rreshti(shuma)}</tfoot>` : ''}</table></div>`,
  ].join('');
}

/** `pa_lexuar`: [{ data, rajoni }]. Kur nuk mungon asgjë, nuk shkruhet asgjë. */
export function mungojneHtml(pa_lexuar) {
  if (!pa_lexuar.length) return '';
  const shume = pa_lexuar.length > SHUME;
  return `<p>Këtu mungojnë ${shume ? `${numri(pa_lexuar.length)} njoftime` : 'njoftimet'} që nuk u lexuan ose dolën bosh${shume ? '' : `: ${pa_lexuar.map((x) => `${meFjale(x.data)} ${x.rajoni}`).join(', ')}`}.</p>`;
}

function tabelatHtml(s) {
  const baza = (x) => [numri(x.nderprerje), ore(x.minuta)];
  const meDalje = (x) => [...baza(x), numri(x.dalje), x.dalje ? ore(x.minuta_per_dalje) : '–'];
  const gjithsej = ['Gjithsej', ...meDalje(s.gjithsej)];
  const pa = s.komunat.filter((x) => !x.nderprerje).map((x) => x.emri);
  return [
    '<section><h2>Krejt numrat</h2>',
    tabela('Sipas muajit', ['Muaji', 'Ndërprerje', 'Orë'], s.muajt.map((x) => [muaji(x), ...baza(x)]), gjithsej.slice(0, 3)),
    tabela('Sipas llojit të punimeve', ['Lloji', 'Ndërprerje', 'Orë'], s.llojet.map((x) => [LLOJET[x.emri].emri, ...baza(x)]), gjithsej.slice(0, 3)),
    tabela('Sipas rajonit të KEDS-it', ['Rajoni', 'Ndërprerje', 'Orë', 'Dalje', 'Orë për dalje'], s.rajonet.map((x) => [x.emri, ...meDalje(x)]), gjithsej),
    tabela('Sipas komunës', ['Komuna', 'Ndërprerje', 'Dalje', 'Orë për dalje'], radhit(s.komunat, (x) => oretEKomunes(x) ?? x.nderprerje / 1000 - 1).map((x) => [x.emri, numri(x.nderprerje), numri(x.dalje), oretEKomunes(x) ?? '–'])),
    '<p>Orët janë sipas njoftimeve, për të gjitha daljet bashkë: dy dalje të ndalura nga 3 orë japin 6 orë. E njëjta orë e një daljeje numërohet vetëm një herë. Kur bie krejt stacioni, ai numërohet si një dalje, sepse njoftimi nuk thotë gjithmonë cilat linja bien. Te numri i daljeve janë vetëm ato që u ndalën së paku një herë.</p>',
    `<p>Dalja që i furnizon dy komuna numërohet te të dyja. ${s.gjithsej.pa_komune ? `Te ${numri(s.gjithsej.pa_komune)} ndërprerje njoftimi nuk e tregon komunën, prandaj ato nuk janë te harta. ` : ''}Kur komuna ka më pak se ${PAK} ndërprerje, mesatarja nuk shkruhet.</p>`,
    mungojneHtml(s.pa_lexuar),
    pa.length > 0 && `<p>Njoftimet nuk përmendën asnjë ndërprerje në ${pa.length > SHUME ? `${pa.length} komuna` : `këto komuna: ${pa.join(', ')}`}. Kjo nuk do të thotë që atje rryma nuk u ndal.</p>`,
    '<p>Të gjithë këta numra i llogarit një komandë e vetme nga arkivi. <a href="https://github.com/pejpeja58-del/pa-rryme/blob/main/script/statistikat.js">Kodi i saj është i hapur.</a> Ndërprerjet një nga një janë te <a href="shkarko.html">të dhënat për shkarkim</a>.</p>',
    '</section>',
  ]
    .filter(Boolean)
    .join('');
}

/** Një vit e merr faqen e vet kur arkivi e ka që nga 1 janari, dhe ka së paku dy muaj për t'u krahasuar. */
export const kaNumra = (s) => s.nga.endsWith('-01-01') && s.muajt.length > 1 && s.gjithsej.dalje > 0 && s.llojet.some(kaMesatare);

/** `vitet` janë vitet që e kanë faqen e vet. */
export const linketEViteve = (vitet) => (vitet.length ? `<p>Kosova me numra: ${vitet.map((v) => `<a href="viti-${v}.html">viti ${v}</a>`).join(', ')}.</p>` : '');

/** Çka hyn te vendet e shabllonit `viti.html`. `kufijte` është data/kufijte.json. */
export function vitiMeNumra(s, vitet, kufijte) {
  const viti = s.nga.slice(0, 4);
  return {
    viti,
    titulli: `viti ${viti} me numra`,
    permbledhja: `${mbaroi(s) ? '' : `Deri më ${meFjale(s.deri)} `}KEDS-i njoftoi ${numri(s.gjithsej.nderprerje)} ndërprerje të planifikuara, në ${s.dite_me_nderprerje} ditë${mbaroi(s) ? ' të vitit' : ''}.`,
    permbajtja: [kuHtml(s, kufijte), muajtHtml(s), llojetHtml(s), tabelatHtml(s)].join('\n'),
    vitet: linketEViteve(vitet.filter((v) => v !== viti)),
  };
}

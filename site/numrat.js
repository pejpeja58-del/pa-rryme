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

/** 3520 bëhet "3.520". */
export const numri = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

const ore = (minuta) => numri(Math.round(minuta / 60));
const perqind = (pjesa, krejt) => `${Math.round((100 * pjesa) / krejt)}%`;
const radhit = (lista, f) => [...lista].sort((a, b) => f(b) - f(a));
const muaji = (x) => MUAJT[Number(x.emri) - 1];
const mbaroi = (s) => s.deri.endsWith('-12-31');
const kaMesatare = (x) => Boolean(x.emri && x.nderprerje >= PAK && x.mesatarja);

/** Një vijë për secilin rresht, nga më e gjata. E verdhë del ajo për të cilën flet titulli. */
function vijat(titulli, rreshtat) {
  const krejt = rreshtat[0].vlera;
  const vija = ({ vlera, eVerdhe }) => `<svg${eVerdhe ? ' class="verdhe"' : ''} width="${Math.round((1000 * vlera) / krejt) / 10}%" aria-hidden="true"></svg>`;
  return `<figure><figcaption>${titulli}</figcaption><dl class="vijat">${rreshtat.map((x) => `<dt><span>${x.emri}</span> <b>${x.teksti}</b></dt><dd>${vija(x)}${x.nen}</dd>`).join('')}</dl></figure>`;
}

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
  return [
    `<section><h2>${LLOJET[gjate.emri].punimet} zgjatën më&nbsp;së&nbsp;gjati</h2>`,
    `<p>Ato ishin ${perqind(gjate.nderprerje, g.nderprerje)} e ndërprerjeve dhe ${perqind(gjate.minuta, g.minuta)} e orëve. Gjysma e të gjitha ndërprerjeve zgjatën deri në ${kohezgjatja(g.mesorja)}, kurse ${perqind(g.gjate, g.nderprerje)} zgjatën 8 orë ose më shumë.</p>`,
    vijat('Sa zgjati mesatarisht një ndërprerje, sipas njoftimit', lista.map((x) => ({ emri: LLOJET[x.emri].emri, eVerdhe: x === gjate, vlera: x.mesatarja, teksti: kohezgjatja(x.mesatarja), nen: `${numri(x.nderprerje)} ndërprerje${LLOJET[x.emri].sqarimi}` }))),
    '</section>',
  ].join('');
}

function rajonetHtml({ gjithsej: g, rajonet }) {
  const mesatarja = { ...g, emri: 'Mesatarja' };
  const lista = radhit([...rajonet.filter((x) => x.dalje), mesatarja], (x) => x.minuta_per_dalje);
  return [
    `<section><h2>Një linjë u ndal mesatarisht ${ore(g.minuta_per_dalje)} orë</h2>`,
    `<p>Linja që e çon rrymën nga stacioni te disa fshatra ose lagje quhet dalje. Jo të gjitha u ndalën njësoj: gjysma e tyre ${ore(g.mesorja_e_daljes)} orë ose më pak, disa shumë më gjatë.</p>`,
    vijat('Orë për një dalje, mesatarisht', lista.map((x) => ({ emri: x.emri, eVerdhe: x === mesatarja, vlera: x.minuta_per_dalje, teksti: `${ore(x.minuta_per_dalje)} orë`, nen: `${numri(x.nderprerje)} ndërprerje te ${numri(x.dalje)} dalje` }))),
    '</section>',
  ].join('');
}

/** Te ekrani i ngushtë tabela rrëshqet anash brenda kutisë së vet, prandaj kutia merr edhe fokusin. */
function tabela(emri, kokat, rreshtat) {
  const rreshti = ([koka, ...qelizat]) => `<tr><th scope="row">${koka}</th>${qelizat.map((x) => `<td>${x}</td>`).join('')}</tr>`;
  return [
    `<div class="gjere" role="region" aria-label="${emri}" tabindex="0"><table>`,
    `<thead><tr>${kokat.map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead>`,
    `<tbody>${rreshtat.map(rreshti).join('')}</tbody></table></div>`,
  ].join('');
}

function tabelatHtml(s) {
  const baza = (x) => [numri(x.nderprerje), ore(x.minuta)];
  const gjithsej = { ...s.gjithsej, emri: 'Gjithsej' };
  const mungojne = s.pa_lexuar.map((x) => `${meFjale(x.data)} ${x.rajoni}`);
  const pa = s.komunat_pa_nderprerje;
  return [
    '<section><h2>Krejt numrat</h2>',
    tabela('Sipas muajit', ['Muaji', 'Ndërprerje', 'Orë'], [...s.muajt.map((x) => [muaji(x), ...baza(x)]), ['Gjithsej', ...baza(gjithsej)]]),
    tabela('Sipas llojit të punimeve', ['Lloji', 'Ndërprerje', 'Orë'], [...s.llojet.map((x) => [LLOJET[x.emri].emri, ...baza(x)]), ['Gjithsej', ...baza(gjithsej)]]),
    tabela('Sipas rajonit', ['Rajoni', 'Ndërprerje', 'Orë', 'Dalje'], [...s.rajonet, gjithsej].map((x) => [x.emri, ...baza(x), numri(x.dalje)])),
    '<p>Orët janë sipas njoftimeve, për të gjitha daljet bashkë: dy dalje të ndalura nga 3 orë japin 6 orë. E njëjta orë e një daljeje numërohet vetëm një herë. Kur bie krejt stacioni, ai numërohet si një dalje, sepse njoftimi nuk thotë gjithmonë cilat linja bien. Te numri i daljeve janë vetëm ato që u ndalën së paku një herë.</p>',
    mungojne.length > 0 && `<p>Këtu mungojnë ${mungojne.length > SHUME ? `${numri(mungojne.length)} njoftime` : 'njoftimet'} që nuk u lexuan ose dolën bosh${mungojne.length > SHUME ? '' : `: ${mungojne.join(', ')}`}.</p>`,
    pa.length > 0 && `<p>Njoftimet nuk përmendën asnjë ndërprerje në ${pa.length > SHUME ? `${pa.length} komuna` : `këto komuna: ${pa.join(', ')}`}. Kjo nuk do të thotë që atje rryma nuk u ndal.</p>`,
    '<p>Të gjithë këta numra i llogarit një komandë e vetme nga arkivi. <a href="https://github.com/pejpeja58-del/pa-rryme/blob/main/script/statistikat.js">Kodi i saj është i hapur.</a></p>',
    '</section>',
  ]
    .filter(Boolean)
    .join('');
}

/** Një vit e merr faqen e vet kur arkivi e ka që nga 1 janari, dhe ka së paku dy muaj për t'u krahasuar. */
export const kaNumra = (s) => s.nga.endsWith('-01-01') && s.muajt.length > 1 && s.gjithsej.dalje > 0 && s.llojet.some(kaMesatare);

/** `vitet` janë vitet që e kanë faqen e vet. */
export const linketEViteve = (vitet) => (vitet.length ? `<p>Kosova me numra: ${vitet.map((v) => `<a href="viti-${v}.html">viti ${v}</a>`).join(', ')}.</p>` : '');

/** Çka hyn te vendet e shabllonit `viti.html`. */
export function vitiMeNumra(s, vitet) {
  const viti = s.nga.slice(0, 4);
  return {
    viti,
    titulli: `viti ${viti} me numra`,
    permbledhja: `${mbaroi(s) ? '' : `Deri më ${meFjale(s.deri)} `}KEDS-i njoftoi ${numri(s.gjithsej.nderprerje)} ndërprerje të planifikuara, në ${s.dite_me_nderprerje} ditë${mbaroi(s) ? ' të vitit' : ''}.`,
    permbajtja: [muajtHtml(s), llojetHtml(s), rajonetHtml(s), tabelatHtml(s)].join('\n'),
    vitet: linketEViteve(vitet.filter((v) => v !== viti)),
  };
}

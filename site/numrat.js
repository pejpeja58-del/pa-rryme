// Faqja „Viti me numra“: titujt, vizatimet dhe tabelat. Numrat i jep script/statistikat.js. Provohet te numrat.test.js.

import { komuna, meFjale, meLink, muaji, numri, rajoni, t } from './gjuha.js';
import { kohezgjatja } from './lagjja.js';

const LLOJET = {
  siguria: () => ({ emri: t('Siguria e sistemit'), titulli: t('Punimet për sigurinë e sistemit zgjatën më&nbsp;së&nbsp;gjati'), sa: (n) => t('{n} ndërprerje, si për mirëmbajtje dhe testime', { n }) }),
  investimi: () => ({ emri: t('Investime'), titulli: t('Punimet për investime zgjatën më&nbsp;së&nbsp;gjati'), sa: (n) => t('{n} ndërprerje, si për kabllo dhe linja të reja', { n }) }),
  pala_e_trete: () => ({ emri: t('Pala e tretë'), titulli: t('Punimet nga pala e tretë zgjatën më&nbsp;së&nbsp;gjati'), sa: (n) => t('{n} ndërprerje për punime të dikujt tjetër', { n }) }),
  kostt: () => ({ emri: t('KOSTT-i'), titulli: t('Punimet nga KOSTT-i zgjatën më&nbsp;së&nbsp;gjati'), sa: (n) => t('{n} ndërprerje te rrjeti i tensionit të lartë', { n }) }),
  null: () => ({ emri: t('Pa lloj të shkruar') }),
};

const PAK = 10; // nga më pak ndërprerje mesatarja nuk thotë asgjë
const SHUME = 12; // lista më e gjatë thuhet vetëm me numër
const NGJYRA = 5; // sa shkallë ka harta
const QYTETET = ['Prishtinë', 'Pejë', 'Prizren', 'Ferizaj', 'Mitrovicë', 'Gjakovë', 'Gjilan']; // emrat që shkruhen te harta

const neOre = (minuta) => Math.round(minuta / 60);
const ore = (minuta) => numri(neOre(minuta));
const nderprerje = (n) => t('{n} ndërprerje', { n });
const perqind = (pjesa, krejt) => `${Math.round((100 * pjesa) / krejt)}%`;
const radhit = (lista, f) => [...lista].sort((a, b) => f(b) - f(a));
const mbaroi = (s) => s.deri.endsWith('-12-31');
const kaMesatare = (x) => Boolean(x.emri && x.nderprerje >= PAK && x.mesatarja);
/** Orët e plota për një dalje, ose null kur komuna ka aq pak ndërprerje sa mesatarja nuk thotë asgjë. */
const oretEKomunes = (x) => (x.nderprerje >= PAK && x.dalje ? neOre(x.minuta_per_dalje) : null);

function muajtHtml(s) {
  const [shumti] = radhit(s.muajt, (x) => x.nderprerje);
  const shtylla = (x) => `<svg${x === shumti ? ' class="verdhe"' : ''} height="${Math.max(2, Math.round((x.nderprerje / shumti.nderprerje) * 128))}"></svg>`;
  const ne = { muaji: muaji(shumti.emri, 'L') };
  return [
    `<section><h2>${mbaroi(s) ? t('Në {muaji} pati më&nbsp;së&nbsp;shumti ndërprerje', ne) : t('Deri tani, në {muaji} pati më&nbsp;së&nbsp;shumti ndërprerje', ne)}</h2>`,
    `<figure><figcaption>${t('Ndërprerje sipas muajit')}</figcaption>`,
    `<div class="muajt" role="img" aria-label="${s.muajt.map((x) => `${muaji(x.emri)} ${x.nderprerje}`).join(', ')}">`,
    ...s.muajt.map((x) => `<span><b>${x.nderprerje}</b>${shtylla(x)}<i>${muaji(x.emri).slice(0, 3)}</i></span>`),
    '</div></figure></section>',
  ].join('');
}

function llojetHtml({ gjithsej: g, llojet }) {
  const lista = radhit(llojet.filter(kaMesatare), (x) => x.mesatarja);
  const [gjate] = lista;
  const vija = (x) => `<svg${x === gjate ? ' class="verdhe"' : ''} width="${Math.round((1000 * x.mesatarja) / gjate.mesatarja) / 10}%" aria-hidden="true"></svg>`;
  return [
    `<section><h2>${LLOJET[gjate.emri]().titulli}</h2>`,
    `<p>${t('Ato ishin {pjesa} e ndërprerjeve dhe {pjesaEOreve} e orëve.', { pjesa: perqind(gjate.nderprerje, g.nderprerje), pjesaEOreve: perqind(gjate.minuta, g.minuta) })} `,
    `${t('Gjysma e të gjitha ndërprerjeve zgjatën deri në {koha}, kurse {pjesa} zgjatën 8 orë ose më shumë.', { koha: kohezgjatja(g.mesorja), pjesa: perqind(g.gjate, g.nderprerje) })}</p>`,
    `<figure><figcaption>${t('Sa zgjati mesatarisht një ndërprerje, sipas njoftimit')}</figcaption><dl class="vijat">`,
    ...lista.map((x) => `<dt><span>${LLOJET[x.emri]().emri}</span> <b>${kohezgjatja(x.mesatarja)}</b></dt><dd>${vija(x)}${LLOJET[x.emri]().sa(x.nderprerje)}</dd>`),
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
    const emri = komuna(x.emri);
    if (!x.nderprerje) return t('{komuna}: njoftimet nuk përmendën asnjë ndërprerje.', { komuna: emri });
    if (oret.get(x.emri) === null) return t('{komuna}: {nderprerje}. Me kaq pak mesatarja nuk thotë asgjë.', { komuna: emri, nderprerje: nderprerje(x.nderprerje) });
    return `${t('{komuna}: {n} orë për një dalje.', { komuna: emri, n: oret.get(x.emri) })} ${t('{nderprerje} te {dalje}.', { nderprerje: nderprerje(x.nderprerje), dalje: t('{n} dalje', { n: x.dalje }) })}`;
  };
  // Te shpjegimi i ngjyrave hyjnë vetëm shkallët që janë te harta, prej më të voglës deri te më e madhja.
  const kutia = (mbushja, fjala) => `<li><svg width="20" height="20" aria-hidden="true"><rect ${mbushja} width="20" height="20"/></svg>${fjala}</li>`;
  const shkallet = Array.from({ length: teDitur.length && shkalla(krejt) }, (_, i) => i + 1).filter((i) => i >= shkalla(Math.min(...teDitur)));
  const prejDeri = (i) => (hapi === 1 ? i - 1 : `${(i - 1) * hapi}–${i * hapi - 1}`);
  return [
    `<figure class="harta" data-prek="${t('Prek një komunë për t’i parë numrat e saj.')}"><figcaption>${t('Orë për një dalje, mesatarisht, sipas komunës')}</figcaption>`,
    `<output>${t('Numrat e secilës komunë janë te tabela në fund.')}</output>`,
    `<svg viewBox="-4 -4 ${kufijte.gjeresia + 8} ${kufijte.lartesia + 8}" role="img" aria-label="${t('Harta e komunave me ngjyrë. Të njëjtat numra janë te tabela „Sipas komunës“.')}">`,
    '<defs><pattern id="pa" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v16"/></pattern></defs>',
    ...komunat.map((x) => `<path ${ngjyra(x.emri)} d="${kufijte.komunat[x.emri].vija}"><title>${teksti(x)}</title></path>`),
    '<path class="zgjedhur" d=""/>',
    ...QYTETET.map((emri) => `<text${oret.get(emri) === null ? '' : ` class="h${shkalla(oret.get(emri))}"`} x="${kufijte.komunat[emri].qendra[0]}" y="${kufijte.komunat[emri].qendra[1] + 12}">${rajoni(emri)}</text>`),
    '</svg><ul class="shkalla">',
    ...shkallet.map((i) => kutia(`class="h${i}"`, i === shkalla(krejt) ? t('{prejDeri} orë', { prejDeri: String(prejDeri(i)) }) : prejDeri(i))),
    teDitur.length < komunat.length ? kutia('fill="url(#pa)"', t('pak ose aspak njoftime')) : '',
    `</ul><p class="burimi">${meLink(t('Kufijtë: [© kontribuesit e OpenStreetMap]'), 'https://www.openstreetmap.org/copyright')}</p></figure>`,
  ].join('');
}

function kuHtml(s, kufijte) {
  const g = s.gjithsej;
  const [gjate] = radhit(s.komunat, (x) => oretEKomunes(x) ?? -1);
  const mesatarisht = { n: neOre(g.minuta_per_dalje) };
  const teksti = [
    t('Linja që e çon rrymën nga stacioni te disa fshatra ose lagje quhet dalje.'),
    t('Gjysma e tyre u ndalën {n} orë ose më pak, disa shumë më gjatë.', { n: neOre(g.mesorja_e_daljes) }),
    oretEKomunes(gjate) !== null && t('Më së gjati u ndalën në komunën {komuna}, mesatarisht {n} orë.', { komuna: komuna(gjate.emri), n: oretEKomunes(gjate) }),
  ];
  return [
    `<section><h2>${mbaroi(s) ? t('Një linjë u ndal mesatarisht {n} orë', mesatarisht) : t('Deri tani një linjë u ndal mesatarisht {n} orë', mesatarisht)}</h2>`,
    `<p>${teksti.filter(Boolean).join(' ')}</p>`,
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
  if (pa_lexuar.length > SHUME) return `<p>${t('Këtu mungojnë {n} njoftime që nuk u lexuan ose dolën bosh.', { n: pa_lexuar.length })}</p>`;
  return `<p>${t('Këtu mungojnë njoftimet që nuk u lexuan ose dolën bosh: {njoftimet}.', { njoftimet: pa_lexuar.map((x) => `${meFjale(x.data)} ${rajoni(x.rajoni)}`).join(', ') })}</p>`;
}

function tabelatHtml(s) {
  const baza = (x) => [numri(x.nderprerje), ore(x.minuta)];
  const meDalje = (x) => [...baza(x), numri(x.dalje), x.dalje ? ore(x.minuta_per_dalje) : '–'];
  const gjithsej = [t('Gjithsej'), ...meDalje(s.gjithsej)];
  const pa = s.komunat.filter((x) => !x.nderprerje).map((x) => komuna(x.emri));
  const KOKAT = [t('Ndërprerje'), t('Orë'), t('Dalje'), t('Orë për dalje')];
  return [
    `<section><h2>${t('Krejt numrat')}</h2>`,
    tabela(t('Sipas muajit'), [t('Muaji'), ...KOKAT.slice(0, 2)], s.muajt.map((x) => [muaji(x.emri), ...baza(x)]), gjithsej.slice(0, 3)),
    tabela(t('Sipas llojit të punimeve'), [t('Lloji'), ...KOKAT.slice(0, 2)], s.llojet.map((x) => [LLOJET[x.emri]().emri, ...baza(x)]), gjithsej.slice(0, 3)),
    tabela(t('Sipas rajonit të KEDS-it'), [t('Rajoni'), ...KOKAT], s.rajonet.map((x) => [rajoni(x.emri), ...meDalje(x)]), gjithsej),
    tabela(t('Sipas komunës'), [t('Komuna'), KOKAT[0], ...KOKAT.slice(2)], radhit(s.komunat, (x) => oretEKomunes(x) ?? x.nderprerje / 1000 - 1).map((x) => [komuna(x.emri), numri(x.nderprerje), numri(x.dalje), oretEKomunes(x) ?? '–'])),
    `<p>${t('Orët janë sipas njoftimeve, për të gjitha daljet bashkë: dy dalje të ndalura nga 3 orë japin 6 orë. E njëjta orë e një daljeje numërohet vetëm një herë. Kur bie krejt stacioni, ai numërohet si një dalje, sepse njoftimi nuk thotë gjithmonë cilat linja bien. Te numri i daljeve janë vetëm ato që u ndalën së paku një herë.')}</p>`,
    `<p>${[
      t('Dalja që i furnizon dy komuna numërohet te të dyja.'),
      s.gjithsej.pa_komune > 0 && t('Te {n} ndërprerje njoftimi nuk e tregon komunën, prandaj ato nuk janë te harta.', { n: s.gjithsej.pa_komune }),
      t('Kur komuna ka më pak se {n} ndërprerje, mesatarja nuk shkruhet.', { n: PAK }),
    ]
      .filter(Boolean)
      .join(' ')}</p>`,
    mungojneHtml(s.pa_lexuar),
    pa.length > 0 &&
      `<p>${pa.length > SHUME ? t('Njoftimet nuk përmendën asnjë ndërprerje në {n} komuna.', { n: pa.length }) : t('Njoftimet nuk përmendën asnjë ndërprerje në këto komuna: {komunat}.', { komunat: pa.join(', ') })} ${t('Kjo nuk do të thotë që atje rryma nuk u ndal.')}</p>`,
    `<p>${meLink(t('Të gjithë këta numra i llogarit një komandë e vetme nga arkivi. [Kodi i saj është i hapur.]'), 'https://github.com/pejpeja58-del/pa-rryme/blob/main/script/statistikat.js')} ${meLink(t('Ndërprerjet një nga një janë te [të dhënat për shkarkim].'), 'shkarko.html')}</p>`,
    '</section>',
  ]
    .filter(Boolean)
    .join('');
}

/** Një vit e merr faqen e vet kur arkivi e ka që nga 1 janari, dhe ka së paku dy muaj për t'u krahasuar. */
export const kaNumra = (s) => s.nga.endsWith('-01-01') && s.muajt.length > 1 && s.gjithsej.dalje > 0 && s.llojet.some(kaMesatare);

/** `vitet` janë vitet që e kanë faqen e vet. */
export const linketEViteve = (vitet) => (vitet.length ? `<p>${t('Kosova me numra: {vitet}.', { vitet: vitet.map((viti) => `<a href="viti-${viti}.html">${t('viti {viti}', { viti })}</a>`).join(', ') })}</p>` : '');

/** Çka hyn te vendet e shabllonit `viti.html`. `kufijte` është data/kufijte.json. */
export function vitiMeNumra(s, vitet, kufijte) {
  const viti = s.nga.slice(0, 4);
  const sa = { nderprerje: t('{n} ndërprerje të planifikuara', { n: s.gjithsej.nderprerje }), dite: t('{n} ditë', { n: s.dite_me_nderprerje }) };
  return {
    titulli: t('Pa Rrymë: viti {viti} me numra', { viti }),
    pershkrimi: t('Sa ndërprerje të planifikuara njoftoi KEDS-i gjatë vitit {viti}: sipas komunës, muajit dhe llojit të punimeve, dhe sa zgjatën.', { viti }),
    h1: t('Viti {viti} me numra', { viti }),
    permbledhja: mbaroi(s) ? t('KEDS-i njoftoi {nderprerje}, në {dite} të vitit.', sa) : t('Deri më {data} KEDS-i njoftoi {nderprerje}, në {dite}.', { ...sa, data: meFjale(s.deri, 'G') }),
    permbajtja: [kuHtml(s, kufijte), muajtHtml(s), llojetHtml(s), tabelatHtml(s)].join('\n'),
    vitet: linketEViteve(vitet.filter((v) => v !== viti)),
  };
}

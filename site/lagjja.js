// Faqja e një vendi: si është rryma tani, kur ndalet prapë, dhe sa herë, sa orë e pse është ndalur deri tani.
// Rregullat e numërimit janë te README.md. Provohet te lagjja.test.js.

import { eShqip, komuna as emriIKomunes, meFjale, muaji, numri, rajoni, t, vendi } from './gjuha.js';
import { adresa, celesiIVendit, ePjesshem, eVendit, iNumerohet, iTakon, stacioniI } from './kerkimi.js';
import { ARSYET, arsyejaHtml, eLexuar, eRadhes, esc, grupet, hollesite, mundDefekt, rreshti, shtoDite, thirrKeds } from './faqja.js';

export const neMinuta = (ora) => Number(ora.slice(0, 2)) * 60 + Number(ora.slice(3));
const neOre = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** "13:00", "13:00 ose 15:00", "12:00, 13:00 ose 15:00". */
const bashkoFjalet = (lista, lidhja) => (lista.length > 1 ? lista.slice(0, -1).join(', ') + lidhja + lista[lista.length - 1] : lista.join());

/** Oraret pa mbivendosje, në minuta: 09:00 deri 12:00 dhe 11:00 deri 13:00 janë katër orë, jo pesë. */
export function bashko(oraret) {
  const dalin = [];
  for (const [nga, deri] of oraret.map((o) => [neMinuta(o.nga), neMinuta(o.deri)]).sort((a, b) => a[0] - b[0])) {
    const fundit = dalin[dalin.length - 1];
    if (fundit && nga <= fundit[1]) fundit[1] = Math.max(fundit[1], deri);
    else dalin.push([nga, deri]);
  }
  return dalin;
}

const meOrar = (oraret) => bashkoFjalet(oraret.map(([nga, deri]) => t('{nga} deri {deri}', { nga: neOre(nga), deri: neOre(deri) })), t(' dhe '));

/** "66 orë e 30 minuta", "45 minuta". */
export function kohezgjatja(minuta) {
  const ore = Math.floor(minuta / 60);
  const mbetja = minuta % 60;
  return [(ore || !mbetja) && t('{n} orë', { n: ore }), mbetja && t('{n} minuta', { n: mbetja })].filter(Boolean).join(t(' e '));
}

/** Ditët nga më e reja: { data, nderprerjet, oraret, minuta }. */
function sipasDites(nderprerjet) {
  const ditet = new Map();
  for (const r of nderprerjet) ditet.set(r.data, [...(ditet.get(r.data) ?? []), r]);
  return [...ditet]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([data, lista]) => {
      const oraret = bashko(lista.flatMap((r) => r.oraret));
      return { data, nderprerjet: lista, oraret, minuta: oraret.reduce((n, [nga, deri]) => n + deri - nga, 0) };
    });
}

const gjithsej = (ditet) => ditet.reduce((n, d) => n + d.minuta, 0);

/** "J06 Zabeli i Ulët" dhe "Zabeli i Ulët" janë e njëjta dalje. */
const emriIDaljes = (emri) => emri?.replace(/^J\s?\d+\s*[-–]?\s*|\s+J\s?\d+$/giu, '').trim();

/**
 * Dalja që u ndal më gjatë: { emri, kodi, ditet, minuta }. Një shtëpi zakonisht e merr rrymën nga një dalje e vetme, prandaj
 * ky numër tregon më mirë se gjithsej sa mund të ketë mbetur ajo pa rrymë. Kur bie krejt stacioni, bien edhe daljet e tij.
 */
function daljaMeGjate(nderprerjet) {
  const daljet = new Map();
  const stacioni = (r) => celesiIVendit(stacioniI(r) ?? '');
  for (const r of nderprerjet) {
    for (const d of r.daljet) {
      const celesi = d.kodi ?? emriIDaljes(d.emri);
      if (!celesi) continue;
      if (!daljet.has(celesi)) daljet.set(celesi, { kodi: d.kodi, emrat: [], stacionet: new Set(), lista: [] });
      const x = daljet.get(celesi);
      if (d.emri && !d.emri.includes('[')) x.emrat.push(emriIDaljes(d.emri));
      x.stacionet.add(stacioni(r));
      x.lista.push(r);
    }
  }
  const krejtStacioni = nderprerjet.filter((r) => !r.daljet.length);
  const [e] = [...daljet.values()]
    .map(({ kodi, emrat, stacionet, lista }) => {
      const ditet = sipasDites([...lista, ...krejtStacioni.filter((r) => stacionet.has(stacioni(r)))]);
      const shpesh = (x) => emrat.filter((y) => y === x).length;
      return { emri: [...emrat].sort((a, b) => shpesh(b) - shpesh(a))[0] ?? null, kodi, ditet: ditet.length, minuta: gjithsej(ditet) };
    })
    .sort((a, b) => b.minuta - a.minuta);
  return e ?? null;
}

/** Historia e vendit nga ndërprerjet që kanë mbaruar. Ajo që KEDS-i e hoqi para se të kalonte dita nuk numërohet. */
export function historia(nderprerjet, h) {
  const tijat = nderprerjet.filter((r) => r.gjendja !== 'hequr' && iNumerohet(r, h));
  const ditet = sipasDites(tijat);
  const muajt = Array.from({ length: 12 }, (_, i) => gjithsej(ditet.filter((d) => Number(d.data.slice(5, 7)) === i + 1)));
  const arsyet = Object.keys(ARSYET)
    .map((lloji) => [lloji, ditet.filter((d) => d.nderprerjet.some((r) => r.lloji === lloji)).length])
    .filter(([, n]) => n)
    .sort((a, b) => b[1] - a[1]);
  return { ditet, minuta: gjithsej(ditet), paOrar: ditet.filter((d) => d.nderprerjet.some((r) => !r.oraret.length)).length, muajt, arsyet, dalja: daljaMeGjate(tijat) };
}

/** A ka mbaruar ndërprerja? Ajo e sotme hyn te historia sapo të kalojë orari i saj. */
export const mbaroi = (r, sot, ora) => r.data < sot || (r.data === sot && r.oraret.every((o) => o.deri <= ora));

/** Ditët e faqes me rreptësinë e historisë. Vendi pa komunë vjen nga vetë njoftimi, prandaj aty mjafton emri. */
const iTij = (r, h) => (h.komunat.length ? iNumerohet(r, h) : iTakon(r, h));

const ePjese = (r, h) => r.shtrirja === 'pjese' || r.vendet.filter((v) => eVendit(v, h)).every((v) => ePjesshem(v, h));

/** Gjendja e sotme e vendit: { fjalia, shtesa?, arsyeja?, lloji?, shiriti? }. Nuk thotë kurrë që rryma ka. */
export function gjendjaSot(dita, h, ora) {
  if (!dita) return { fjalia: t('Për sot nuk kemi të dhëna.') };
  const tijat = dita.nderprerjet.filter((r) => iTij(r, h));
  const g = Object.fromEntries(grupet(tijat, true, ora).map((x) => [x.grupi, x.rreshtat]));
  const pjese = (rreshtat) => rreshtat.every((x) => ePjese(x.r, h));
  if (g.tani) {
    const fundet = [...new Set(g.tani.map((x) => x.koha))];
    const fillimet = g.tani.map(({ r, koha }) => r.oraret.find((o) => o.deri === koha).nga).sort();
    const arsyet = new Set(g.tani.map((x) => x.r.arsyeja));
    const ora = bashkoFjalet(fundet, t(' ose '));
    return {
      fjalia: pjese(g.tani) ? t('Tani një pjesë e vendit nuk ka rrymë. Pritet të kthehet në orën {ora}.', { ora }) : t('Tani nuk ka rrymë. Pritet të kthehet në orën {ora}.', { ora }),
      ...(fundet.length === 1 && { shiriti: { nga: fillimet[0], deri: fundet[0] } }),
      ...(arsyet.size === 1 && { arsyeja: g.tani[0].r.arsyeja, lloji: g.tani[0].r.lloji }),
    };
  }
  if (g.paOrar) return { fjalia: t('Sot ka ndërprerje, por KEDS-i nuk e ka shkruar qartë orarin.') };
  if (g.vone) {
    const mbetur = bashko(g.vone.flatMap((x) => x.r.oraret.filter((o) => o.nga > ora)));
    const oraret = bashkoFjalet(mbetur.map(([nga, deri]) => t('nga {nga} deri në {deri}', { nga: neOre(nga), deri: neOre(deri) })), t(' dhe '));
    return { fjalia: pjese(g.vone) ? t('Sot një pjesë e vendit mbetet pa rrymë {oraret}.', { oraret }) : t('Sot mbetet pa rrymë {oraret}.', { oraret }) };
  }
  if (g.mbaroi) return { fjalia: t('Orari i sotëm mbaroi në orën {ora}.', { ora: g.mbaroi[0].koha }), shtesa: thirrKeds() };
  if (g.hequr) return { fjalia: t('KEDS-i e hoqi ndërprerjen e sotme nga njoftimi.') };
  if (dita.nderprerjet.some((r) => iTakon(r, h))) return { fjalia: t('Një njoftim për sot e ka këtë emër, por nuk dihet a është ky vend.'), shtesa: t('Shikoje më poshtë.') };
  if (h.paNjoftim) return { fjalia: t('Nuk dimë kur ndalet rryma këtu.'), shtesa: t('Njoftimet e KEDS-it nuk e përmendin këtë komunë.') };
  if (h.rajoni && !eLexuar(dita, h.rajoni)) return { fjalia: t('Për sot nuk del asnjë ndërprerje, por lista nuk është e plotë.') };
  return { fjalia: t('Për sot nuk ka ndërprerje të njoftuar.'), shtesa: mundDefekt() };
}

/** Tabela e verdhë e vendit, nën emrin e tij. `neKomune` është sa ndërprerje ka sot krejt komuna. */
export function tabelaHtml(ditet, h, sot, ora, neKomune = 0) {
  const dita = ditet.find((d) => d.data === sot);
  const { fjalia, shtesa, arsyeja, lloji, shiriti } = gjendjaSot(dita, h, ora);
  const radha = eRadhes(ditet.filter((d) => d.data > sot), h, sot, ora, iTij);
  const komuna = emriIKomunes(h.komunat[0]);
  const linku = (teksti) => `<a href="#${esc(adresa({ emri: h.komunat[0], krejt: true }))}">${esc(teksti)}</a>`;
  const ku = h.komunat.length ? t('Komunat {komunat}', { komunat: h.komunat.map(emriIKomunes).join(', ') }) : t('Rajoni {rajoni}', { rajoni: rajoni(h.rajoni) });
  const sotKa = dita?.nderprerjet.some((r) => iTakon(r, h));
  return [
    `<p>${h.komunat.length === 1 ? linku(t('Komuna {komuna}', { komuna })) : esc(ku)}</p>`,
    `<p class="gjendja">${esc(fjalia)}</p>`,
    shiriti && shiritiHtml(shiriti, ora),
    arsyejaHtml({ arsyeja, lloji }),
    shtesa && `<p>${shtesa}</p>`,
    !sotKa && neKomune > 0 && `<p>${t('KEDS-i ndonjëherë i shkruan vetëm rrugët.')} ${linku(t('Shiko krejt komunën ({n} sot)', { n: neKomune }))}</p>`,
    (radha || (!h.paNjoftim && !dita?.vjeter)) && `<p>${radha ? t('E radhës: {radha}.', { radha: esc(radha.teksti) }) : t('Për ditët në vijim deri tani nuk ka ndërprerje të njoftuar.')}</p>`,
  ]
    .filter(Boolean)
    .join('');
}

function shiritiHtml({ nga, deri }, ora) {
  const [a, b, tani] = [nga, deri, ora].map(neMinuta);
  return `<progress max="${b - a}" value="${tani - a}" aria-label="${t('Nisi në orën {nga}, pritet të mbarojë në orën {deri}', { nga, deri })}"></progress><p class="skajet"><span>${nga}</span><span>${t('tani {ora}', { ora })}</span><span>${deri}</span></p>`;
}

/** Ndërprerjet e sotme dhe ato të ditëve në vijim, me nga një titull për secilën ditë. */
export function ditetHtml(ditet, h, sot, ora) {
  const kerkuar = (v) => eVendit(v, h);
  const rreshtat = (lista, d, si) => grupet(lista, d.data === sot, ora).flatMap((g) => g.rreshtat).map((x) => rreshti(x, si)).join('');
  const emri = (data) => [data === sot ? t('Sot') : data === shtoDite(sot, 1) && t('Nesër'), meFjale(data)].filter(Boolean).join(', ');
  const para = ditet.filter((d) => d.data >= sot);
  const sigurt = para.map((d) => [d, d.nderprerjet.filter((r) => iTij(r, h))]).filter(([, lista]) => lista.length);
  const ndoshta = para.map((d) => [d, d.nderprerjet.filter((r) => iTakon(r, h) && !iTij(r, h))]).filter(([, lista]) => lista.length);
  return [
    ...sigurt.map(([d, lista]) => `<section><h2>${emri(d.data)}</h2><ul>${rreshtat(lista, d, { kerkuar, meKomune: false })}</ul></section>`),
    ...ndoshta.map(([d, lista]) => `<section><h2>${t('{dita}, ndoshta edhe kjo', { dita: emri(d.data) })}</h2><p>${t('Emri është te njoftimi, por nuk shihet qartë a është ky vend.')}</p><ul>${rreshtat(lista, d, { meRajon: true })}</ul></section>`),
  ].join('');
}

/** Orët e çdo muaji si shtylla. Lartësia shkruhet si atribut, sepse rregullat e sigurisë së faqes nuk lejojnë stil brenda HTML-së. */
function muajtHtml(muajt) {
  const meSeShumti = Math.max(...muajt);
  const ore = (m) => numri(Math.round(m / 6) / 10);
  const meZe = t('Orë pa rrymë: {muajt}', { muajt: muajt.map((m, i) => m && `${muaji(i + 1)} ${ore(m)}`).filter(Boolean).join(', ') });
  const shtyllat = muajt.map((m, i) => `<span>${m ? `<b>${ore(m)}</b><svg height="${Math.max(2, Math.round((m / meSeShumti) * 96))}"></svg>` : ''}<i>${muaji(i + 1).slice(0, 3)}</i></span>`).join('');
  return `<figure><figcaption>${t('Orë sipas muajit')}</figcaption><div class="muajt" role="img" aria-label="${meZe}">${shtyllat}</div></figure>`;
}

function ditaHtml({ data, nderprerjet, oraret, minuta }, h) {
  // Kur njoftimi e shkruan vetëm emrin e vendit, nuk ka çka të shtohet. Kur shkruan një pjesë të tij, tregohet cila.
  const emrat = [...new Set(nderprerjet.flatMap((r) => r.vendet.filter((v) => eVendit(v, h))))];
  const pari = emrat.slice(0, 4).map((v) => vendi(v, h.komunat)).join(', ');
  const te = emrat.some((v) => v !== h.emri) && (emrat.length > 4 ? t('{emrat} dhe {n} të tjera', { emrat: pari, n: emrat.length - 4 }) : pari);
  // Arsyeja e shkruar shqip del vetëm te shqipja. Te gjuhët e tjera këtu mjafton lloji i punimeve, dhe teksti del kur hapet dita.
  const arsyet = new Set(nderprerjet.map((r) => (eShqip() ? r.arsyeja?.replace(/[.\s]+$/, '') : r.lloji && ARSYET[r.lloji]())).filter(Boolean));
  const teksti = [[oraret.length && meOrar(oraret), te].filter(Boolean).join(', '), ...arsyet].filter(Boolean).join(eShqip() ? '. ' : ', ');
  const brenda = nderprerjet.map((r) => `${nderprerjet.length > 1 && r.oraret.length ? `<p><b>${meOrar(bashko(r.oraret))}</b></p>` : ''}${hollesite(r, (v) => eVendit(v, h))}`).join('');
  return `<li><details><summary><span class="rreshti dita"><b>${meFjale(data)}</b> <b>${minuta ? kohezgjatja(minuta) : t('orar i paqartë')}</b> <span>${esc(teksti)}</span></span></summary><div class="me-shume">${brenda}</div></details></li>`;
}

/** Një vit i historisë. `mungojne` janë ditët kur njoftimi i rajonit nuk u lexua ose doli bosh. */
export function vitiHtml(h, { viti, mungojne, nderprerjet }, sivjet) {
  const { ditet, minuta, paOrar, muajt, arsyet, dalja } = historia(nderprerjet, h);
  const mungesa = mungojne ? `<p>${t('Për {n} ditë të këtij viti njoftimi i rajonit nuk u lexua ose doli bosh.', { n: mungojne })}</p>` : '';
  if (!ditet.length && sivjet) return `<section class="viti"><p>${t('Në vitin {viti} deri tani nuk del asnjë ndërprerje e njoftuar.', { viti })}</p>${mungesa}</section>`;
  if (!ditet.length) {
    const pse = nderprerjet.length ? t('KEDS-i në qytete shpesh i shkruan vetëm rrugët. Kërkoje edhe rrugën tënde.') : t('Atë vit njoftimet nuk përmendën asgjë nga krejt komuna.');
    return `<section class="viti"><h2>${t('Në vitin {viti} nuk del asnjë ndërprerje e njoftuar', { viti })}</h2><p>${t('Kjo nuk do të thotë që rryma nuk u ndal.')} ${pse}</p>${mungesa}</section>`;
  }
  const neDite = (n) => t('{n} ditë', { n });
  const meGjate = dalja && { dalja: esc(dalja.emri ?? t('me kodin {kodi}', { kodi: dalja.kodi })), dite: neDite(dalja.ditet), koha: kohezgjatja(dalja.minuta) };
  const shpjegimi = [
    dalja && dalja.minuta < minuta && `${t('Gjatë këtyre orëve rryma ishte ndalur diku këtu, jo te çdo shtëpi.')} ${t('Më gjatë u ndal dalja {dalja}: {dite}, gjithsej {koha}.', meGjate)}`,
    h.lagje && t('KEDS-i në qytete shpesh i shkruan vetëm rrugët, prandaj mund të ketë pasur edhe ndërprerje që nuk janë këtu. Kërkoje edhe rrugën tënde.'),
    paOrar && t('Te {n} ditë KEDS-i nuk e ka shkruar qartë orarin, prandaj ato orë nuk janë te shuma.', { n: paOrar }),
  ].filter(Boolean);
  const titulli = sivjet
    ? t('{n} ditë me ndërprerje të planifikuara në vitin {viti} deri tani', { n: ditet.length, viti })
    : t('{n} ditë me ndërprerje të planifikuara në vitin {viti}', { n: ditet.length, viti });
  return [
    `<section class="viti"><h2>${titulli}${minuta ? t(', gjithsej {koha}', { koha: kohezgjatja(minuta) }) : ''}</h2>`,
    ...shpjegimi.map((x) => `<p>${x}</p>`),
    muajt.filter(Boolean).length > 2 ? muajtHtml(muajt) : '',
    arsyet.length ? `<p>${t('Arsyet sipas KEDS-it: {arsyet}.', { arsyet: arsyet.map(([lloji, n]) => `${ARSYET[lloji]()} ${neDite(n)}`).join(', ') })}</p>` : '',
    `<ul>${ditet.map((d) => ditaHtml(d, h)).join('')}</ul>${mungesa}</section>`,
  ].join('');
}

// Faqja e një vendi: si është rryma tani, kur ndalet prapë, dhe sa herë, sa orë e pse është ndalur deri tani.
// Rregullat e numërimit janë te README.md. Provohet te lagjja.test.js.

import { adresa, celesiIVendit, ePjesshem, eVendit, iNumerohet, iTakon, stacioniI } from './kerkimi.js';
import { KEDS, MUAJT, eLexuar, eRadhes, esc, grupet, hollesite, meFjale, rreshti, shtoDite } from './faqja.js';

export const ARSYET = { siguria: 'siguria e sistemit', investimi: 'investime', pala_e_trete: 'pala e tretë', kostt: 'KOSTT-i' };

const neMinuta = (ora) => Number(ora.slice(0, 2)) * 60 + Number(ora.slice(3));
const neOre = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** "13:00", "13:00 ose 15:00", "12:00, 13:00 ose 15:00". */
const bashkoFjalet = (lista, lidhja) => (lista.length > 1 ? `${lista.slice(0, -1).join(', ')} ${lidhja} ${lista[lista.length - 1]}` : lista.join());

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

const meOrar = (oraret) => bashkoFjalet(oraret.map(([nga, deri]) => `${neOre(nga)} deri ${neOre(deri)}`), 'dhe');

/** "66 orë e 30 minuta", "45 minuta". */
export function kohezgjatja(minuta) {
  const ore = Math.floor(minuta / 60);
  const mbetja = minuta % 60;
  return [ore && `${ore} orë`, mbetja && `${mbetja} ${mbetja === 1 ? 'minutë' : 'minuta'}`].filter(Boolean).join(' e ') || '0 orë';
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
  const muajt = MUAJT.map((e, i) => gjithsej(ditet.filter((d) => Number(d.data.slice(5, 7)) === i + 1)));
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

/** Gjendja e sotme e vendit: { fjalia, shtesa?, arsyeja?, shiriti? }. Nuk thotë kurrë që rryma ka. */
export function gjendjaSot(dita, h, ora) {
  if (!dita) return { fjalia: 'Për sot nuk kemi të dhëna.' };
  const tijat = dita.nderprerjet.filter((r) => iTij(r, h));
  const g = Object.fromEntries(grupet(tijat, true, ora).map((x) => [x.grupi, x.rreshtat]));
  const pjese = (rreshtat) => (rreshtat.every((x) => ePjese(x.r, h)) ? 'një pjesë e vendit ' : '');
  if (g.tani) {
    const fundet = [...new Set(g.tani.map((x) => x.koha))];
    const fillimet = g.tani.map(({ r, koha }) => r.oraret.find((o) => o.deri === koha).nga).sort();
    const arsyet = new Set(g.tani.map((x) => x.r.arsyeja));
    return {
      fjalia: `Tani ${pjese(g.tani)}nuk ka rrymë. Pritet të kthehet në orën ${bashkoFjalet(fundet, 'ose')}.`,
      ...(fundet.length === 1 && { shiriti: { nga: fillimet[0], deri: fundet[0] } }),
      ...(arsyet.size === 1 && { arsyeja: g.tani[0].r.arsyeja }),
    };
  }
  if (g.paOrar) return { fjalia: 'Sot ka ndërprerje, por KEDS-i nuk e ka shkruar qartë orarin.' };
  if (g.vone) {
    const oraret = bashko(g.vone.flatMap((x) => x.r.oraret.filter((o) => o.nga > ora)));
    return { fjalia: `Sot ${pjese(g.vone)}mbetet pa rrymë ${bashkoFjalet(oraret.map(([nga, deri]) => `nga ${neOre(nga)} deri në ${neOre(deri)}`), 'dhe')}.` };
  }
  if (g.mbaroi) return { fjalia: `Orari i sotëm mbaroi në orën ${g.mbaroi[0].koha}.`, shtesa: `Nëse rryma nuk është kthyer, thirr KEDS-in në ${KEDS}.` };
  if (g.hequr) return { fjalia: 'KEDS-i e hoqi ndërprerjen e sotme nga njoftimi.' };
  if (dita.nderprerjet.some((r) => iTakon(r, h))) return { fjalia: 'Një njoftim për sot e ka këtë emër, por nuk dihet a është ky vend.', shtesa: 'Shikoje më poshtë.' };
  if (h.paNjoftim) return { fjalia: 'Nuk dimë kur ndalet rryma këtu.', shtesa: 'Njoftimet e KEDS-it nuk e përmendin këtë komunë.' };
  if (h.rajoni && !eLexuar(dita, h.rajoni)) return { fjalia: 'Për sot nuk del asnjë ndërprerje, por lista nuk është e plotë.' };
  return { fjalia: 'Për sot nuk ka ndërprerje të njoftuar.', shtesa: `Nëse nuk ke rrymë, mund të jetë defekt. Thirr KEDS-in në ${KEDS}.` };
}

/** Tabela e verdhë e vendit, nën emrin e tij. `neKomune` është sa ndërprerje ka sot krejt komuna. */
export function tabelaHtml(ditet, h, sot, ora, neKomune = 0) {
  const dita = ditet.find((d) => d.data === sot);
  const { fjalia, shtesa, arsyeja, shiriti } = gjendjaSot(dita, h, ora);
  const radha = eRadhes(ditet.filter((d) => d.data > sot), h, sot, ora, iTij);
  const [komuna] = h.komunat;
  const linku = (teksti) => `<a href="#${esc(adresa({ emri: komuna, krejt: true }))}">${esc(teksti)}</a>`;
  const sotKa = dita?.nderprerjet.some((r) => iTakon(r, h));
  return [
    `<p>${h.komunat.length === 1 ? linku(`Komuna ${komuna}`) : esc(h.komunat.length ? `Komunat ${h.komunat.join(', ')}` : `Rajoni ${h.rajoni}`)}</p>`,
    `<p class="gjendja">${esc(fjalia)}</p>`,
    shiriti && shiritiHtml(shiriti, ora),
    arsyeja && `<p>Arsyeja: ${esc(arsyeja)}</p>`,
    shtesa && `<p>${shtesa}</p>`,
    !sotKa && neKomune > 0 && `<p>KEDS-i ndonjëherë i shkruan vetëm rrugët. ${linku(`Shiko krejt komunën (${neKomune} sot)`)}</p>`,
    (radha || !h.paNjoftim) && `<p>${radha ? `E radhës: ${esc(radha.teksti)}.` : 'Për ditët në vijim deri tani nuk ka ndërprerje të njoftuar.'}</p>`,
  ]
    .filter(Boolean)
    .join('');
}

function shiritiHtml({ nga, deri }, ora) {
  const [a, b, tani] = [nga, deri, ora].map(neMinuta);
  return `<progress max="${b - a}" value="${tani - a}" aria-label="Nisi në orën ${nga}, pritet të mbarojë në orën ${deri}"></progress><p class="skajet"><span>${nga}</span><span>tani ${ora}</span><span>${deri}</span></p>`;
}

/** Ndërprerjet e sotme dhe ato të ditëve në vijim, me nga një titull për secilën ditë. */
export function ditetHtml(ditet, h, sot, ora) {
  const kerkuar = (v) => eVendit(v, h);
  const rreshtat = (lista, d, si) => grupet(lista, d.data === sot, ora).flatMap((g) => g.rreshtat).map((x) => rreshti(x, si)).join('');
  const emri = (data) => [data === sot ? 'Sot' : data === shtoDite(sot, 1) && 'Nesër', meFjale(data)].filter(Boolean).join(', ');
  const para = ditet.filter((d) => d.data >= sot);
  const sigurt = para.map((d) => [d, d.nderprerjet.filter((r) => iTij(r, h))]).filter(([, lista]) => lista.length);
  const ndoshta = para.map((d) => [d, d.nderprerjet.filter((r) => iTakon(r, h) && !iTij(r, h))]).filter(([, lista]) => lista.length);
  return [
    ...sigurt.map(([d, lista]) => `<section><h2>${emri(d.data)}</h2><ul>${rreshtat(lista, d, { kerkuar, meKomune: false })}</ul></section>`),
    ...ndoshta.map(([d, lista]) => `<section><h2>${emri(d.data)}, ndoshta edhe kjo</h2><p>Emri është te njoftimi, por nuk shihet qartë a është ky vend.</p><ul>${rreshtat(lista, d, { meRajon: true })}</ul></section>`),
  ].join('');
}

/** Orët e çdo muaji si shtylla. Lartësia shkruhet si atribut, sepse rregullat e sigurisë së faqes nuk lejojnë stil brenda HTML-së. */
function muajtHtml(muajt) {
  const meSeShumti = Math.max(...muajt);
  const ore = (m) => String(Math.round(m / 6) / 10).replace('.', ',');
  const meZe = `Orë pa rrymë: ${muajt.map((m, i) => m && `${MUAJT[i]} ${ore(m)}`).filter(Boolean).join(', ')}`;
  const shtyllat = muajt.map((m, i) => `<span>${m ? `<b>${ore(m)}</b><svg height="${Math.max(2, Math.round((m / meSeShumti) * 96))}"></svg>` : ''}<i>${MUAJT[i].slice(0, 3)}</i></span>`).join('');
  return `<figure><figcaption>Orë sipas muajit</figcaption><div class="muajt" role="img" aria-label="${meZe}">${shtyllat}</div></figure>`;
}

function ditaHtml({ data, nderprerjet, oraret, minuta }, h) {
  // Kur njoftimi e shkruan vetëm emrin e vendit, nuk ka çka të shtohet. Kur shkruan një pjesë të tij, tregohet cila.
  const emrat = [...new Set(nderprerjet.flatMap((r) => r.vendet.filter((v) => eVendit(v, h))))];
  const te = emrat.some((v) => v !== h.emri) && `${emrat.slice(0, 4).join(', ')}${emrat.length > 4 ? ` dhe ${emrat.length - 4} të tjera` : ''}`;
  const arsyet = new Set(nderprerjet.map((r) => r.arsyeja?.replace(/[.\s]+$/, '')).filter(Boolean));
  const teksti = [[oraret.length && meOrar(oraret), te].filter(Boolean).join(', '), ...arsyet].filter(Boolean).join('. ');
  const brenda = nderprerjet.map((r) => `${nderprerjet.length > 1 && r.oraret.length ? `<p><b>${meOrar(bashko(r.oraret))}</b></p>` : ''}${hollesite(r, (v) => eVendit(v, h))}`).join('');
  return `<li><details><summary><span class="rreshti dita"><b>${meFjale(data)}</b> <b>${minuta ? kohezgjatja(minuta) : 'orar i paqartë'}</b> <span>${esc(teksti)}</span></span></summary><div class="me-shume">${brenda}</div></details></li>`;
}

/** Një vit i historisë. `mungojne` janë ditët kur njoftimi i rajonit nuk u lexua ose doli bosh. */
export function vitiHtml(h, { viti, mungojne, nderprerjet }, sivjet) {
  const { ditet, minuta, paOrar, muajt, arsyet, dalja } = historia(nderprerjet, h);
  const mungesa = mungojne ? `<p>Për ${mungojne} ditë të këtij viti njoftimi i rajonit nuk u lexua ose doli bosh.</p>` : '';
  if (!ditet.length && sivjet) return `<section class="viti"><p>Në vitin ${viti} deri tani nuk del asnjë ndërprerje e njoftuar.</p>${mungesa}</section>`;
  if (!ditet.length) {
    const pse = nderprerjet.length ? 'KEDS-i në qytete shpesh i shkruan vetëm rrugët. Kërkoje edhe rrugën tënde.' : 'Atë vit njoftimet nuk përmendën asgjë nga krejt komuna.';
    return `<section class="viti"><h2>Në vitin ${viti} nuk del asnjë ndërprerje e njoftuar</h2><p>Kjo nuk do të thotë që rryma nuk u ndal. ${pse}</p>${mungesa}</section>`;
  }
  const shpjegimi = [
    dalja && dalja.minuta < minuta && `Gjatë këtyre orëve rryma ishte ndalur diku këtu, jo te çdo shtëpi. Më gjatë u ndal dalja ${esc(dalja.emri ?? `me kodin ${dalja.kodi}`)}: ${dalja.ditet} ditë, gjithsej ${kohezgjatja(dalja.minuta)}.`,
    h.lagje && 'KEDS-i në qytete shpesh i shkruan vetëm rrugët, prandaj mund të ketë pasur edhe ndërprerje që nuk janë këtu. Kërkoje edhe rrugën tënde.',
    paOrar && `Te ${paOrar} ditë KEDS-i nuk e ka shkruar qartë orarin, prandaj ato orë nuk janë te shuma.`,
  ].filter(Boolean);
  return [
    `<section class="viti"><h2>${ditet.length} ditë me ndërprerje të planifikuara në vitin ${viti}${sivjet ? ' deri tani' : ''}${minuta ? `, gjithsej ${kohezgjatja(minuta)}` : ''}</h2>`,
    ...shpjegimi.map((x) => `<p>${x}</p>`),
    muajt.filter(Boolean).length > 2 ? muajtHtml(muajt) : '',
    arsyet.length ? `<p>Arsyet sipas KEDS-it: ${arsyet.map(([lloji, n]) => `${ARSYET[lloji]} ${n} ditë`).join(', ')}.</p>` : '',
    `<ul>${ditet.map((d) => ditaHtml(d, h)).join('')}</ul>${mungesa}</section>`,
  ].join('');
}

// Numrat këtu janë të shpikur, aq të vegjël sa të kontrollohen me sy.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { kaNumra, linketEViteve, numri, vitiMeNumra } from './numrat.js';

const x = (emri, nderprerje, minuta, mesatarja, ...dalje) => ({ emri, nderprerje, minuta, mesatarja, ...(dalje.length && { dalje: dalje[0], minuta_per_dalje: dalje[1] }) });
const KUFIJTE = JSON.parse(await readFile(new URL('../data/kufijte.json', import.meta.url), 'utf8'));
// Zveçani ka më pak se dhjetë ndërprerje. Të tjerat, pa këto katër, nuk i përmend asnjë njoftim.
const KOMUNAT = [x('Prishtinë', 300, 36000, 240, 20, 1800), x('Pejë', 1012, 2280, 180, 4, 570), x('Junik', 10, 180, 90, 2, 90), x('Zveçan', 9, 2100, 300, 1, 2100)];
const komunat = (teDhena = KOMUNAT) => Object.keys(KUFIJTE.komunat).map((emri) => teDhena.find((k) => k.emri === emri) ?? x(emri, 0, 0, null, 0, null));
const S = {
  nga: '2026-01-01',
  deri: '2026-12-31',
  dite: 365,
  dite_me_nderprerje: 300,
  pa_lexuar: [{ data: '2026-12-07', rajoni: 'Ferizaj' }],
  komunat: komunat(),
  gjithsej: { ...x(undefined, 1200, 90000, 240, 50, 1800), pa_orar: 1, pa_komune: 7, mesorja: 210, gjate: 180, mesorja_e_daljes: 900 },
  muajt: [x('01', 200, 12000, 220), x('06', 400, 26000, 240), x('09', 600, 52000, 250)],
  rajonet: [x('Prishtinë', 900, 60000, 240, 40, 1500), x('Pejë', 300, 30000, 240, 10, 3000)],
  llojet: [x('siguria', 840, 45000, 180), x('investimi', 340, 44400, 480), x('kostt', 9, 300, 500), x(null, 11, 300, 600)],
};
const pa = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');

test('titujt, përqindjet dhe tabelat vijnë nga numrat', () => {
  const v = vitiMeNumra(S, ['2026'], KUFIJTE);
  assert.equal(v.permbledhja, 'KEDS-i njoftoi 1.200 ndërprerje të planifikuara, në 300 ditë të vitit.');
  const t = pa(v.permbajtja);
  assert.match(t, / Në shtator pati më së shumti ndërprerje /);
  assert.match(t, / Punimet për investime zgjatën më së gjati Ato ishin 28% e ndërprerjeve dhe 49% e orëve\. Gjysma e të gjitha ndërprerjeve zgjatën deri në 3 orë e 30 minuta, kurse 15% zgjatën 8 orë ose më shumë\. /);
  assert.match(t, / Një linjë u ndal mesatarisht 30 orë .* Gjysma e tyre u ndalën 15 orë ose më pak, disa shumë më gjatë\. Më së gjati u ndalën në komunën Prishtinë, mesatarisht 30 orë\. /);
  assert.match(t, / Muaji Ndërprerje Orë janar 200 200 qershor 400 433 shtator 600 867 Gjithsej 1\.200 1\.500 /);
  assert.match(t, / Lloji Ndërprerje Orë Siguria e sistemit 840 750 Investime 340 740 KOSTT-i 9 5 Pa lloj të shkruar 11 5 Gjithsej 1\.200 1\.500 /);
  assert.match(t, / Rajoni Ndërprerje Orë Dalje Orë për dalje Prishtinë 900 1\.000 40 25 Pejë 300 500 10 50 Gjithsej 1\.200 1\.500 50 30 /);
  assert.match(t, / Komuna Ndërprerje Dalje Orë për dalje Prishtinë 300 20 30 Pejë 1\.012 4 10 Junik 10 2 2 Zveçan 9 1 – [^–]+ 0 0 – /);
  assert.match(t, / Te 7 ndërprerje njoftimi nuk e tregon komunën, prandaj ato nuk janë te harta\. /);
  assert.match(t, / mungojnë njoftimet [^:]*: 7 dhjetor Ferizaj\. Njoftimet nuk përmendën asnjë ndërprerje në 34 komuna\. /);
  assert.doesNotMatch(v.permbajtja, /undefined|NaN|null|<!--| style=/);
});

test('harta dhe tabela i japin të njëjtat shifra', () => {
  const { permbajtja } = vitiMeNumra(S, [], KUFIJTE);
  const [, tabela] = permbajtja.split('aria-label="Sipas komunës"');
  const ngaTabela = new Map([...tabela.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([\d.]+)<\/td><td>([\d.]+)<\/td><td>([\d.–]+)<\/td><\/tr>/g)].map(([, emri, ...q]) => [emri, q]));
  const ngaHarta = [...permbajtja.matchAll(/<path (class="h(\d)"|fill="url\(#pa\)") d="([^"]+)"><title>([^:]+): ([^<]+)<\/title>/g)];
  assert.equal(ngaHarta.length, 38);
  assert.equal(ngaTabela.size, 38);
  for (const [, , ngjyra, vija, emri, teksti] of ngaHarta) {
    const [nderprerje, dalje, oret] = ngaTabela.get(emri);
    assert.equal(vija, KUFIJTE.komunat[emri].vija);
    if (nderprerje === '0') assert.equal(teksti, 'njoftimet nuk përmendën asnjë ndërprerje.');
    else if (oret === '–') assert.equal(teksti, `${nderprerje} ndërprerje. Me kaq pak mesatarja nuk thotë asgjë.`);
    else assert.equal(teksti, `${oret} orë për një dalje. ${nderprerje} ndërprerje te ${dalje} dalje.`);
    assert.equal(ngjyra, { Prishtinë: '4', Pejë: '2', Junik: '1' }[emri]); // 9 orë e gjysmë rrumbullakohen në 10
  }
  const shkalla = (html) => pa(html.match(/<ul class="shkalla">.*?<\/ul>/)[0]).trim();
  assert.equal(shkalla(permbajtja), '0–9 10–19 20–29 30–39 orë pak ose aspak njoftime');
  const pakOre = vitiMeNumra({ ...S, komunat: komunat([x('Prishtinë', 30, 1800, 60, 10, 180)]) }, [], KUFIJTE).permbajtja;
  assert.equal(shkalla(pakOre), '3 orë pak ose aspak njoftime'); // vetëm shkallët që janë te harta
  const asnje = vitiMeNumra({ ...S, komunat: komunat([]) }, [], KUFIJTE).permbajtja;
  assert.equal(shkalla(asnje), 'pak ose aspak njoftime');
  assert.doesNotMatch(asnje, /Më së gjati|NaN|undefined|Infinity/);
});

test('vijat dhe shtyllat janë aq të gjata sa numrat e tyre, dhe e verdha është ajo e titullit', () => {
  const { permbajtja } = vitiMeNumra(S, [], KUFIJTE);
  const vijat = [...permbajtja.matchAll(/<dt><span>([^<]+)<\/span> <b>([^<]+)<\/b><\/dt><dd><svg( class="verdhe")? width="([\d.]+)%"/g)].map(([, emri, teksti, eVerdhe, gjatesia]) => [emri, teksti, Number(gjatesia), Boolean(eVerdhe)]);
  assert.deepEqual(vijat, [
    ['Investime', '8 orë', 100, true],
    ['Siguria e sistemit', '3 orë', 37.5, false], // KOSTT-i ka vetëm 9 ndërprerje, dhe lloji i fundit nuk ka emër
  ]);
  assert.deepEqual([...permbajtja.matchAll(/<b>(\d+)<\/b><svg( class="verdhe")? height="(\d+)"/g)].map(([, n, eVerdhe, lartesia]) => [Number(n), Number(lartesia), Boolean(eVerdhe)]), [
    [200, 43, false],
    [400, 85, false],
    [600, 128, true],
  ]);
});

test('viti që nuk ka mbaruar e thotë deri kur janë numrat', () => {
  const teGjitha = Object.keys(KUFIJTE.komunat).map((emri) => x(emri, 20, 600, 60, 2, 300));
  const v = vitiMeNumra({ ...S, nga: '2027-01-01', deri: '2027-09-14', pa_lexuar: [], komunat: teGjitha }, ['2026', '2027'], KUFIJTE);
  assert.equal(v.titulli, 'viti 2027 me numra');
  assert.equal(v.permbledhja, 'Deri më 14 shtator KEDS-i njoftoi 1.200 ndërprerje të planifikuara, në 300 ditë.');
  assert.match(pa(v.permbajtja), / Deri tani një linjë u ndal .* Deri tani, në shtator pati më së shumti ndërprerje /);
  assert.doesNotMatch(v.permbajtja, /mungojnë njoftimet|asnjë ndërprerje në|pak ose aspak/);
  assert.equal(v.vitet, '<p>Kosova me numra: <a href="viti-2026.html">viti 2026</a>.</p>');
});

test('kur mungon shumë, thuhet vetëm sa', () => {
  const t = (n) => pa(vitiMeNumra({ ...S, pa_lexuar: Array.from({ length: n }, () => ({ data: '2026-12-07', rajoni: 'Ferizaj' })) }, [], KUFIJTE).permbajtja);
  assert.match(t(13), / Këtu mungojnë 13 njoftime që nuk u lexuan ose dolën bosh\. /);
  assert.match(t(2), / Këtu mungojnë njoftimet që nuk u lexuan ose dolën bosh: 7 dhjetor Ferizaj, 7 dhjetor Ferizaj\. /);
});

test('faqe marrin vetëm vitet që kanë çka të krahasohet', () => {
  assert.ok(kaNumra(S));
  assert.ok(!kaNumra({ ...S, nga: '2026-03-01' })); // arkivi nis në mes të vitit
  assert.ok(!kaNumra({ ...S, muajt: S.muajt.slice(0, 1) }));
  assert.ok(!kaNumra({ ...S, gjithsej: { ...S.gjithsej, dalje: 0 } }));
  assert.ok(!kaNumra({ ...S, llojet: S.llojet.slice(2) }));
  assert.equal(linketEViteve([]), '');
  assert.deepEqual([7, 999, 3520, 1027050].map(numri), ['7', '999', '3.520', '1.027.050']);
});

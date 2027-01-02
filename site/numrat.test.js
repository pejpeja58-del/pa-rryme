// Numrat këtu janë të shpikur, aq të vegjël sa të kontrollohen me sy.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kaNumra, linketEViteve, numri, vitiMeNumra } from './numrat.js';

const x = (emri, nderprerje, minuta, mesatarja, ...dalje) => ({ emri, nderprerje, minuta, mesatarja, ...(dalje.length && { dalje: dalje[0], minuta_per_dalje: dalje[1] }) });
const S = {
  nga: '2026-01-01',
  deri: '2026-12-31',
  dite: 365,
  dite_me_nderprerje: 300,
  pa_lexuar: [{ data: '2026-12-07', rajoni: 'Ferizaj' }],
  komunat_pa_nderprerje: ['Leposaviq', 'Zubin Potok'],
  gjithsej: { ...x(undefined, 1200, 90000, 240, 50, 1800), pa_orar: 1, mesorja: 210, gjate: 180, mesorja_e_daljes: 900 },
  muajt: [x('01', 200, 12000, 220), x('06', 400, 26000, 240), x('09', 600, 52000, 250)],
  rajonet: [x('Prishtinë', 900, 60000, 240, 40, 1500), x('Pejë', 300, 30000, 240, 10, 3000)],
  llojet: [x('siguria', 840, 45000, 180), x('investimi', 340, 44400, 480), x('kostt', 9, 300, 500), x(null, 11, 300, 600)],
};
const pa = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');

test('titujt, përqindjet dhe tabelat vijnë nga numrat', () => {
  const v = vitiMeNumra(S, ['2026']);
  assert.equal(v.permbledhja, 'KEDS-i njoftoi 1.200 ndërprerje të planifikuara, në 300 ditë të vitit.');
  const t = pa(v.permbajtja);
  assert.match(t, / Në shtator pati më së shumti ndërprerje /);
  assert.match(t, / Punimet për investime zgjatën më së gjati Ato ishin 28% e ndërprerjeve dhe 49% e orëve\. Gjysma e të gjitha ndërprerjeve zgjatën deri në 3 orë e 30 minuta, kurse 15% zgjatën 8 orë ose më shumë\. /);
  assert.match(t, / Një linjë u ndal mesatarisht 30 orë .* gjysma e tyre 15 orë ose më pak/);
  assert.match(t, / Muaji Ndërprerje Orë janar 200 200 qershor 400 433 shtator 600 867 Gjithsej 1\.200 1\.500 /);
  assert.match(t, / Lloji Ndërprerje Orë Siguria e sistemit 840 750 Investime 340 740 KOSTT-i 9 5 Pa lloj të shkruar 11 5 Gjithsej 1\.200 1\.500 /);
  assert.match(t, / Rajoni Ndërprerje Orë Dalje Prishtinë 900 1\.000 40 Pejë 300 500 10 Gjithsej 1\.200 1\.500 50 /);
  assert.match(t, / mungojnë njoftimet [^:]*: 7 dhjetor Ferizaj\. Njoftimet nuk përmendën asnjë ndërprerje në këto komuna: Leposaviq, Zubin Potok\. /);
  assert.doesNotMatch(v.permbajtja, /undefined|NaN|null|<!--| style=/);
});

test('vijat dhe shtyllat janë aq të gjata sa numrat e tyre, dhe e verdha është ajo e titullit', () => {
  const { permbajtja } = vitiMeNumra(S, []);
  const vijat = [...permbajtja.matchAll(/<dt><span>([^<]+)<\/span> <b>([^<]+)<\/b><\/dt><dd><svg( class="verdhe")? width="([\d.]+)%"/g)].map(([, emri, teksti, eVerdhe, gjatesia]) => [emri, teksti, Number(gjatesia), Boolean(eVerdhe)]);
  assert.deepEqual(vijat, [
    ['Investime', '8 orë', 100, true],
    ['Siguria e sistemit', '3 orë', 37.5, false], // KOSTT-i ka vetëm 9 ndërprerje, dhe lloji i fundit nuk ka emër
    ['Pejë', '50 orë', 100, false],
    ['Mesatarja', '30 orë', 60, true],
    ['Prishtinë', '25 orë', 50, false],
  ]);
  assert.deepEqual([...permbajtja.matchAll(/<b>(\d+)<\/b><svg( class="verdhe")? height="(\d+)"/g)].map(([, n, eVerdhe, lartesia]) => [Number(n), Number(lartesia), Boolean(eVerdhe)]), [
    [200, 43, false],
    [400, 85, false],
    [600, 128, true],
  ]);
});

test('viti që nuk ka mbaruar e thotë deri kur janë numrat', () => {
  const v = vitiMeNumra({ ...S, nga: '2027-01-01', deri: '2027-09-14', pa_lexuar: [], komunat_pa_nderprerje: [] }, ['2026', '2027']);
  assert.equal(v.titulli, 'viti 2027 me numra');
  assert.equal(v.permbledhja, 'Deri më 14 shtator KEDS-i njoftoi 1.200 ndërprerje të planifikuara, në 300 ditë.');
  assert.match(pa(v.permbajtja), / Deri tani, në shtator pati më së shumti ndërprerje /);
  assert.doesNotMatch(v.permbajtja, /mungojnë njoftimet|këto komuna/);
  assert.equal(v.vitet, '<p>Kosova me numra: <a href="viti-2026.html">viti 2026</a>.</p>');
});

test('kur mungon shumë, thuhet vetëm sa', () => {
  const shume = Array.from({ length: 13 }, (e, i) => `K${i}`);
  const t = pa(vitiMeNumra({ ...S, pa_lexuar: shume.map(() => ({ data: '2026-12-07', rajoni: 'Ferizaj' })), komunat_pa_nderprerje: shume }, []).permbajtja);
  assert.match(t, / Këtu mungojnë 13 njoftime që nuk u lexuan ose dolën bosh\. Njoftimet nuk përmendën asnjë ndërprerje në 13 komuna\. Kjo nuk do të thotë/);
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

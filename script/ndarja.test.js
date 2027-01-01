// Njoftimet këtu janë të shpikura, por secili ka një formë që KEDS-i e ka përdorur vërtet.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { llojiITitullit, ndaj, rreshtat } from './ndarja.js';

const html = (...rreshta) => rreshta.map((r) => `<p>${r}</p>`).join('\r\n\r\n');
const shkurt = (blloqet) => blloqet.map((b) => [b.lloji, b.rreshtat.length]);

const TITULLI = 'Punime të domosdoshme për siguri të sistemit';
const A = ['Nga TS 110/10 kV Alfa do të ndërpritet:', 'Dalja 10 kV J01 Fusha me kod 11112222 nga ora 09:00 deri 10:00', 'Vendet: Fshati A, Fshati B', 'Arsyeja: Testimi i mbrojtjes'];
const B = ['Nga NS 35/10[kV] Beta do të ndërprehet:', 'Dalja 10[kV] Kodra (kodi: 33334444) nga ora 11:00 deri 12:00', 'Vendet: Fshati C', 'Arsyeja: Ndërrimi i shtyllës'];

test('HTML-ja kthehet në rreshta të pastër', () => {
  assert.deepEqual(rreshtat('<p><strong>P&euml;r&nbsp; &Ccedil;ifllakun</strong><br />Rr.\r\n A &amp; B&#39;s\u200b</p><p>&nbsp;</p>'), ['Për Çifllakun', "Rr. A & B's"]);
});

test('titulli jep llojin për të gjitha blloqet nën të', () => {
  const r = ndaj(html(TITULLI, ...A, ...B, 'Punime nga pala e tretë', ...A));
  assert.deepEqual(shkurt(r), [['siguria', 4], ['siguria', 4], ['pala_e_trete', 4]]);
  assert.deepEqual(r[1].rreshtat, B);
});

test('titujt e shkruar ndryshe', () => {
  for (const [titulli, lloji] of [
    ['Punime te domosdoshme per siguri te sistemit', 'siguria'],
    ['Njoftime për Punime të domosdoshme për siguri të sistemit', 'siguria'],
    ['Punime ne projekte intensive', 'investimi'],
    ['Punime sipas projekteve investive', 'investimi'],
    ['Punime të domosdoshme nga pala e tretë', 'pala_e_trete'],
    ['Punime nga KOSTT-i', 'kostt'],
    ['Punime sipas projektit TS Zona', null],
    ['Arsyeja: Punime në projekte investive', null],
  ]) assert.equal(llojiITitullit(titulli), lloji, titulli);
});

test('numrat dhe yjet mes blloqeve nuk hyjnë askund', () => {
  const r = ndaj(html(TITULLI, '1.', ...A, '2.', ...B, '* * *', 'Punime në projekte investive', '1. ' + A[0], ...A.slice(1)));
  assert.deepEqual(shkurt(r), [['siguria', 4], ['siguria', 4], ['investimi', 4]]);
  assert.equal(r[2].rreshtat[0], A[0]);
});

test('njoftimi i shkruar në një rresht të vetëm', () => {
  const r = ndaj(html(TITULLI, `1. ${A.join(' ')}. 2. ${B.join(' ')}`));
  assert.equal(r.length, 2);
  assert.match(r[1].rreshtat[0], /^Nga NS 35\/10\[kV\] Beta/);
  assert.equal(r[1].rreshtat.at(-1), B[3]);
});

test('"Vendet" dhe "Arsyeja" të ngjitura me fjalën para tyre', () => {
  const [b] = ndaj(html(TITULLI, A[0], A[1] + A[2] + A[3]));
  assert.deepEqual(b.rreshtat, A);
});

test('"vendet" me shkronjë të vogël është po ajo listë', () => {
  const [b] = ndaj(html(TITULLI, A[0], A[1], 'vendet: Fshati A, Fshati B', 'arsyeja: Testimi i mbrojtjes'));
  assert.deepEqual(b.rreshtat, A);
});

test('lista e trafostacioneve nuk hap blloqe të reja', () => {
  const lista = ['Nga TS 35/10kV Gama', 'Në daljen 10 kV J03 Lugu do të ndërpritet: nga ora 10:30 deri në 11:30', '1. TS 10/0.4 kV 11112222001-TS Një', 'NS 10/04[kV] Dy (kodi: 11112222002)', 'TS 20/0.4 kV Tre'];
  assert.deepEqual(shkurt(ndaj(html(TITULLI, ...lista, ...A.slice(2)))), [['siguria', 7]]);
});

test('stacionet e shkruara në mënyra të pazakonta', () => {
  for (const stacioni of ['Nga 35/10[kV] Beta do të ndërprehet:', 'Nga Beta I 35/10 kV do të ndërpritet:', 'Nga stabilimenti Beta 10 [kV] do të ndërpritet:', 'Në TTS 35/10 kV Beta', 'N ga NS 35/10[kV] Beta do të ndërprehet:', 'NgTS TS 110/10(20)kV Beta 2 do të ndërprehet:', 'Stabilimenti 10 [kV] Beta', 'TS Beta III 35/10[kV] Nga dalja 10 kV J07']) {
    const r = ndaj(html(TITULLI, ...A, stacioni, ...B.slice(1)));
    assert.equal(r.length, 2, stacioni);
    assert.equal(r[1].stacioni, null, stacioni);
  }
});

test('dalja pa stacion e merr stacionin e bllokut para saj', () => {
  const r = ndaj(html(TITULLI, ...A, ...B.slice(1)));
  assert.equal(r.length, 2);
  assert.equal(r[1].stacioni, A[0]);
  assert.deepEqual(r[1].rreshtat, B.slice(1));
});

test('blloku pa arsye mbyllet kur nis stacioni tjetër', () => {
  assert.deepEqual(shkurt(ndaj(html(TITULLI, ...A.slice(0, 3), ...B))), [['siguria', 3], ['siguria', 4]]);
});

test('vazhdimi i arsyes dhe vërejtja mbeten te blloku i tyre', () => {
  const r = ndaj(html(TITULLI, ...A.slice(0, 3), 'Arsyeja:', 'Pastrim i trasesë', 'Dalja ka BRRE!', ...B));
  assert.deepEqual(shkurt(r), [['siguria', 6], ['siguria', 4]]);
});

test('stacioni i përmendur te arsyeja nuk hap bllok', () => {
  assert.equal(ndaj(html(TITULLI, ...A.slice(0, 3), 'Arsyeja: Kalimi i ngarkesës nga TS Alfa në TS Beta')).length, 1);
});

test('përsëritja në anglisht kapërcehet', () => {
  const r = ndaj(html(TITULLI, ...A, 'From TS 110/10 kV Alfa', 'The following outage will take place from 09:00 to 10:00', 'TS 10/0.4 kV 11112222001-TS Një', 'Locations: Fshati A', 'Reason: Testing', ...B));
  assert.deepEqual(shkurt(r), [['siguria', 4], ['siguria', 4]]);
});

test('ndërprerja që del vetëm në anglisht merret prej aty', () => {
  const anglisht = ['From TS 35/10 kV Gama will be disconnected:', '10 kV feeder Lugu (Businesses) (code: 51113333) from 07:30 to 08:30.', 'Locations: Kodra Street, Alfa.', 'Reason: Testing.'];
  const pritet = ['Nga TS 35/10 kV Gama do të ndërprehet:', 'Dalja 10 kV Lugu (Bizneset) (kodi: 51113333) nga ora 07:30 deri në ora 08:30.', 'Vendet: Rr. Kodra, Alfa.', 'Arsyeja: Testing.'];
  const r = ndaj(html(TITULLI, ...A, 'Works by third party', '1.', ...anglisht));
  assert.deepEqual(shkurt(r), [['siguria', 4], ['pala_e_trete', 4]]);
  assert.deepEqual(r[1].rreshtat, pritet);
  // Në një rresht të vetëm, nën titullin shqip.
  const [, e] = ndaj(html(TITULLI, 'From TS Gama 35/10(20) [kV], the following will be switched off: 10 kV feeder J21 Lugu, Code 51113333 from 11:00 to 15:00 Locations: Alfa Reason: Testing.', ...A));
  assert.deepEqual([e.lloji, e.rreshtat], ['siguria', ['Nga TS Gama 35/10(20) [kV] do të ndërprehet: Dalja 10 kV J21 Lugu kodi 51113333 nga ora 11:00 deri në ora 15:00', 'Vendet: Alfa', 'Arsyeja: Testing.']]);
  // Pa kod nuk dihet a është përsëritje, prandaj nuk merret.
  assert.equal(ndaj(html(TITULLI, ...A, anglisht[0], '10 kV feeder Lugu from 07:30 to 08:30.', ...anglisht.slice(2))).length, 1);
});

test('njoftimi i zbrazët nuk jep asnjë bllok', () => {
  assert.deepEqual(ndaj('<p>&nbsp;</p>\r\n\r\n<p>&nbsp;</p>'), []);
});

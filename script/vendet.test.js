// Emrat këtu janë të shpikur: Alfa dhe Beta janë fshatra, Filan Fisteku është rrugë, Gazi Pronari është njeri.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { celesiIFjalorit, celesiIFshatit, mbuloEmrat, ndajVendet, rrugetNga } from './vendet.js';

const fshatrat = new Set(['Alfa', 'Betë', 'Gama e Epërme'].map(celesiIFshatit));
const njohura = new Set(['Filan Fisteku', 'Vëllezërit Filani'].map(celesiIFjalorit));
const vendet = (...lista) => ndajVendet(lista, { fshatrat, njohura }).vendet;
const pritje = (...lista) => ndajVendet(lista, { fshatrat, njohura }).pritje;

test('hyrja, kati, lokali dhe numri i shtëpisë nuk mbeten', () => {
  for (const [hyrja, del] of [
    ['Rr. Filan Fisteku obj. 1-Lok-4', 'Rr. Filan Fisteku'],
    ['Rr. Filan Fisteku obj a c-BLL-A-VIII-36', 'Rr. Filan Fisteku'],
    ['Rr. Filan Fisteku 1-K-10-LLAM-B', 'Rr. Filan Fisteku'],
    ['Rr.Filan Fisteku 37/A', 'Rr.Filan Fisteku'],
    ['Rr. Filan Fisteku C-12', 'Rr. Filan Fisteku'],
    ['Lagjja Qendër -76', 'Lagjja Qendër'],
    ['Rr. Mbreti Lir Nr. 1', 'Rr. Mbreti Lir'],
  ]) assert.deepEqual(vendet(hyrja), [del], hyrja);
});

test('numrat që janë pjesë e emrit mbeten', () => {
  for (const v of ['Rr. U.Ç.K', '12 Maji', 'Brigada 123', 'Dardania 2', 'Kodra e Re 3', 'Rr. 28 Nëntori']) assert.deepEqual(vendet(v), [v]);
  assert.deepEqual(vendet('Alfa 1, 2 dhe 3, Betë 1 dhe 2'), ['Alfa 1', 'Alfa 2', 'Alfa 3', 'Betë 1', 'Betë 2']);
  assert.deepEqual(vendet('Rr. Filan Fisteku 11, 82.Rr.Filan Fisteku'), ['Rr. Filan Fisteku', 'Rr.Filan Fisteku']);
});

test('"një pjesë" shkruhet njësoj dhe nuk e fsheh vendin', () => {
  assert.deepEqual(vendet('Zeta (një pjesë), Eta- një pjesë, Teta një pjesë'), ['Zeta (një pjesë)', 'Eta (një pjesë)', 'Teta (një pjesë)']);
  assert.deepEqual(vendet('një pjesë e rr. Filan Fisteku', 'Pjesë të Zetës'), ['një pjesë e rr. Filan Fisteku', 'Pjesë të Zetës']);
});

test('emri i ndërtesës ose i firmës pas rrugës hiqet', () => {
  assert.deepEqual(vendet('Rr. Filan Fisteku Royal Plaza'), ['Rr. Filan Fisteku']);
  assert.deepEqual(vendet('Rr. Filan Fisteku te shkolla'), ['Rr. Filan Fisteku te shkolla']);
});

test('fshati i njohur mbetet, njeriu pas tij jo', () => {
  assert.deepEqual(vendet('Alfa Arifaj', 'Beta-Alfa', 'Gama e Epërme'), ['Alfa Arifaj', 'Beta-Alfa', 'Gama e Epërme']);
  assert.deepEqual(vendet('Alfa Gazi Pronari', 'Beta - Gazi Pronari'), ['Alfa', 'Beta']);
  assert.deepEqual(pritje('Alfa Company', 'Lagjja Alfa-Gazi Pronari', 'Gazi Pronari'), ['Alfa Company', 'Lagjja Alfa-Gazi Pronari', 'Gazi Pronari']);
});

test('fshati i fjalorit nuk pret, edhe pse duket si emër e mbiemër', () => {
  assert.deepEqual(ndajVendet(['Babaj Bokës, Guri Kuq (një pjesë), Babaj Fisteku']), { vendet: ['Babaj Bokës', 'Guri Kuq (një pjesë)'], pritje: ['Babaj Fisteku'] });
  assert.deepEqual(vendet('Palaj.Stanovci i ulet', 'Lagj.Zeta, lagj, si', 'Prof.Filan'), ['Palaj', 'Stanovci i ulet', 'Lagj.Zeta', 'Prof.Filan']);
});

test('ndërtesat publike nuk ngatërrohen me njerëz', () => {
  for (const v of ['Fakulteti Filozofik', 'Kisha Ortodokse', 'Stacioni Hekurudhor', 'Zeta Shkolla', 'Zeta-Kulla', 'KFOR-i']) assert.deepEqual(vendet(v), [v]);
});

test('mbetjet që nuk janë vende hiqen', () => {
  assert.deepEqual(ndajVendet(['TSB-15, Lok/5, 7/2, III, Hy. A, Zeta Fk.2196.01, Nr.13, dhe Eta'], { fshatrat }), { vendet: ['Eta'], pritje: [] });
  assert.deepEqual(vendet('Zeta 1. Arsyeja e shkyçjes: Punime'), ['Zeta 1']);
});

test('rruga e mësuar nga një njoftim nuk e mban emrin e ndërtesës', () => {
  assert.deepEqual(rrugetNga(['Rr. Filan Fisteku Royal Plaza', 'Rrugët: Dy Emra'], njohura), ['filan fisteku', 'dy emra']);
});

test('centralet dhe konsumatorët në fund të listës nuk i humbin vendet', () => {
  assert.deepEqual(vendet('Zeta, Eta si dhe BRRE Gazi Solar'), ['Zeta', 'Eta']);
  assert.deepEqual(vendet('Zeta, Eta dhe Gazi Solar-BRRE.'), ['Zeta', 'Eta']);
  assert.deepEqual(vendet('5 konsumatorë komercialë në rrugën Filan Fisteku'), ['rrugën Filan Fisteku']);
  assert.deepEqual(vendet('Konsumatorë pjesërisht në rrugët (Filan Fisteku, Dy Emra dhe Zeta)'), ['Filan Fisteku', 'Dy Emra', 'Zeta']);
});

test('bizneset e përmendura pas fshatit nuk e marrin fshatin me vete', () => {
  assert.deepEqual(vendet('Një pjesë e fshatit Alfa dhe disa konsumatorë komercialë të fshatit Beta, Zeta'), ['Një pjesë e fshatit Alfa', 'Zeta']);
  assert.deepEqual(vendet('Zeta, Eta dhe konsumatorët komercialë të kësaj dalje 10 kV'), ['Zeta', 'Eta']);
  assert.deepEqual(vendet('Zona e Re - dalje që përfshin konsumatorë komercialë'), ['Zona e Re']);
  assert.deepEqual(vendet('Zeta dhe 3 konsumatorë'), ['Zeta']);
});

test('kllapa që mbyllet pa u hapur nuk e bën listën një emër të vetëm', () => {
  assert.deepEqual(vendet('rr. Filan Fisteku, Alfa, Zeta),'), ['rr. Filan Fisteku', 'Alfa', 'Zeta']);
  assert.deepEqual(vendet('Alfa (një pjesë), Zeta), Eta'), ['Alfa (një pjesë)', 'Zeta', 'Eta']);
});

test('"Lagje e re" është lagje, kurse "lagjet" është titull i listës', () => {
  assert.deepEqual(vendet('Alfa, Lagje e re, Zeta'), ['Alfa', 'Lagje e re', 'Zeta']);
  assert.deepEqual(vendet('lagjet: Zeta, Eta'), ['Zeta', 'Eta']);
  assert.deepEqual(vendet('Komuna obj. e reja, obj. e reja Zeta'), ['Komuna objektet e reja', 'objektet e reja Zeta']);
});

test('emri me inicial mund të jetë njeri, prandaj pret', () => {
  const njerez = ['A. Pronari', 'M.Pronari', 'L. Pronari', 'Gazi A', 'Gazi A Pronari', 'Gazi A. Pronari', 'Gazi E Pronari'];
  assert.deepEqual(ndajVendet([njerez.join(', ')]), { vendet: [], pritje: njerez });
  // Edhe kur mbiemri është njëkohësisht emër fshati.
  assert.deepEqual(ndajVendet(['M. Berisha, L. Berisha']).vendet, []);
  // Shkurtesat e fshatrave, rrugëve dhe lagjeve që janë te fjalori nuk presin, dhe nyja me shkronjë të madhe nuk është inicial.
  const vende = ['D. Dubnica', 'N. Tereza', 'L. Mati', 'Kodra E Madhe', 'Kroji I Ri', 'Zabeli I Sahit Agës'];
  assert.deepEqual(ndajVendet([vende.join(', ')]), { vendet: vende, pritje: [] });
});

test('lista e firmave nuk është listë vendesh', () => {
  assert.deepEqual(ndajVendet(['Alfa, Bizneset: Pastrimi, Mulliri i Ri, Rr. Filan Fisteku, "Beta" 24 Maji']).vendet, ['Alfa', 'Rr. Filan Fisteku']);
  assert.deepEqual(vendet('Alfa', 'bizneset përgjatë rrugës Alfa-Beta', 'Zeta'), ['Alfa', 'përgjatë rrugës Alfa-Beta', 'Zeta']);
});

test('ndërtesa te një lagje me numër shkruhet si lagjja', () => {
  assert.deepEqual(vendet('Mati 1 Filani', 'Dardania 1'), ['Mati 1', 'Dardania 1']);
});

test('te dalja mbulohet njeriu, jo fshati', () => {
  assert.equal(mbuloEmrat('J07 Babaj Bokës').teksti, 'J07 Babaj Bokës');
  assert.equal(mbuloEmrat('J08 Filan Fisteku').teksti, 'J08 […]');
});

test('tensioni te arsyeja mbetet, telefoni jo', () => {
  assert.equal(mbuloEmrat('Punime në TS 110/35/10 kV Zeta, tel. 044/123-456').teksti, 'Punime në TS 110/35/10 kV Zeta, tel. […]');
});

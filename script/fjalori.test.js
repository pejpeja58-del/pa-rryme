// Fshatrat dhe rrugët janë të vërteta, nga data/vendet.json e data/rruget.json. Filan Fisteku është i shpikur.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { celesiIVendit } from '../site/kerkimi.js';
import { FJALORI, eshteVend, lidhVendet, ndertoFjalorin, paPerseritje } from './fjalori.js';

const lexo = async (emri) => JSON.parse(await readFile(new URL(`../data/${emri}.json`, import.meta.url), 'utf8'));
const DALJA = [{ emri: 'Lugu', kodi: '11112222', tensioni: '10 kV' }];
const lidh = (stacioni, vendet, daljet = DALJA) => lidhVendet({ stacioni: stacioni && `TS 35/10 kV ${stacioni}`, daljet, vendet });
/** Vendet dhe komunat në një rresht, që rastet të lexohen lehtë. */
const shkurt = (...hyrja) => {
  const { vendet, komunat } = lidh(...hyrja);
  return `${vendet.join(', ')} | ${komunat.join(', ')}`;
};

test('i njëjti vend ka një emër, sido që ta shkruajë KEDS-i', () => {
  for (const [stacioni, shkrimet, del] of [
    ['Fushë Kosova', ['Vragoli', 'Vragolli', 'Vragolia', 'Fsh. Vragoli', 'FSH.VRAGOLI'], 'Vragoli | Fushë Kosovë'],
    ['Deçani', ['Gramaçel', 'Gramaqel', 'Gramaqeli'], 'Gramaçel | Deçan'],
    ['Mazgiti', ['Prugoc', 'Prugovc', 'Prugovci', 'fsh.Prugovc'], 'Prugoc | Prishtinë'],
    ['Gjakova I', ['Kralan', 'Krelan', 'Krlan'], 'Kralan | Gjakovë'],
    ['Prishtina 7', ['Llapllasellë', 'Llapna sellë', 'Llapnasella', 'Laplje Selo'], 'Llapllasellë | Graçanicë'],
    ['Podujeva', ['Lupç i Poshtëm', 'Lupqi i Ulët', 'Lupq I ulet', 'Lupqi i Posh'], 'Lupç i Poshtëm | Podujevë'],
    ['Klina', ['Krushevë e Madhe', 'Krusheva E Madhe', 'fshati Krushevë e Madhe'], 'Krushevë e Madhe | Klinë'],
    ['Mazgiti', ['Mazgit', 'Fsh. M A Z G I T', 'Mazgiti'], 'Mazgit | Obiliq'],
  ]) {
    for (const shkrimi of shkrimet) assert.equal(shkurt(stacioni, [shkrimi]), del, shkrimi);
    assert.equal(shkurt(stacioni, shkrimet), del);
  }
});

test('"një pjesë" ruhet, dhe mbaresa e saj nuk e fsheh vendin', () => {
  for (const [stacioni, hyrja, del] of [
    ['Klina', 'një pjesë e Klinës', 'Klinë (një pjesë)'],
    ['Skenderaj', 'një pjesë e Skenderajt', 'Skenderaj (një pjesë)'],
    ['Prizreni 1', 'Pjesë të Zhurit', 'Zhur (një pjesë)'],
    ['Klina', 'një pjesë e Krushevës së Madhe', 'Krushevë e Madhe (një pjesë)'],
    ['Fushë Kosova', 'Një pjesë e qytetit të Fushë-Kosovës', 'Fushë Kosovë (një pjesë)'],
    ['Shtërpca', 'Një pjesë e Shtërpcës te Shkolla', 'Shtërpcë te Shkolla (një pjesë)'],
    ['Lipjani', 'Pjesë e Rrezes (Leletiqit)', 'Leletiq (një pjesë)'],
  ]) assert.deepEqual(lidh(stacioni, [hyrja]).vendet, [del]);
  assert.deepEqual(lidh('Prizreni 1', ['Zhur (një pjesë)', 'Zhur']).vendet, ['Zhur']);
});

test('pjesa pas fshatit mbetet, me një shkrim', () => {
  assert.equal(shkurt('Prishtina 5', ['Barileva te shkolla']), 'Barilevë te shkolla | Prishtinë');
  assert.equal(shkurt('Mazgiti', ['Hade-Miniera', 'Hade – Miniera']), 'Hade - Miniera | Obiliq');
  assert.equal(shkurt('Deçani', ['Vranoci I Vogel', 'Vranoc i Vogël']), 'Vranoc i Vogël | Pejë');
  assert.equal(shkurt('Prizreni 1', ['Nasheci I', 'Nasheci II']), 'Nashec I, Nashec II | Prizren');
  // Lagjja e shkruar para fshatit e ruan emrin e vet.
  assert.equal(shkurt('Skenderaj', ['Lagjja Filani - Llaushë']), 'Lagjja Filani - Llaushë | Skenderaj');
  assert.equal(shkurt('Skenderaj', ['Lagjja Filani-Turiqevcë']), 'Lagjja Filani - Turiçec | Skenderaj');
  // Dy fshatra pa presje mes tyre ndahen, kur janë në një komunë.
  assert.equal(shkurt('Prishtina 7', ['Graçanicë Preoc', 'Graçanicë Llapna sellë']), 'Graçanicë, Preoc, Llapllasellë | Graçanicë');
  assert.equal(shkurt('Skenderaj', ['Ozdrim-Vojnik (një pjesë)']), 'Ozdrim (një pjesë), Vajnikë (një pjesë) | Skenderaj');
  assert.equal(shkurt('Lipjani', ['Magjistralja Prishtinë - Ferizaj']), 'Magjistralja Prishtinë - Ferizaj | Lipjan');
});

test('i njëjti emër në disa komuna: vendosin stacioni, pastaj fshatrat e tjerë', () => {
  assert.equal(shkurt('Klina', ['Drenoci']), 'Drenoc | Klinë');
  assert.equal(shkurt('Prishtina 5', ['Drenovc']), 'Drenoc | Prishtinë');
  assert.deepEqual(lidh('Malisheva', ['Drenoc', 'Balincë', 'Bubavec']).komunat, ['Malishevë']);
  assert.deepEqual(lidh('Malisheva', ['Drenoc', 'Mrasor', 'Polluzhë']).komunat, ['Rahovec']);
  // I njëjti çelës, dy fshatra: vendos shkrimi.
  assert.equal(shkurt('Prizreni 3', ['Reçan']), 'Reçan | Prizren');
  assert.equal(shkurt('Prizreni 3', ['Reqan']), 'Reqan | Suharekë');
  assert.deepEqual(paPerseritje(['Reçan', 'Reqan']), ['Reçan', 'Reqan']);
});

test('tri fshatra të një komune vlejnë më shumë se tabela e stacioneve', () => {
  const vitia = ['Gjylekar', 'Lubishtë', 'Ramnishtë'];
  assert.deepEqual(lidh('Gurrakoci', vitia).komunat, ['Viti']);
  assert.deepEqual(lidh('Gurrakoci', vitia.slice(1)).komunat, []);
});

test('kur asgjë nuk e tregon komunën, ajo mbetet bosh', () => {
  assert.equal(shkurt('Palaj', ['Zona Industriale']), 'Zona Industriale | ');
  assert.equal(shkurt(null, ['Drenoc']), 'Drenoc | ');
  assert.deepEqual(lidh(null, ['Drenoc', 'Bubavec']).komunat, ['Malishevë']);
});

test('pa asnjë fshat e tregon stacioni, kur mundet', () => {
  assert.deepEqual(lidh('Ferizaj 1', ['Rr. Filan Fisteku', 'te xhamia']).komunat, ['Ferizaj']);
  assert.deepEqual(lidh('Ferizaj 1', ['te xhamia']).komunat, []);
  assert.deepEqual(lidh('Gjakova 2', ['te xhamia']).komunat, ['Gjakovë']); // stacion me një komunë
  assert.deepEqual(lidh('Kllokoti', [], []).komunat, ['Kllokot', 'Viti', 'Gjilan']); // bie krejt stacioni
  assert.deepEqual(lidh('Kllokoti', []).komunat, []);
});

test('pa asnjë fshat, lagjja e qytetit të stacionit e tregon komunën', () => {
  for (const v of ['Kurila 2', 'Kurilla 3 (një pjesë)', 'Lagjja Ortakolli', 'Ortakoll IV', 'Qendra e qytetit', 'Dardania 2']) assert.deepEqual(lidh('Prizreni 1', [v, 'te ura']).komunat, ['Prizren'], v);
  // Kur lagjja nuk është e atij qyteti, komuna mbetet bosh, edhe kur stacioni e furnizon edhe qytetin tjetër.
  assert.deepEqual(lidh('Ferizaj 1', ['Kurila 2']).komunat, []);
  assert.deepEqual(lidh('Vushtrria 2', ['Tavnik']).komunat, []);
});

test('lagjja e qytetit ka një emër, kur dihet komuna', () => {
  const del = { 'një pjesë e Arbërisë': 'Arbëria (një pjesë)', 'Lagjja Arbëria - 3': 'Arbëria 3', Qendresa: 'Qëndresa', 'Lagjja Ulpiana': 'Ulpiana' };
  for (const [shkrimi, emri] of Object.entries(del)) assert.equal(shkurt('Prishtina 3', [shkrimi]), `${emri} | Prishtinë`, shkrimi);
  assert.equal(shkurt('Prizreni 1', ['Lagjja Ortakolli', 'Ortokolli', 'Ortakolli 2']), 'Ortakoll, Ortakoll 2 | Prizren');
  // Në një qytet tjetër i njëjti shkrim nuk preket, dhe rruga me emrin e lagjes mbetet rrugë.
  assert.equal(shkurt('Gjakova 2', ['Ortakolli 2']), 'Ortakolli 2 | Gjakovë');
  assert.equal(shkurt('Prizreni 1', ['Rr. Bajram Curri']), 'Rr. Bajram Curri | Prizren');
});

test('kodi i daljes e tregon stacionin, kur njoftimi ia shkruan emrin gabim', () => {
  const dalja = (kodi) => lidh('Prishtina 1', ['Rr. Filan Fisteku', 'Dardania'], [{ emri: 'Lugu', kodi, tensioni: '20 kV' }]).komunat;
  assert.deepEqual(dalja('10012999'), ['Fushë Kosovë']);
  assert.deepEqual(dalja('10000999'), ['Prishtinë']);
});

test('rrugët shkruhen njësoj', () => {
  const rruget = (...v) => lidh('Ferizaj 1', v).vendet;
  assert.deepEqual(rruget('rr.Skenderbeu', 'Skënderbeu', 'RR. SKËNDERBEU', 'rrugën Skënderbeu'), ['Rr. Skënderbeu']);
  assert.deepEqual(rruget('Nëna Terezë', 'N. Tereza', 'Ismajl Qemajli'), ['Rr. Nënë Tereza', 'Rr. Ismail Qemali']);
  assert.deepEqual(rruget('Rr. .Filan Fisteku', 'L. Pejës', 'Rr. Lidhja E Pejes'), ['Rr. Filan Fisteku', 'Rr. Lidhja e Pejës']);
  assert.deepEqual(rruget('Rr. Rruga Filan Fisteku', 'rr. Lagjja Filani', 'Rr. Magj. Alfa-Beta (një pjesë)', 'Rr. Sheshi i Alfës'), ['Rr. Filan Fisteku', 'Lagjja Filani', 'Magj. Alfa-Beta (një pjesë)', 'Sheshi i Alfës']);
  assert.deepEqual(rruget('një pjesë e rrugës Filan Fisteku', 'e Prishtinës', 'Rruga e Dëshmorëve', 'Rruga A'), ['Rr. Filan Fisteku (një pjesë)', 'Rr. e Prishtinës', 'Rruga e Dëshmorëve', 'Rruga A']);
  assert.deepEqual(rruget('Rr.487 Filan Fisteku', '4 Filan Fisteku', 'Filan Fisteku'), ['Rr. Filan Fisteku']);
  assert.deepEqual(rruget('28 Nëntori', 'Rr. 500 28 Nëntori', '12 Qershori', '4 Llullat'), ['Rr. 28 Nëntori', '12 Qershori', '4 Llullat']);
  assert.deepEqual(rruget('Dardanija', 'Lagja Dardania', 'Dardanija 2', 'lagj.Filani', 'Lagja e Re'), ['Dardania', 'Dardania 2', 'Lagjja Filani', 'Lagjja e Re']);
});

test('njeriu nuk bëhet fshat', () => {
  // Marina, Mirusha dhe Petriti janë edhe fshatra.
  assert.equal(shkurt('Skenderaj', ['Marin Barleti']), 'Rr. Marin Barleti | Skenderaj');
  assert.equal(shkurt('Klina', ['Mirush Filani']), 'Mirush Filani | Klinë');
  assert.equal(shkurt('Kamenica', ['Petrit Filani']), 'Petrit Filani | Kamenicë');
  for (const v of ['Babaj Bokës', 'Guri Kuq (një pjesë)', 'Kushnin-Lez', 'Lepaja - Bajqinë']) assert.ok(eshteVend(v), v);
  // Berisha dhe Kolla janë fshatra, por këtu janë emra familjesh e njerëzish.
  assert.equal(shkurt('Malisheva', ['Berisha', 'Lagjja Berisha', 'F. Berisha']), 'Berishë, Lagjja Berisha, F. Berisha | Malishevë');
  assert.equal(shkurt('Vushtrria 2', ['Kolë Filani']), 'Kolë Filani | Vushtrri');
  assert.equal(shkurt('Gjakova 2', ['Lagjja Brekoc', 'Lagjja Brekoci']), 'Brekoc, Lagjja Brekoci | Gjakovë');
  assert.equal(shkurt('Besia', ['F.prugovc']), 'Prugoc | Prishtinë');
  // Edhe kur të dyja fjalët janë fshatra të një komune, pa vizë mund të jetë emër e mbiemër.
  for (const v of ['Filan Fisteku', 'Burim Filani', 'Besa Koliqi', 'Mirusha Berisha', 'Marin Barleti', 'Grashticë Radashec']) assert.ok(!eshteVend(v), v);
  assert.equal(shkurt('Prishtina 5', ['Besa Koliqi']), 'Besa Koliqi | Prishtinë');
});

test('emri që fjalori nuk e njeh pastrohet, por nuk ndërron', () => {
  const { vendet } = lidh('Palaj', ['KUVENDI I GAMËS', 'EULEX', 'F. e Letrës', 'te ura', 'Te Ura', 'Fsh. Alfava', 'Alfavë', 'Betasi I', 'Betasi 1', 'Betasi II', 'Kodra E Gamës']);
  assert.deepEqual(vendet, ['Kuvendi i Gamës', 'EULEX', 'F. e Letrës', 'Te ura', 'Alfavë', 'Betasi I', 'Betasi II', 'Kodra e Gamës']);
});

test('rezultati nuk ndryshon kur kalon dy herë', () => {
  for (const [stacioni, vendet] of [
    ['Skenderaj', ['një pjesë e Skenderajt', 'Te Xhamia - Burojë', 'Broj', 'Marin Barleti', 'lagj. e Re']],
    ['Prizreni 3', ['Reçani', 'Reqan', 'Dardani 2', '4 Filan Fisteku', 'rr. e Tiranës']],
  ]) {
    const nje = lidh(stacioni, vendet);
    assert.deepEqual(lidh(stacioni, nje.vendet), nje);
  }
});

test('skedarët e fjalorit janë në rregull', async () => {
  const [vendet, rruget, stacionet, skema] = await Promise.all(['vendet', 'rruget', 'stacionet', 'skema'].map(lexo));
  const komunat = Object.keys(vendet);
  assert.equal(komunat.length, 38);
  assert.deepEqual(skema.$defs.komuna.enum, komunat);
  for (const [komuna, lista] of Object.entries(vendet)) {
    // Një shkrim i takon vetëm një vendi, dhe shkrimi që rregulla e njeh vetë nuk ka pse të shkruhet.
    const celesat = Object.entries(lista).flatMap(([emri, tjera]) => [emri, ...tjera].map(celesiIVendit));
    assert.deepEqual(celesat.filter((k, i) => celesat.indexOf(k) !== i), [], komuna);
    for (const emri of Object.keys(lista)) {
      assert.match(emri, /^\p{Lu}[\p{L}\s\d-]+$/u);
      assert.equal(lidhVendet({ stacioni: null, daljet: DALJA, vendet: [emri] }).vendet[0], emri);
    }
  }
  for (const [emri, { qyteti, tjera = [] }] of Object.entries(stacionet)) for (const komuna of [qyteti, ...tjera].filter(Boolean)) assert.ok(komunat.includes(komuna), `${emri}: ${komuna}`);
  for (const k of ndertoFjalorin({}, rruget).rruget.keys()) assert.ok(!FJALORI.vendet.has(k), k);
});

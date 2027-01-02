// Ndërprerjet këtu janë të shpikura, edhe kodet. Vendet janë të vërteta vetëm te provat e fjalorit.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { adresa, celesi, celesiIVendit, eKerkuar, ePjesshem, filtro, iNumerohet, iTakon, kaKerkim, kerko, ndertoIndeksin, ngaAdresa } from './kerkimi.js';

const lexo = async (emri) => JSON.parse(await readFile(new URL(`../data/${emri}.json`, import.meta.url), 'utf8'));
const [komunat, vendet, lagjet, skema] = await Promise.all(['komunat', 'vendet', 'lagjet', 'skema'].map(lexo));
const FJALORI = ndertoIndeksin({ komunat, vendet, lagjet });

const nderprerja = (ndryshe = {}) => ({ id: 'a', rajoni: 'Pejë', stacioni: 'TS 110/10 kV Gama', vendet: ['Alfa', 'Beta e Epërme', 'Rr. Filan Fisteku', 'Çelta', 'Dardania 2'], komunat: ['Istog'], ...ndryshe });
const paTheks = (t) => t.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const emri = (h) => h && `${h.emri}, ${h.krejt ? 'krejt' : h.komunat.join('+')}`;
const iPari = (q, si) => emri(kerko(FJALORI, q, si)[0]);

test('lagjet dalin të parat, ashtu si i shkruajnë njerëzit', () => {
  const provat = {
    'bregu i diellit': 'Kodra e Diellit, Prishtinë',
    vranjevc: 'Kodra e Trimave, Prishtinë',
    dragodan: 'Arbëria, Prishtinë',
    'lagja e muhaxhereve': 'Lagjja e Muhaxherëve, Prishtinë',
    ortakolli: 'Ortakoll, Prizren',
    bazhdarhanja: 'Bazhdarhane, Prizren',
    'asllan qeshme': 'Asllan Çeshma, Pejë',
    kapeshnica: 'Kapeshnicë, Pejë',
    'dardania peje': 'Dardania, Pejë',
    qabrat: 'Çabrat, Gjakovë',
    'blloku i ri': 'Blloku i Ri, Gjakovë',
    'dheu i bardhe': 'Dheu i Bardhë, Gjilan',
    'zabeli i sahit ages': 'Zabeli i Sahit Agës, Gjilan',
    'halit ibishi': 'Halit Ibishi, Ferizaj',
    tavniku: 'Tavnik, Mitrovicë',
  };
  // Një qytet tjetër mund ta marrë një ditë të njëjtën lagje, prandaj i pari duhet të jetë emri, jo patjetër ky qytet.
  for (const [q, pritet] of Object.entries(provat)) {
    const gjetur = kerko(FJALORI, q);
    assert.equal(gjetur[0]?.emri, pritet.split(', ')[0], q);
    assert.ok(gjetur.some((h) => emri(h) === pritet), q);
  }
});

test('ë, ç, mbaresa dhe një shkronjë gabim nuk e fshehin vendin', () => {
  assert.equal(iPari('peje'), 'Pejë, krejt');
  assert.equal(iPari('Pejës'), 'Pejë, krejt');
  assert.equal(iPari('në Istogun'), 'Istog, krejt');
  assert.equal(iPari('komuna e deqanit'), 'Deçan, krejt');
  assert.equal(iPari('fshati vragolli'), 'Vragoli, Fushë Kosovë');
  assert.equal(iPari('kodrës së trimave'), 'Kodra e Trimave, Prishtinë');
  for (const q of ['prizrn', 'perizren', 'pirzren']) {
    const [h] = kerko(FJALORI, q);
    assert.equal(emri(h), 'Prizren, krejt', q);
    assert.equal(h.afer, true, q); // merret vetëm kur njeriu e pranon
  }
  assert.equal(kerko(FJALORI, 'prizren')[0].afer, false);
  // Pjesa e fshatit që fjalori nuk e ka të çon te fshati, po ashtu vetëm me pranim.
  assert.deepEqual(kerko(FJALORI, 'barileve sheshi').map((h) => [emri(h), h.afer]), [['Barilevë, Prishtinë', true]]);
  assert.deepEqual(kerko(FJALORI, 'xyzxyz'), []);
  assert.deepEqual(kerko(FJALORI, 'p'), []);
  assert.deepEqual(kerko(null, 'prizren'), []);
});

test('çdo vend i fjalorit del i pari me komunën e vet, dhe te lista edhe pa të', () => {
  const pa = FJALORI.hyrjet.filter((h) => !h.krejt && iPari(paTheks(`${h.emri} ${h.komunat[0]}`)) !== emri(h));
  assert.deepEqual(pa.map(emri), []);
  // Lista i tregon 12 të parët. Kush është në më shumë komuna gjendet me komunën pas emrit, siç u provua më lart.
  const iHumbur = FJALORI.hyrjet.filter((h) => !kerko(FJALORI, paTheks(h.emri), { sa: 99 }).some((x) => emri(x) === emri(h)));
  assert.deepEqual(iHumbur.map(emri), []);
});

test('kur emri është në disa komuna, vendos rajoni, pastaj ku ndalet rryma, pastaj madhësia', () => {
  assert.equal(iPari('dardania'), 'Dardania, Prishtinë');
  assert.equal(iPari('dardania', { rajoni: 'Gjilan' }), 'Dardania, Gjilan');
  const peshaE = (h) => (h.komunat[0] === 'Gjakovë' ? 2 : h.komunat[0] === 'Pejë' ? 1 : 0);
  assert.equal(iPari('dardania', { peshaE }), 'Dardania, Gjakovë');
  assert.equal(iPari('dardania', { peshaE, rajoni: 'Gjilan' }), 'Dardania, Gjilan');
  // Komuna del para fshatit me të njëjtin emër.
  assert.deepEqual(kerko(FJALORI, 'malisheve').slice(0, 2).map(emri), ['Malishevë, krejt', 'Malishevë, Gjilan']);
});

test('shkrimi që u gjet tregohet vetëm kur nuk është vetë emri', () => {
  assert.equal(kerko(FJALORI, 'laplje selo')[0].shkrimi, 'Laplje Selo');
  assert.equal(kerko(FJALORI, 'kastriot')[0].shkrimi, 'Kastriot');
  assert.equal(kerko(FJALORI, 'llapllasella')[0].shkrimi, null);
});

test('fshati gjendet edhe me emrin serbisht, me latinicë, pa shenja dhe me cirilicë', async () => {
  const serbisht = await lexo('vendet-sr');
  const sr = ndertoIndeksin({ komunat: { ...komunat, Gjakovë: { ...komunat.Gjakovë, tjera: ['Đakovica'] } }, vendet, lagjet, serbisht });
  const provat = {
    Čaglavica: 'Çagllavicë, Prishtinë',
    caglavica: 'Çagllavicë, Prishtinë',
    Чаглавица: 'Çagllavicë, Prishtinë',
    'Dobrevo, Kosovo Polje': 'Miradi, Fushë Kosovë',
    Dobrevo: 'Miradi, Fushë Kosovë',
    dobrevu: 'Miradi, Fushë Kosovë',
    'Gornje Gadimlje': 'Gadime e Epërme, Lipjan',
    'горње гадимље': 'Gadime e Epërme, Lipjan',
    Đakovica: 'Gjakovë, krejt',
    djakovica: 'Gjakovë, krejt',
    Ђаковица: 'Gjakovë, krejt',
    'opština Đakovica': 'Gjakovë, krejt',
  };
  for (const [q, pritet] of Object.entries(provat)) assert.equal(emri(kerko(sr, q)[0]), pritet, q);
  assert.equal(kerko(sr, 'Dobrevo')[0].shkrimi, 'Dobrevo');
  // Emri serbisht vlen vetëm për kërkimin: linqet dhe ndërprerjet e vendit mbeten ato të emrit të njoftimit.
  assert.deepEqual(sr.hyrjet.map(adresa), FJALORI.hyrjet.map(adresa));
  assert.deepEqual(kerko(sr, 'Dobrevo')[0].tjera, kerko(FJALORI, 'Miradi')[0].tjera);
  const iHumbur = sr.hyrjet.filter((h) => !h.krejt && serbisht[h.komunat[0]]?.[h.emri] && !kerko(sr, serbisht[h.komunat[0]][h.emri]).some((x) => emri(x) === emri(h)));
  assert.deepEqual(iHumbur.map(emri), []);
});

test('rruga dhe vendet jashtë fjalorit vijnë nga ndërprerjet e ditëve', () => {
  const dita = { data: '2027-03-12', nderprerjet: [nderprerja({ vendet: ['Rr. Filan Fisteku', 'Te Ura', 'Vrellë te xhamia', 'Vrellë'] }), nderprerja({ vendet: ['Te Ura'], komunat: [] })] };
  const indeksi = ndertoIndeksin({ komunat, vendet, lagjet }, [dita]);
  const gjej = (q) => kerko(indeksi, q).map(emri);
  assert.deepEqual(gjej('filan fisteku'), ['Rr. Filan Fisteku, Istog']);
  assert.deepEqual(gjej('te ura'), ['Te Ura, Istog', 'Te Ura, ']);
  assert.deepEqual(gjej('vrella'), ['Vrellë, Lipjan', 'Vrellë, Istog', 'Vrellë e Goleshit, Lipjan']); // "Vrellë te xhamia" gjendet te Vrella
  assert.deepEqual(gjej('vrelle te xhamia'), ['Vrellë te xhamia, Istog']);
  // Pa fjalorin, për shembull kur u ndërpre interneti, kërkohet te ditët.
  assert.deepEqual(kerko(ndertoIndeksin(null, [dita]), 'vrella').map((h) => h.emri), ['Vrellë', 'Vrellë te xhamia']);
});

test('vendi i zgjedhur i merr ndërprerjet e veta dhe jo ato të fshatit me të njëjtin emër', () => {
  const vendi = (q) => kerko(FJALORI, q)[0];
  const po = (v, q, teKomunat) => iTakon(nderprerja({ vendet: ['Alfa', v], komunat: teKomunat }), vendi(q));
  assert.ok(po('Dubravë', 'dubrave istog', ['Istog']));
  assert.ok(!po('Dubravë', 'dubrave istog', ['Ferizaj']));
  assert.ok(po('Dubravë', 'dubrave istog', [])); // kur komuna nuk dihet, më mirë një rresht më shumë
  assert.ok(po('Barilevë te xhamia (një pjesë)', 'barileve', ['Prishtinë']));
  assert.ok(po('Lagjja Geci - Llaushë', 'llaushe skenderaj', ['Skenderaj']));
  assert.ok(po('Lagjja Tusus 3', 'tusus', ['Prizren']));
  assert.ok(po('K. e Diellit Zona Qendër', 'bregu i diellit', ['Prishtinë']));
  // "Stanoc" vetë mund të jetë Stanoci i Poshtëm, kurse "Istog" është qyteti, jo Istogu i Vogël.
  assert.ok(po('Stanoc', 'stanoc i poshtem', ['Vushtrri']));
  assert.ok(!po('Stanoc i Epërm', 'stanoc i poshtem', ['Vushtrri']));
  assert.ok(!po('Istog', 'istog i vogel', ['Istog']));
  // Emri që e ka vetëm një fshat vlen edhe kur njoftimi është shkruar te një komunë tjetër.
  assert.ok(po('Padalishtë', 'padalishte', ['Skenderaj']));
  assert.ok(eKerkuar('Dardania 2', vendi('dardania peje')));
  assert.ok(!eKerkuar('Besa Koliqi', vendi('besi prishtine')));
});

test('te historia numërohet vetëm ajo që është me siguri e vendit', () => {
  const po = (v, q, teKomunat) => iNumerohet(nderprerja({ vendet: ['Alfa', v], komunat: teKomunat }), kerko(FJALORI, q)[0]);
  assert.ok(po('Barilevë te xhamia (një pjesë)', 'barileve', ['Prishtinë']));
  assert.ok(po('Stanoc', 'stanoc i poshtem', ['Vushtrri']));
  // Lista e sotme i shfaq edhe këto, por nga to nuk dalin ditë e orë.
  assert.ok(!po('Dubravë', 'dubrave istog', []));
  assert.ok(!po('Padalishtë', 'padalishte', ['Skenderaj']));
  // Rruga me emrin e fshatit është rrugë e qytetit. Te lagjja, dhe kur vendi shkruhet pas rrugës, numërohet.
  assert.ok(!po('Rruga e Talinocit', 'talinoc ferizaj', ['Ferizaj']));
  assert.ok(!po('Rr. Për Hade', 'hade obiliq', ['Obiliq']));
  assert.ok(po('Rr. Filan Fisteku-Vranjevc', 'vranjevc', ['Prishtinë']));
  assert.ok(po('Rr. Lagjja e Spitalit te ura', 'lagjja e spitalit', ['Prishtinë']));
  assert.ok(po('Rr. Bajram Curri', 'bajram curri prizren', ['Prizren']));
  assert.ok(po('Qendra (një pjesë)', 'qendra prishtine', ['Prishtinë']));
  assert.ok(!po('Qendra Tregtare', 'qendra prishtine', ['Prishtinë']));
  assert.ok(!po('Lagjja II', 'lagjja e re skenderaj', ['Skenderaj']));
});

test('pjesa e vendit dallohet nga vendi i tërë', () => {
  const pjese = (v, q) => ePjesshem(v, kerko(FJALORI, q)[0]);
  for (const v of ['Dardania 2', 'Dardania (një pjesë)', 'Dardania te ura']) assert.ok(pjese(v, 'dardania peje'), v);
  for (const v of ['Dardania', 'Lagjja Dardania']) assert.ok(!pjese(v, 'dardania peje'), v);
  assert.ok(!pjese('Stanoc', 'stanoc i poshtem'));
});

test('rrugët e historisë kërkohen edhe kur sot nuk kanë ndërprerje', () => {
  const dita = { data: '2027-03-12', nderprerjet: [nderprerja({ vendet: ['Filan Fisteku', 'Rr. Filan Fisteku'] })] };
  const indeksi = ndertoIndeksin({ komunat, vendet, lagjet, rruget: { Istog: ['Rr. Filan Fisteku'], Prizren: ['Rr. Filan Fisteku', 'Rr. Dardania'] } }, [dita]);
  const gjej = (q) => kerko(indeksi, q).map(emri);
  for (const q of ['filan fisteku', 'rr filan fisteku', 'rruga filan fisteku']) assert.deepEqual(gjej(q), ['Rr. Filan Fisteku, Prizren', 'Rr. Filan Fisteku, Istog'], q);
  assert.equal(emri(kerko(indeksi, 'dardania prizren')[0]), 'Dardania, Prizren'); // lagjja para rrugës
  const rruga = kerko(indeksi, 'filan fisteku istog')[0];
  const po = (v) => iNumerohet(nderprerja({ vendet: [v] }), rruga);
  for (const v of ['Rr. Filan Fisteku', 'Filan Fisteku', 'Rr. Filan Fisteku te shkolla', 'Rr. Filan Fisteku (një pjesë)']) assert.ok(po(v), v);
  for (const v of ['Rr. Filani', 'Alfa']) assert.ok(!po(v), v);
  assert.equal(adresa(ngaAdresa(indeksi, 'istog/rr-filan-fisteku')), adresa(rruga));
});

test('krejt komuna i merr edhe ndërprerjet pa komunë të stacionit dhe rajonit të vet', () => {
  const po = (q, t) => iTakon(nderprerja(t), kerko(FJALORI, q)[0]);
  assert.ok(po('istog', {}));
  assert.ok(!po('istog', { komunat: ['Klinë'] }));
  assert.ok(po('podujeva', { komunat: [], rajoni: 'Prishtinë', stacioni: 'TS 220/35/10 kV Podujeva' }));
  assert.ok(po('peja', { komunat: [] }));
  assert.ok(!po('istog', { komunat: [] }));
});

test('vendi e di kur komuna e tij nuk përmendet kurrë te njoftimet', () => {
  const indeksi = ndertoIndeksin({ komunat: { ...komunat, Leposaviq: { ...komunat.Leposaviq, pa_njoftim: true } }, vendet, lagjet });
  const pa = (q) => kerko(indeksi, q).filter((h) => h.paNjoftim).map(emri);
  assert.equal(pa('leposaviq')[0], 'Leposaviq, krejt');
  assert.deepEqual(pa('bistrice e shales'), ['Bistricë e Shalës, Leposaviq']);
  assert.deepEqual(pa('vrelle istog'), []);
});

test('linku i vendit kthehet te i njëjti vend', () => {
  const adresat = FJALORI.hyrjet.map(adresa);
  assert.equal(new Set(adresat).size, adresat.length);
  for (const h of FJALORI.hyrjet) assert.equal(ngaAdresa(FJALORI, adresa(h)), h);
  assert.equal(adresa(kerko(FJALORI, 'bregu i diellit')[0]), 'prishtine/kodra-e-diellit');
  assert.equal(adresa(kerko(FJALORI, 'zabeli')[0]), 'gjilan/zabeli-i-sahit-ages');
  assert.equal(ngaAdresa(FJALORI, 'Prishtinë/Kodra e Diellit').emri, 'Kodra e Diellit'); // edhe kur e shkruan njeriu
  // Kur ndreqet emri te fjalori, ai i mëparshmi mbetet si shkrim tjetër, dhe linku i vjetër e hap të njëjtin vend.
  const pas = ndertoIndeksin({ komunat: { Istog: {} }, vendet: { Istog: { Alfa: ['Beta', 'Alfova'], Beta: [] } } });
  assert.deepEqual(['istog/alfova', 'istog/beta'].map((a) => ngaAdresa(pas, a).emri), ['Alfa', 'Beta']); // emri i vet ka përparësi
  assert.equal(adresa(kerko(FJALORI, 'peja')[0]), 'komuna/peje');
  for (const a of ['', 'prizren', 'prizren/', 'prizren/nuk-ka', '/']) assert.equal(ngaAdresa(FJALORI, a), null, a);
});

test('teksti i lirë e gjen vendin pa theks, me mbaresë tjetër dhe në cilindo rajon', () => {
  const lista = [nderprerja(), nderprerja({ id: 'b', rajoni: 'Gjilan', vendet: ['Gama'] })];
  const gjen = (q, rajoni = null) => filtro(lista, rajoni, q).map((r) => r.rajoni).join();
  for (const q of ['çelta', 'CELTA', 'Celtë', ' beta ', 'filan fisteku', 'fisteku', 'dardania 2']) assert.equal(gjen(q), 'Pejë', q);
  assert.equal(gjen('gama', 'Pejë'), 'Gjilan'); // rajoni i zgjedhur nuk e fsheh vendin e kërkuar
  assert.equal(gjen('elta'), ''); // kërkohet nga fillimi i fjalës
  assert.equal(gjen('dardania 3'), '');
  assert.equal(gjen('b'), 'Pejë,Gjilan'); // një shkronjë nuk është kërkim
  assert.equal(kaKerkim(' b '), false);
  assert.equal(celesi('Vragolli – Çarshia'), 'vragoli carshia');
});

test('teksti i lirë e gjen vendin edhe me shkrimin tjetër', () => {
  const lista = [nderprerja({ vendet: ['Prugoc', 'Llapllasellë (një pjesë)', 'Çagllavicë', 'Lupç i Poshtëm', 'Kodra e Trimave', 'Vërbicë e Zhegovcit'] })];
  const gjen = (q) => filtro(lista, null, q, FJALORI).length;
  for (const q of ['Prugovc', 'Prugovcit', 'Qagllavica', 'Lupqi i ulët', 'Lupç i', 'kodra e tri', 'Laplje Selo', 'laplje', 'Vërbica e Zhegocit']) assert.equal(gjen(q), 1, q);
  for (const q of ['Prugova', 'Selo i Ri', 'i poshtëm Lupç']) assert.equal(gjen(q), 0, q);
  assert.equal(celesiIVendit('Hallaqi i Ulët II'), celesiIVendit('Hallaç i Poshtëm 2'));
});

test('teksti i lirë sipas komunës', () => {
  const me = (id, teKomunat, t) => nderprerja({ id, komunat: teKomunat, vendet: ['Alfa'], rajoni: 'Prishtinë', ...t });
  const lista = [me('a', ['Podujevë']), me('b', ['Obiliq', 'Prishtinë']), me('c', ['Drenas']), me('pa', [], { stacioni: 'TS 220/35/10 kV Podujeva' }), me('fshati', ['Klinë'], { vendet: ['Obiliq i Ri'] })];
  const gjen = (q) => filtro(lista, null, q, FJALORI).map((r) => r.id).join();
  assert.equal(gjen('Obiliq'), 'b,fshati');
  assert.equal(gjen('kastrioti'), 'b'); // komuna me dy emra
  assert.equal(gjen('gllogoc'), 'c');
  assert.equal(gjen('besiana'), 'a');
  // Kur komuna nuk dihet, ndërprerja del te rajoni dhe te stacioni i vet, që të mos fshihet.
  assert.equal(gjen('podujeva'), 'a,pa');
  assert.equal(gjen('Prishtina'), 'b,pa');
  assert.equal(gjen('Podu'), 'a,pa');
  assert.equal(gjen('Istog'), '');
});

test('komunat janë ato të skemës, secila me rajonin e vet', () => {
  const tridhjeteETeta = [...skema.$defs.komuna.enum].sort();
  assert.deepEqual(Object.keys(komunat).sort(), tridhjeteETeta);
  const rajonet = new Set(skema.$defs.rajoni.enum);
  for (const [k, { rajoni }] of Object.entries(komunat)) assert.ok(rajonet.has(rajoni), k);
});

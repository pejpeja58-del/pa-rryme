import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { afterEach, test } from 'node:test';
import { KOLONAT } from '../script/shkarkimi.js';
import { arsyejaHtml, propozimi } from './faqja.js';
import { GJUHA, eShqip, komuna, meFjale, meLink, muaji, numri, rajoni, t, vendi, vendosGjuhen } from './gjuha.js';
import { vitiHtml } from './lagjja.js';
import { lexoGjuhet } from './ndertoj.js';

const [, SR, EN] = await lexoGjuhet();
const KOMUNAT = Object.keys(JSON.parse(await readFile(new URL('../data/komunat.json', import.meta.url), 'utf8')));
afterEach(() => vendosGjuhen());

test('fjala ndjek numrin sipas rregullave të secilës gjuhë', () => {
  const sa = (teksti, ...lista) => lista.map((n) => t(teksti, { n }));
  assert.deepEqual(sa('{n} minuta', 1, 2), ['1 minutë', '2 minuta']);
  assert.deepEqual(sa('dhe {n} vende të tjera', 1, 5), ['dhe 1 vend tjetër', 'dhe 5 vende të tjera']);
  vendosGjuhen(SR);
  assert.deepEqual(sa('{n} orë', 1, 3, 5, 11, 12, 21, 24, 25), ['1 sat', '3 sata', '5 sati', '11 sati', '12 sati', '21 sat', '24 sata', '25 sati']);
  assert.deepEqual(sa('dhe {n} vende të tjera', 1, 3, 12), ['i još 1 mesto', 'i još 3 mesta', 'i još 12 mesta']);
  vendosGjuhen(EN);
  assert.deepEqual(sa('{n} ndërprerje', 0, 1, 21, 3520), ['0 power cuts', '1 power cut', '21 power cuts', '3,520 power cuts']);
});

test('numrat dhe datat shkruhen si te secila gjuhë', () => {
  const si = () => [numri(1027050.5), numri(999), meFjale('2027-02-03'), meFjale('2026-12-18', 'G'), meFjale('2026-12-18', 'S'), muaji('12', 'L')];
  assert.deepEqual(si(), ['1.027.050,5', '999', '3 shkurt', '18 dhjetor', '18 dhjetor', 'dhjetor']);
  vendosGjuhen(SR);
  assert.deepEqual(si(), ['1.027.050,5', '999', '3.\u00a0februar', '18.\u00a0decembra', '18.\u00a0dec', 'decembru']); // pika te fundi i rreshtit do të dukej si fund fjalie
  vendosGjuhen(EN);
  assert.deepEqual(si(), ['1,027,050.5', '999', '3 February', '18 December', '18 Dec', 'December']);
});

test('vendet dalin me emrin e gjuhës, dhe ai që nuk e ka mbetet si te njoftimi', () => {
  const si = () => [komuna('Graçanicë'), komuna('Junik'), rajoni('Pejë'), vendi('Çagllavicë', ['Graçanicë']), vendi('Çagllavicë (një pjesë)', ['Lipjan', 'Graçanicë']), vendi('Çagllavicë', ['Deçan']), vendi('Rr. Filan Fisteku', ['Graçanicë'])];
  assert.deepEqual(si(), ['Graçanicë', 'Junik', 'Pejë', 'Çagllavicë', 'Çagllavicë (një pjesë)', 'Çagllavicë', 'Rr. Filan Fisteku']);
  vendosGjuhen(SR);
  assert.deepEqual(si(), ['Gračanica', 'Junik', 'Peć', 'Čaglavica', 'Čaglavica (deo)', 'Çagllavicë', 'Rr. Filan Fisteku']);
  vendosGjuhen(EN);
  assert.deepEqual(si().slice(0, 5), ['Graçanica', 'Junik', 'Peja', 'Çagllavicë', 'Çagllavicë (part)']);
});

test('te propozimi del edhe emri i njoftimit, kur nuk është i njëjti', () => {
  const si = (emri, komuna, ndryshe) => propozimi({ emri, komunat: [komuna], shkrimi: null, ...ndryshe }, 0, false, null).replace(/<[^>]+>/g, '');
  assert.equal(si('Miradi', 'Fushë Kosovë'), 'Miradi Fushë Kosovë');
  assert.equal(si('Miradi', 'Fushë Kosovë', { shkrimi: 'Dobrevo' }), 'Miradi Fushë Kosovë, edhe „Dobrevo“');
  vendosGjuhen(SR);
  assert.equal(si('Miradi', 'Fushë Kosovë'), 'Dobrevo Kosovo Polje, i „Miradi“');
  assert.equal(si('Miradi', 'Fushë Kosovë', { shkrimi: 'Dobrevo' }), 'Dobrevo Kosovo Polje');
  vendosGjuhen(EN);
  assert.equal(si('Prishtinë', 'Prishtinë', { krejt: true }), 'Prishtina whole municipality'); // vetëm mbaresa është tjetër
});

test('arsyeja mbetet shqip, me llojin e punimeve të përkthyer para saj', () => {
  const r = { data: '2026-12-18', arsyeja: 'Punime në linjë.', lloji: 'siguria', oraret: [{ nga: '09:00', deri: '12:00' }], vendet: ['Alfa'], komunat: ['Istog'], daljet: [], stacioni: null, shenimet: [] };
  const dita = () => vitiHtml({ emri: 'Alfa', tjera: [], komunat: ['Istog'] }, { viti: '2026', mungojne: 0, nderprerjet: [r] }, false).match(/<summary>(.*?)<\/summary>/)[1].replace(/<[^>]+>/g, '');
  assert.equal(arsyejaHtml(r), '<p>Arsyeja: Punime në linjë.</p>');
  assert.equal(dita(), '18 dhjetor 3 orë 09:00 deri 12:00. Punime në linjë');
  vendosGjuhen(EN);
  assert.equal(arsyejaHtml(r), '<p>Reason: system safety. In the notice, in Albanian: <span lang="sq">Punime në linjë.</span></p>');
  assert.equal(arsyejaHtml({ ...r, lloji: null }), '<p>In the notice, in Albanian: <span lang="sq">Punime në linjë.</span></p>');
  assert.equal(dita(), '18 December 3 hours 09:00 to 12:00, system safety');
});

test('pa asnjë gjuhë kthehet shqipja, dhe teksti pa përkthim mbetet shqip', () => {
  vendosGjuhen({ kodi: 'en', tekstet: {} });
  assert.equal(t('Tani pa rrymë'), 'Tani pa rrymë');
  assert.ok(!eShqip());
  vendosGjuhen();
  assert.ok(eShqip());
  assert.equal(GJUHA.emri, 'Shqip');
  assert.equal(meLink('Shikoje [faqen e KEDS-it].', 'https://shembull.test/'), 'Shikoje <a href="https://shembull.test/">faqen e KEDS-it</a>.');
});

test('çdo tekst i faqes është i përkthyer, me të njëjtat vende për t’u mbushur', async () => {
  const celesat = new Set(KOLONAT.map((k) => k.shpjegimi));
  for (const emri of await readdir(new URL('.', import.meta.url))) {
    if (!/\.(?:js|html)$/.test(emri) || emri.endsWith('.test.js')) continue;
    const teksti = await readFile(new URL(emri, import.meta.url), 'utf8');
    for (const [, k] of teksti.matchAll(emri.endsWith('.js') ? /\bt\('((?:[^'\\]|\\.)+)'/g : /\{\{([^}|]+)/g)) celesat.add(k);
  }
  const shenjat = (x) => [...(x.match(/\{\w+\}|[[\]]/g) ?? []).sort(), x[0] === ' ', x[0] === ',', x.endsWith(' ')];
  for (const { emri, tekstet, kodi } of [SR, EN]) {
    assert.deepEqual(Object.keys(tekstet).filter((k) => !celesat.has(k)), [], `${emri}: përkthime që nuk i përdor më askush`);
    assert.deepEqual([...celesat].filter((k) => !tekstet[k]), [], `${emri}: tekste pa përkthim`);
    const format = new Intl.PluralRules(kodi).resolvedOptions().pluralCategories.sort();
    for (const [k, x] of Object.entries(tekstet)) {
      if (typeof x === 'object') assert.deepEqual(Object.keys(x).sort(), format, `${emri}: ${k}`);
      for (const forma of typeof x === 'object' ? Object.values(x) : [x]) {
        assert.deepEqual(shenjat(forma), shenjat(k), `${emri}: ${k}`);
        assert.doesNotMatch(forma, /[<>"]|&(?!nbsp;)/, `${emri}: ${k}`); // përkthimi hyn te HTML-ja siç është
        // Shqip mbeten vetëm emrat dhe ajo që shkruan te vetë tabela.
        assert.doesNotMatch(forma.replace(/„[^“]+“|\{\w+\}/g, ''), /(?<!\p{L})(?:dhe|nuk|është|për|ose|në|rryma|ndërprerje|njoftimi|komuna)(?!\p{L})/iu, `${emri}: ${k}`);
      }
    }
  }
});

test('përkthimet i përmendin vetëm komunat dhe fshatrat që i njeh fjalori', async () => {
  const fjalori = JSON.parse(await readFile(new URL('../data/vendet.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(SR.komunat).sort(), [...KOMUNAT].sort());
  for (const k of Object.keys(EN.komunat)) assert.ok(KOMUNAT.includes(k), k);
  for (const [k, emrat] of Object.entries(SR.vendet)) {
    for (const [emri, serbisht] of Object.entries(emrat)) {
      assert.ok(emri in fjalori[k], `${k}: ${emri}`);
      assert.match(serbisht, /^[A-ZČĆĐŠŽ][A-Za-zČĆĐŠŽčćđšž .-]+$/, `${k}: ${emri}`);
    }
  }
});

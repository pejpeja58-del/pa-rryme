// Arkivi këtu është i shpikur dhe shkruhet në një dosje të përkohshme.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { RAJONET } from './faqja.js';
import { pastroEmrat, perFaqen } from './ndertoj.js';

const KOMANDA = fileURLToPath(new URL('./ndertoj.js', import.meta.url));
const nderprerja = (id, vendet) => ({
  id,
  rajoni: 'Pejë',
  lloji: 'siguria',
  stacioni: 'TS 110/10 kV Gama',
  daljet: [{ emri: 'Lugu', kodi: '51112222', tensioni: '10 kV' }],
  shtrirja: 'dalja',
  trafostacionet: [],
  oraret: [{ nga: '09:00', deri: '12:00' }],
  vendet,
  arsyeja: 'Punime </script><b>në linjë',
  shenimet: ['emra_te_panjohur', 'kod_i_dyshimte'],
  gjendja: 'planifikuar',
  ndryshimet: [{ lexuar: '2027-03-11T05:37:00Z', fusha: 'oraret', para: [{ nga: '08:00', deri: '11:00' }], pas: [] }],
});
const dita = (data, nderprerjet = []) => ({
  data,
  burimi: { lexuar: '2027-03-11' },
  rajonet: Object.fromEntries(RAJONET.map((q) => [q, nderprerjet.length && q === 'Pejë' ? 'njoftim' : 'pa_njoftim'])),
  ne_kontroll: 0,
  nderprerjet,
});
const kalimi = (koha, nga, gabim = 0) => JSON.stringify({ koha, nga, dite: 5, kerkesa: 35, gabim });

/** Shkruan arkivin, e ndërton faqen për 12 mars 2027 në ora 10:00 dhe e kthen përgjigjen bashkë me dosjen e faqes. */
async function nderto(t, skedaret) {
  const dosja = await mkdtemp(join(tmpdir(), 'faqja-'));
  t.after(() => rm(dosja, { recursive: true }));
  for (const [emri, teksti] of Object.entries(skedaret)) {
    await mkdir(dirname(join(dosja, 'arkivi', emri)), { recursive: true });
    await writeFile(join(dosja, 'arkivi', emri), typeof teksti === 'string' ? teksti : JSON.stringify(teksti));
  }
  const dalja = join(dosja, 'faqja');
  const p = await promisify(execFile)(process.execPath, [KOMANDA, '--dosja', join(dosja, 'arkivi'), '--dalja', dalja, '--prova', '2027-03-12T10:00']).catch((e) => e);
  return { ...p, dalja, lexo: (emri) => readFile(join(dalja, emri), 'utf8') };
}

test('i njëjti vend del një herë, por vendet me numër mbeten ndaras', () => {
  assert.deepEqual(pastroEmrat(['Alfava', 'Alfavë', 'ALFAVË', 'Fsh. Alfavë', 'Alfav']), ['Alfavë']);
  assert.deepEqual(pastroEmrat(['Zeta sellë', 'Zetasella', 'Omegi i Naltë', 'Omeg i Nalt']), ['Zeta sellë', 'Omegi i Naltë']);
  assert.deepEqual(pastroEmrat(['Betasi', 'Betasi I', 'Betasi II', 'BetasiIII', 'Betasi 2']), ['Betasi', 'Betasi I', 'Betasi II', 'BetasiIII']);
  assert.deepEqual(pastroEmrat(['Rruga A', 'Rruga B', 'Rruga E', 'Rruga I', 'Rruga 1']), ['Rruga A', 'Rruga B', 'Rruga E', 'Rruga I']);
  assert.deepEqual(pastroEmrat(['KUVENDI I GAMËS', 'Rr. FILAN FISTEKU', 'EULEX', 'F. e Letrës', 'te ura']), ['Kuvendi i Gamës', 'Rr. Filan Fisteku', 'EULEX', 'F. e Letrës', 'Te ura']);
});

test('te faqja shkojnë vetëm fushat që duhen', () => {
  const d = perFaqen(dita('2027-03-12', [nderprerja('a', ['Alfa'])]));
  assert.deepEqual(Object.keys(d.nderprerjet[0]).sort(), ['arsyeja', 'daljet', 'gjendja', 'id', 'ndryshimet', 'oraret', 'rajoni', 'shenimet', 'stacioni', 'vendet']);
  assert.deepEqual(d.nderprerjet[0].shenimet, ['emra_te_panjohur']);
  const vonuar = { Gjilan: '2027-03-11T05:37:00Z' };
  assert.deepEqual(perFaqen({ ...dita('2027-03-12'), burimi: { lexuar: '2027-03-12', vonuar } }).vonuar, vonuar);
  assert.deepEqual(d.nderprerjet[0].ndryshimet, [{ fusha: 'oraret', para: [{ nga: '08:00', deri: '11:00' }] }]);
});

test('faqja ndërtohet me të gjitha pjesët dhe me listën e gatshme', async (t) => {
  const f = await nderto(t, {
    'pastruar/2027/2027-03-12.json': dita('2027-03-12', [nderprerja('a', ['Alfa', 'Beta'])]),
    'pastruar/2027/2027-03-13.json': dita('2027-03-13'),
    'kalimet/2027.jsonl': [kalimi('2027-03-11T17:23:00Z', '2027-03-11'), kalimi('2027-03-12T05:37:00Z', '2027-03-12'), kalimi('2027-03-12T08:00:00Z', '2027-03-12', 35)].join('\n') + '\n',
  });
  assert.match(f.stdout, /2027-03-12: 2 ditë, 1 ndërprerje/);
  const html = await f.lexo('index.html');
  assert.doesNotMatch(html, /<!-- /); // çdo vend i shabllonit u mbush
  assert.match(html, /Sot, 12 mars<\/h2><ul><li>.*ndalet<\/span> <b>09:00.*Alfa, Beta/);
  assert.match(html, /Nesër, 13 mars<\/h2><p><b>KEDS-i nuk ka njoftuar asnjë ndërprerje për nesër/);
  assert.match(html, /<p class="prova">[^<]*12 mars 2027, ora 10:00/);
  // Kalimi i fundit dështoi krejt, prandaj vlen ai i mëngjesit.
  assert.match(html, /të lexuara <span id="lexuar">sot në 06:37</);

  const T = JSON.parse(html.match(/<script type="application\/json" id="te-dhenat">(.*?)<\/script>/s)[1]);
  assert.equal(T.ditet[0].nderprerjet[0].arsyeja, 'Punime </script><b>në linjë');
  assert.deepEqual(T, JSON.parse(await f.lexo('te-dhenat.json')));

  // Çdo skedar që e kërkon faqja është aty, dhe asgjë nuk merret nga një faqe tjetër.
  const stili = await f.lexo('stili.css');
  const kerkohen = [...html.matchAll(/<(?:link|script)[^>]* (?:href|src)="([^"]+)"/g), ...stili.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(kerkohen.length >= 8, kerkohen.join());
  for (const k of kerkohen) await access(join(f.dalja, k.replace(/\?.*/, '')));
});

test('pa ditën e sotme faqja nuk ndërtohet', async (t) => {
  const f = await nderto(t, { 'pastruar/2027/2027-03-13.json': dita('2027-03-13') });
  assert.equal(f.code, 1);
  assert.match(f.stderr, /nuk është dita e sotme, 2027-03-12/);
  await assert.rejects(f.lexo('index.html'));
});

test('pa ditar të kalimeve merret data e vetë ditës', async (t) => {
  const f = await nderto(t, { 'pastruar/2027/2027-03-12.json': dita('2027-03-12') });
  assert.match(await f.lexo('index.html'), /të lexuara <span id="lexuar">dje</);
});

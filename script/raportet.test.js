// Vendet, ndërprerjet dhe raportet këtu janë të shpikura.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { appendFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { ndertoIndeksin } from '../site/kerkimi.js';
import { lexoRaportet, ngjarjet, shtoRaportet } from './raportet.js';

const indeksi = ndertoIndeksin({
  komunat: { Istog: { rajoni: 'Pejë' }, Pejë: { rajoni: 'Pejë' } },
  vendet: { Istog: { Istog: [], Alfa: ['Alfova'] } },
  lagjet: { Pejë: { Beta: [], Gama: [], Delta: [], Epsilon: [], Zeta: [] } },
  rruget: { Istog: ['Rr. Filan Fisteku'] },
});
const lajmeruar = (data, nga, deri) => ({ data, rajoni: 'Pejë', stacioni: null, vendet: ['Alfa'], komunat: ['Istog'], gjendja: 'planifikuar', oraret: [{ nga, deri }] });
const raporti = (nga, deri = null, ndryshe = {}) => ({ marre: '2027-03-12T18:00Z', vendi: 'istog/alfa', data: '2027-03-12', nga, deri, ...ndryshe });
const krejt = (raportet, nderprerjet = []) => ngjarjet(raportet, indeksi, (data) => nderprerjet.filter((r) => r.data === data));
const dalin = (...x) => krejt(...x)['istog/alfa'] ?? [];

test('një raport i vetëm nuk del, dy për të njëjtën kohë po', () => {
  assert.deepEqual(krejt([raporti('18:30', '19:30')]), {});
  assert.deepEqual(krejt([raporti('18:30', '19:30'), raporti('12:00', '13:00')]), {});
  assert.deepEqual(dalin([raporti('18:30', '19:30'), raporti('18:42', '19:40')]), [{ data: '2027-03-12', nga: '18:30', deri: '19:30', sa: 2 }]);
  // Kush raporton ndërsa është pa rrymë nuk e di fundin. Kur e di dikush tjetër, vlen ai.
  assert.deepEqual(dalin([raporti('18:30'), raporti('18:35')]), [{ data: '2027-03-12', nga: '18:30', deri: null, sa: 2 }]);
  assert.deepEqual(dalin([raporti('18:30'), raporti('18:35', '19:40')]), [{ data: '2027-03-12', nga: '18:30', deri: '19:40', sa: 2 }]);
});

test('një raport i gabuar nuk e ndryshon orën që e thonë të tjerët', () => {
  assert.deepEqual(dalin([raporti('18:30', '19:30'), raporti('18:32', '19:28'), raporti('19:55', '19:58'), raporti('18:28', '19:33')]), [{ data: '2027-03-12', nga: '18:30', deri: '19:30', sa: 4 }]);
});

test('mbrëmja dhe nata janë një ndërprerje, mëngjesi tjetër', () => {
  const dje = { data: '2027-03-11' };
  assert.deepEqual(dalin([raporti('23:50', '01:10', dje), raporti('00:05', '01:00'), raporti('08:00', '09:00'), raporti('08:10', '09:10')]), [
    { data: '2027-03-12', nga: '08:00', deri: '09:00', sa: 2 },
    { data: '2027-03-11', nga: '23:50', deri: '01:00', sa: 2 },
  ]);
});

test('ndërprerja e lajmëruar nuk bëhet raport, por vazhdimi i saj po', () => {
  const njoftimi = [lajmeruar('2027-03-12', '09:00', '12:00'), lajmeruar('2027-03-13', '00:00', '02:00')];
  assert.deepEqual(dalin([raporti('09:00', '12:00'), raporti('09:05', '12:10')], njoftimi), []);
  assert.deepEqual(dalin([raporti('09:00', '15:00'), raporti('09:05', '14:55')], njoftimi), [{ data: '2027-03-12', nga: '12:00', deri: '14:55', sa: 2 }]);
  assert.deepEqual(dalin([raporti('09:00'), raporti('09:10')], njoftimi), [{ data: '2027-03-12', nga: '12:00', deri: null, sa: 2 }]); // dërguar në orën 19:00, ende pa rrymë
  const naten = [raporti('23:00', '02:00'), raporti('23:05', '01:55')];
  assert.deepEqual(dalin(naten, njoftimi), [{ data: '2027-03-12', nga: '23:00', deri: '00:00', sa: 2 }]);
});

test('vendi që fjalori nuk e njeh, qyteti i madh dhe raporti i hequr nuk dalin', () => {
  const dy = (ndryshe) => [raporti('18:30', '19:30', ndryshe), raporti('18:30', '19:30', ndryshe)];
  for (const vendi of ['istog/gama', 'istog/filan-fisteku-044123456', 'istog/istog', 'komuna/peje', 'peje/alfa', '/', '__proto__/constructor']) assert.deepEqual(krejt(dy({ vendi })), {}, vendi);
  assert.deepEqual(krejt(dy({ hequr: true })), {});
  assert.deepEqual(Object.keys(krejt([...dy({ vendi: 'istog/alfova' }), ...dy({ vendi: 'istog/rr-filan-fisteku' })])), ['istog/alfa', 'istog/rr-filan-fisteku']); // edhe me shkrimin e vjetër
});

test('qyteti i vogël raportohet vetë, por jo kur diku në komunë kishte ndërprerje të lajmëruar', () => {
  const qyteti = [raporti('18:30', '19:30', { vendi: 'komuna/istog' }), raporti('18:30', '19:35', { vendi: 'komuna/istog' })];
  assert.deepEqual(krejt(qyteti), { 'komuna/istog': [{ data: '2027-03-12', nga: '18:30', deri: '19:30', sa: 2 }] });
  assert.deepEqual(krejt(qyteti, [lajmeruar('2027-03-12', '18:00', '20:00')]), {});
});

test('nga kutia merren vetëm raportet e reja, dhe secili shkon te viti i vet', async (t) => {
  const dosja = await mkdtemp(join(tmpdir(), 'raportet-'));
  const kerkesat = [];
  const kutia = [
    raporti('23:50', null, { id: 7, data: '2026-12-31', marre: '2027-01-01T08:00Z', shtese: 'nuk ruhet' }),
    raporti('18:30', '19:30', { id: 8, vendi: 'Filan Fisteku, 044 000 000' }),
    raporti('17:30', '18:30', { id: 9 }),
  ];
  const s = createServer((kerkesa, pergjigjja) => {
    kerkesat.push(kerkesa.url);
    const pas = Number(new URL(kerkesa.url, 'http://x').searchParams.get('pas'));
    if (kerkesa.headers.authorization !== 'Bearer fjala-e-shpikur') return pergjigjja.writeHead(403).end();
    pergjigjja.end(JSON.stringify(kutia.filter((r) => r.id > pas)));
  });
  await new Promise((gati) => s.listen(0, '127.0.0.1', gati));
  t.after(async () => {
    s.close();
    await rm(dosja, { recursive: true });
  });
  const merr = (KUTIA_CELESI, ...tjera) =>
    promisify(execFile)(process.execPath, [fileURLToPath(new URL('./raportet.js', import.meta.url)), '--dosja', dosja, '--kutia', `http://127.0.0.1:${s.address().port}/`, ...tjera], { env: { ...process.env, KUTIA_CELESI } }).catch((e) => e);

  assert.match((await merr('fjala-e-shpikur')).stdout, /Raporte të reja: 2\./);
  assert.match((await merr('fjala-e-shpikur')).stdout, /Raporte të reja: 0\./);
  assert.deepEqual(kerkesat, ['/?pas=0', '/?pas=9']);
  assert.equal(await readFile(join(dosja, 'raporte', '2026.jsonl'), 'utf8'), '{"id":7,"marre":"2027-01-01T08:00Z","vendi":"istog/alfa","data":"2026-12-31","nga":"23:50","deri":null}\n');
  assert.deepEqual((await lexoRaportet(dosja)).map((r) => r.id), [7, 9]);

  const gabim = await merr('tjetër');
  assert.equal(gabim.code, 1);
  assert.match(gabim.stderr, /kodin 403/);
  assert.equal((await merr('')).code, 2);
  assert.equal((await merr('fjala-e-shpikur', '--kutia', 'http://kutia.test/')).code, 2); // çelësi nuk del i hapur
  assert.equal((await lexoRaportet(dosja)).length, 2);

  // Një gabim i bërë me dorë nuk e ndal faqen.
  await appendFile(join(dosja, 'raporte', '2027.jsonl'), '{"id":10,,}\n{"id":11}\n');
  t.mock.method(console, 'error', () => {});
  assert.deepEqual((await lexoRaportet(dosja)).map((r) => r.id), [7, 9, 11]);
  assert.match(console.error.mock.calls[0].arguments[0], /^raporte\/2027\.jsonl, rreshti 2:/);
});

test('arkivi pa raporte nuk është gabim', async (t) => {
  const dosja = await mkdtemp(join(tmpdir(), 'raportet-'));
  t.after(() => rm(dosja, { recursive: true }));
  assert.deepEqual(await lexoRaportet(dosja), []);
  await shtoRaportet(dosja, []);
  assert.deepEqual(await lexoRaportet(dosja), []);
});

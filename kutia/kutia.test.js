// Adresat e internetit, çelësi dhe raportet këtu janë të shpikura.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { neKosove, shtoDite } from '../site/faqja.js';
import { gabimi } from '../site/raporti.js';
import { lexo, pergjigju, teD1 } from './kutia.js';

const TANI = new Date('2027-03-12T19:00Z'); // ora 20:00 në Kosovë
const FAQJA = 'https://faqja.test';
const MIRE = { vendi: 'istog/alfa', data: '2027-03-12', nga: '18:30', deri: '19:45' };
const teKujtesa = () => {
  const raportet = [];
  return {
    raportet,
    shto: async (r) => raportet.push({ id: raportet.length + 1, ...r }),
    pas: async (id, sa) => raportet.filter((r) => r.id > id).slice(0, sa),
    fshiPara: async (data) => raportet.splice(0, raportet.length, ...raportet.filter((r) => r.marre >= data)),
  };
};
const dergo = (trupi, { ruajtja = teKujtesa(), mjedisi = {}, method = 'POST', ...koka } = {}) =>
  pergjigju(
    new Request('https://kutia.test/', { method, headers: { origin: FAQJA, 'cf-connecting-ip': '192.0.2.7', ...koka }, body: typeof trupi === 'string' ? trupi : new URLSearchParams(trupi) }),
    { FAQJA, ...mjedisi },
    ruajtja,
    TANI,
  );

test('ruhen vetëm vendi, dita dhe orët, edhe kur dërgohet më shumë', async () => {
  const ruajtja = teKujtesa();
  const p = await dergo({ ...MIRE, emri: 'Filan Fisteku', telefoni: '000' }, { ruajtja });
  assert.equal(p.status, 200);
  assert.equal(p.headers.get('access-control-allow-origin'), FAQJA);
  assert.equal((await dergo({ ...MIRE, deri: '' }, { ruajtja })).status, 200);
  assert.deepEqual(ruajtja.raportet, [
    { id: 1, marre: '2027-03-12T19:00Z', vendi: 'istog/alfa', data: '2027-03-12', nga: '18:30', deri: '19:45' },
    { id: 2, marre: '2027-03-12T19:00Z', vendi: 'istog/alfa', data: '2027-03-12', nga: '18:30', deri: null },
  ]);
});

test('çka nuk mund të jetë raport nuk ruhet', async () => {
  const ruajtja = teKujtesa();
  const keq = [
    '', '{"vendi":"istog/alfa"}', 'x'.repeat(5000), `${new URLSearchParams(MIRE)}&nga=${'x'.repeat(500)}`,
    { ...MIRE, vendi: '' }, { ...MIRE, vendi: 'Filan Fisteku, Alfa' }, { ...MIRE, vendi: 'istog/alfa/beta' }, { ...MIRE, vendi: '<b>/alfa' }, { ...MIRE, vendi: `istog/${'a'.repeat(81)}` },
    { ...MIRE, data: '2027-02-30' }, { ...MIRE, data: '12.3.2027' }, { ...MIRE, nga: '25:00' }, { ...MIRE, nga: '' }, { ...MIRE, deri: 'vonë' },
  ];
  for (const trupi of keq) assert.equal((await dergo(trupi, { ruajtja })).status, 400, JSON.stringify(trupi).slice(0, 80));
  assert.equal(ruajtja.raportet.length, 0);
});

test('kutia dhe formulari pranojnë saktësisht të njëjtat ditë dhe orë', () => {
  const oret = ['00:00', '00:30', '02:30', '09:15', '19:59', '20:00', '20:01', '23:59'];
  let pranuar = 0;
  // Një mbrëmje e zakonshme, mesnata, dhe dy netët kur ndërron ora.
  for (const tani of ['2027-03-12T19:00Z', '2027-03-11T23:00Z', '2027-03-28T01:30Z', '2027-10-31T01:30Z'].map((x) => new Date(x))) {
    const koha = neKosove(tani);
    for (let n = -9; n <= 1; n++) {
      for (const nga of oret) {
        for (const deri of ['', ...oret]) {
          const r = { data: shtoDite(koha.data, n), nga, deri };
          const kutia = lexo({ vendi: 'istog/alfa', ...r }, tani);
          assert.equal(!!kutia, !gabimi(r, koha), `${tani.toISOString()} ${JSON.stringify(r)}`);
          pranuar += !!kutia;
        }
      }
    }
  }
  assert.ok(pranuar > 1000);
});

test('dërgon vetëm faqja, dhe jo më shumë se sa lejohet', async () => {
  const ruajtja = teKujtesa();
  const celesat = [];
  const KUFIRI = { limit: async ({ key }) => ({ success: celesat.push(key) < 3 }) };
  for (const origin of ['https://tjeter.test', 'null', '']) assert.equal((await dergo(MIRE, { ruajtja, origin })).status, 403);
  assert.equal((await dergo(MIRE, { ruajtja, method: 'PUT' })).status, 405);
  const kodet = [];
  for (const ip of ['192.0.2.7', '2001:db8:1:2:aaaa::1', '2001:db8:1:2:bbbb::9']) kodet.push((await dergo(MIRE, { ruajtja, mjedisi: { KUFIRI }, 'cf-connecting-ip': ip })).status);
  assert.deepEqual(kodet, [200, 200, 429]);
  assert.deepEqual(celesat, ['192.0.2.7', '2001:db8:1:2', '2001:db8:1:2']); // dy telefona të së njëjtës shtëpi
  assert.ok(!JSON.stringify(ruajtja.raportet).includes('192.0.2.7'));
});

test('raportet i merr vetëm arkivi, dhe të vjetrat fshihen', async () => {
  const ruajtja = teKujtesa();
  await ruajtja.shto({ ...MIRE, marre: '2027-02-01T10:00Z' });
  for (const nga of ['18:30', '18:40']) await dergo({ ...MIRE, nga }, { ruajtja });
  const merr = (celesi, pas, mjedisi = { CELESI: 'fjala-e-shpikur' }) => pergjigju(new Request(`https://kutia.test/?pas=${pas}`, { headers: celesi ? { authorization: celesi } : {} }), { FAQJA, ...mjedisi }, ruajtja, TANI);
  for (const celesi of [null, 'Bearer ', 'Bearer tjetër', 'fjala-e-shpikur']) assert.equal((await merr(celesi, 0)).status, 403);
  assert.equal((await merr('Bearer undefined', 0, {})).status, 403); // kutia pa çelës nuk i jep askujt
  assert.deepEqual((await (await merr('Bearer fjala-e-shpikur', 0)).json()).map((r) => r.id), [1, 2, 3]);
  assert.deepEqual(ruajtja.raportet.map((r) => r.id), [2, 3]);
  assert.deepEqual((await (await merr('Bearer fjala-e-shpikur', 2)).json()).map((r) => r.id), [3]);
});

test('kur databaza nuk e ruan raportin, faqja e merr vesh', async (t) => {
  t.mock.method(console, 'error', () => {});
  const ruajtja = { shto: () => Promise.reject(new Error('D1_ERROR')) };
  const p = await dergo(MIRE, { ruajtja });
  assert.deepEqual([p.status, p.headers.get('access-control-allow-origin')], [503, FAQJA]);
});

const { DatabaseSync } = await import('node:sqlite').catch(() => ({}));
test('te databaza tabela hapet vetë, dhe numrat nuk përsëriten as pas fshirjes', { skip: !DatabaseSync && 'Ky version i Node-it nuk e ka SQLite-n.' }, async () => {
  const sqlite = new DatabaseSync(':memory:');
  const pyetja = (sql, vlerat = []) => ({
    bind: (...v) => pyetja(sql, v),
    run: async () => sqlite.prepare(sql).run(...vlerat),
    all: async () => ({ results: sqlite.prepare(sql).all(...vlerat).map((r) => ({ ...r })) }),
  });
  const ruajtja = teD1({ prepare: pyetja });
  assert.deepEqual(await ruajtja.pas(0, 10), []);
  sqlite.exec('DROP TABLE raportet');
  await dergo(MIRE, { ruajtja });
  await dergo({ ...MIRE, deri: '' }, { ruajtja });
  const dy = await ruajtja.pas(0, 10);
  assert.deepEqual(dy.map((r) => [r.id, r.vendi, r.deri]), [[1, 'istog/alfa', '19:45'], [2, 'istog/alfa', null]]);
  assert.equal((await ruajtja.pas(0, 1)).length, 1);
  await ruajtja.fshiPara('2027-03-13');
  await dergo(MIRE, { ruajtja });
  assert.deepEqual((await ruajtja.pas(2, 10)).map((r) => r.id), [3]); // përndryshe arkivi do t'i kapërcente
});

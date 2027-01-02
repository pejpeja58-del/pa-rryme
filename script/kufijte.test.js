import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const lexo = async (emri) => JSON.parse(await readFile(new URL(`../data/${emri}.json`, import.meta.url), 'utf8'));

test('secila komunë e ka vijën e vet brenda hartës, dhe harta është e kthyer mbarë', async () => {
  const { burimi, licenca, gjeresia, lartesia, komunat } = await lexo('kufijte');
  assert.match(burimi, /OpenStreetMap/);
  assert.match(licenca, /ODbL/);
  assert.deepEqual(Object.keys(komunat), Object.keys(await lexo('komunat')));
  for (const [emri, { vija, qendra }] of Object.entries(komunat)) {
    assert.match(vija, /^(M\d+ \d+l-?\d+ -?\d+( -?\d+ -?\d+)+z)+$/, emri);
    for (const rrethi of vija.match(/M[^z]+/g)) {
      const numrat = rrethi.match(/-?\d+/g).map(Number);
      let [x, y] = [0, 0];
      for (let i = 0; i < numrat.length; i += 2) {
        [x, y] = [x + numrat[i], y + numrat[i + 1]];
        assert.ok(x >= 0 && x <= gjeresia && y >= 0 && y <= lartesia, `${emri}: ${x}, ${y}`);
      }
    }
    assert.ok(qendra.every(Number.isInteger), emri);
  }
  const [x, y] = [0, 1].map((i) => (emri) => komunat[emri].qendra[i]);
  assert.ok(x('Pejë') < x('Prishtinë') && x('Prishtinë') < x('Gjilan'));
  assert.ok(y('Leposaviq') < y('Prishtinë') && y('Prishtinë') < y('Dragash'));
});

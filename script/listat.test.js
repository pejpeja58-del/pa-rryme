// Listat e shpikura këtu i kanë gabimet që bëhen më shpesh kur dikush e ndreq një skedar te faqja e GitHub-it.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { fjalia, gabimetEListes, gabimetERepos, lexoListen, perGitHub } from './listat.js';

const VENDET = `{
  "Pejë": {
    "Alfavë": ["Alfovë"],
    "Betasi": [],
    "Gamë e Re": []
  },
  "Klinë": {
    "Alfavë": []
  }
}
`;
const TJERAT = { komunat: ['Pejë', 'Klinë'], vendet: JSON.parse(VENDET), rruget: { 'Rr. Filan Fisteku': [], Dardania: [] } };
/** E ndërron një pjesë të listës dhe i jep gabimet si "rreshti: teksti". */
const pas = (para, pas, skedari = 'data/vendet.json', lista = VENDET) => {
  assert.ok(lista.includes(para), para);
  return gabimetEListes(skedari, lista.replace(para, pas), TJERAT).map(({ rreshti, teksti }) => `${rreshti}: ${fjalia(skedari, teksti)}`);
};

test('listat e repos janë në rregull', async () => {
  assert.deepEqual((await gabimetERepos()).map((g) => `${g.skedari}, rreshti ${g.rreshti}: ${g.mesazhi}`), []);
});

test('gabimi i shkrimit e tregon rreshtin ku duhet ndrequr', () => {
  const rastet = [
    ['["Alfovë"],', '["Alfovë"]', /^3: Në fund të këtij rreshti mungon një presje/],
    ['"Gamë e Re": []', '"Gamë e Re": [],', /^5: Presja e fundit e këtij rreshti është e tepërt/],
    ['["Alfovë"]', '["Alfovë" "Alfva"]', /^3: Te ky rresht mungon një presje mes dy pjesëve/],
    ['["Alfovë"]', '["Alfovë",]', /^3: Presja e fundit/],
    ['"Betasi"', '“Betasi”', /^4: Thonjëzat duhet të jenë të drejta/],
    ['"Betasi"', "'Betasi'", /^4: Thonjëzat duhet të jenë të drejta/],
    ['"Betasi"', 'Betasi"', /^4: Te ky rresht mungon një thonjëz/],
    ['"Betasi"', '"Betasi', /^4: Te ky rresht mungon një thonjëz/],
    ['["Alfovë"]', '["Alfovë]', /^3: Te ky rresht mungon një thonjëz/],
    ['["Alfovë"]', '[Alfovë]', /^3: Te ky rresht mungon një thonjëz/],
    ['"Betasi": []', '"Betasi" []', /^4: Pas emrit të parë mungojnë dy pikat/],
    ['"Betasi": []', '"Betasi":\u00a0[]', /^4: Te ky rresht ka një shenjë që nuk shihet/],
    ['"Betasi": []', '"Betasi": []]', /^4: Kjo nuk pritej këtu: \]/],
    ['    "Alfavë": []\n  }\n}', '    "Alfavë": []\n  }', /^9: Skedari mbaron para kohe/],
  ];
  for (const [para, tani, mesazhi] of rastet) {
    const gabimet = pas(para, tani);
    assert.equal(gabimet.length, 1, tani);
    assert.match(gabimet[0], mesazhi);
  }
});

test('gabimi i vendit thuhet me fjalë', () => {
  const rastet = [
    ['"Klinë"', '"Klina"', '7: „Klina“ nuk është komunë. Emri duhet të jetë si te data/komunat.json.'],
    ['"Betasi": []', '"Alfavë": []', '4: „Alfavë“ është edhe te rreshti 3. Mbaj vetëm njërin.'],
    ['"Betasi": []', '"Betasi": "Betosi"', '4: Pas „Betasi“ duhen kllapat [ ], edhe kur nuk ka shkrime të tjera: "Betasi": []'],
    ['"Betasi": []', '"Betasi": ["Betas"]', '4: „Betas“ njihet vetë si „Betasi“, prandaj nuk duhet shtuar.'],
    ['"Betasi": []', '"Betasi": ["Alfova"]', '4: „Alfova“ është tashmë te „Alfavë“, rreshti 3. Një shkrim i takon vetëm një vendi.'],
    ['"Betasi": []', '"Betasi": ["Betosi "]', '4: Te „Betosi “ ka një hapësirë të tepërt.'],
    ['"Betasi"', '"betasi"', '4: „betasi“ duhet të nisë me shkronjë të madhe dhe të ketë vetëm shkronja, numra, hapësira dhe viza.'],
    ['"Betasi"', '"Dardania"', '4: „Dardania“ është te data/rruget.json, sepse e kanë shumë qytete. Lagjja shkruhet te data/lagjet.json.'],
  ];
  for (const [para, tani, mesazhi] of rastet) assert.deepEqual(pas(para, tani), [mesazhi]);
  // I njëjti emër në dy komuna nuk është gabim.
  assert.deepEqual(pas('"Betasi"', '"Beta"'), []);
  assert.deepEqual(pas('"Delta"', '"Gama e Re"', 'data/lagjet.json', '{ "Pejë": { "Dardania": [], "Delta": [] } }'), ['1: „Gama e Re“ është tashmë te data/vendet.json, prandaj këtu nuk duhet.']);
  assert.deepEqual(gabimetEListes('data/vendet.json', '{ "Pejë": [], "Klinë": {} }', TJERAT).map((g) => g.teksti[0]), ['Vendet e një komune shkruhen mes { }.']);
});

test('te skedarët serbisht dhe anglisht mesazhi është edhe në atë gjuhë', () => {
  const lista = '{\n  "tekstet": {\n    "{n} orë te [faqja]": { "one": "{n} sat na [stranici]", "other": "{n} sati na [stranici]" },\n    " ose ": " ili "\n  }\n}';
  const sr = (para, tani) => pas(para, tani, 'site/gjuhet/sr.json', lista);
  const serbisht = '{ "Pejë": { "Alfavë": "Alfavo" } }';
  assert.deepEqual(sr('" ili "', '" i "'), []);
  assert.match(sr('{n} sat ', '{broj} sat ')[0], /^3: Te përkthimi duhet .*\[ \] \{n\} \/ U prevodu moraju ostati oznake .*\[ \] \{n\}$/);
  assert.match(sr('" ili "', '"ili"')[0], /^4: Përkthimi duhet të nisë .* \/ Prevod mora da počne /);
  assert.match(sr('ili ', 'ili <b>')[0], /^4: Te përkthimi nuk shkruhen .* \/ U prevodu se ne pišu /);
  assert.match(sr('" ili "', '""')[0], /^4: Përkthimi mungon\. \/ Prevod nedostaje\.$/);
  assert.match(pas('"Alfavo"', '"Алфаво"', 'data/vendet-sr.json', serbisht)[0], /\/ Srpski naziv se piše latinicom/);
  assert.match(pas('"Alfavë"', '"Deltavë"', 'data/vendet-sr.json', serbisht)[0], /^1: „Deltavë“ nuk është te data\/vendet\.json për këtë komunë\. \/ „Deltavë“ ne postoji/);
  assert.match(pas('"Alfavë": []\n', '"Alfavë": [],\n', 'site/gjuhet/en.json')[0], /^8: Presja e fundit .* \/ The last comma /);
});

test('lista lexohet njësoj si me JSON.parse', () => {
  const vlera = (f) => {
    try {
      return [f()];
    } catch {
      return null;
    }
  };
  const teksti = '{"a": ["b\\u00eb\\n", -1.5e3, {}, []], "ç":\n{"d": null, "e": true}}';
  const rastet = [teksti, ` ${teksti}\r\n`, '[]', '"x"', '{"__proto__": ["y"]}'];
  for (let i = 0; i <= teksti.length; i++) {
    rastet.push(teksti.slice(0, i) + teksti.slice(i + 1), teksti.slice(0, i));
    for (const c of ['"', ',', ':', '{', '}', '[', ']', ' ', '\n', '\t', '\\', '0', 'x', '\u00a0', '\ufeff', '“']) rastet.push(teksti.slice(0, i) + c + teksti.slice(i));
  }
  for (const r of rastet) assert.deepEqual(vlera(() => lexoListen(r).vlera), vlera(() => JSON.parse(r)), JSON.stringify(r));
});

test('mesazhi për GitHub-in mbetet një rresht', () => {
  assert.equal(perGitHub('data/vendet.json', 4, 'Gabim 100%'), '::error file=data/vendet.json,line=4::Gabim 100%25');
  assert.equal(fjalia('data/vendet.json', ['Te „A\n::error::B“']), 'Te „A ::error::B“');
});

test('komanda punon edhe kur dosja hapet përmes një lidhjeje', { skip: process.platform === 'win32' }, async (t) => {
  const dosja = await mkdtemp(join(tmpdir(), 'pa-rryme-'));
  t.after(() => rm(dosja, { recursive: true }));
  await symlink(fileURLToPath(new URL('..', import.meta.url)), join(dosja, 'repoja'));
  const { stdout } = await promisify(execFile)(process.execPath, [join(dosja, 'repoja', 'script', 'listat.js')]);
  assert.match(stdout, /^\d+ lista, pa gabime\.\n$/);
});

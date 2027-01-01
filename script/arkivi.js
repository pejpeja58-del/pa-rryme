// Ruan përgjigjet origjinale: një skedar për çdo ditë, te dosja e arkivit.

import { appendFile, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { RAJONET, shtoDite } from './keds.js';

const shtegu = (dosja, data) => join(dosja, data.slice(0, 4), `${data}.json`);

/** Skedari i ditës, ose një ditë e zbrazët kur ende nuk ekziston. */
export async function lexoDiten(dosja, data) {
  try {
    return JSON.parse(await readFile(shtegu(dosja, data), 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return { data, rajonet: {} };
    throw new Error(`Skedari ${shtegu(dosja, data)} nuk lexohet: ${e.message}`);
  }
}

/** Shkruan te një skedar i përkohshëm dhe pastaj e ndërron, që të mos mbetet kurrë gjysmë skedari. */
export async function ruajDiten(dosja, dita) {
  const vendi = shtegu(dosja, dita.data);
  await mkdir(dirname(vendi), { recursive: true });
  await writeFile(`${vendi}.tmp`, JSON.stringify(dita, null, 2) + '\n');
  await rename(`${vendi}.tmp`, vendi);
}

/**
 * E shton rezultatin te dita dhe thotë çka ndodhi:
 * 'i_ri', 'ndryshoi', 'u_hoq', 'njesoj', 'pa_njoftim' ose 'gabim'.
 * Versionet e vjetra mbeten, që të shihet kur ndryshoi njoftimi.
 */
export function shto(dita, rajoni, rezultati, koha) {
  const r = (dita.rajonet[rajoni] ??= { gjendja: 'gabim', lexuar: null, versionet: [] });

  if (rezultati.gjendja === 'gabim') {
    // Një gabim i ri nuk e prish leximin e mirë të mëparshëm.
    if (!r.lexuar) r.gabimi = rezultati.gabimi;
    return 'gabim';
  }

  delete r.gabimi;
  r.gjendja = rezultati.gjendja;
  r.lexuar = koha;

  const para = r.versionet.at(-1)?.pergjigjja ?? null;
  const tani = rezultati.pergjigjja ?? null;
  if (JSON.stringify(para) === JSON.stringify(tani)) return tani ? 'njesoj' : 'pa_njoftim';

  r.versionet.push({ lexuar: koha, pergjigjja: tani });
  if (!tani) return 'u_hoq';
  return r.versionet.length === 1 ? 'i_ri' : 'ndryshoi';
}

/** Ditët e kaluara që nuk u lexuan, sepse faqja dha gabim ose skripti nuk punoi. */
export async function teMbetura(dosja, sot, prapa = 30) {
  const fillimi = await ditaEPare(dosja);
  const mbetur = [];
  if (!fillimi) return mbetur;
  for (let n = prapa; n > 0; n--) {
    const data = shtoDite(sot, -n);
    if (data < fillimi) continue;
    const { rajonet } = await lexoDiten(dosja, data);
    const pa = Object.keys(RAJONET).filter((rajoni) => !rajonet[rajoni]?.lexuar);
    if (pa.length) mbetur.push({ data, rajonet: pa });
  }
  return mbetur;
}

async function ditaEPare(dosja) {
  const vitet = (await readdir(dosja)).filter((emri) => /^\d{4}$/.test(emri)).sort();
  for (const viti of vitet) {
    const ditet = (await readdir(join(dosja, viti))).filter((emri) => /^\d{4}-\d{2}-\d{2}\.json$/.test(emri)).sort();
    if (ditet.length) return ditet[0].slice(0, 10);
  }
}

/** Një rresht për çdo kalim, që të dihet kur u kontrollua faqja për herë të fundit. */
export async function shenoKalimin(dosja, kalimi) {
  const vendi = join(dosja, 'kalimet', `${kalimi.koha.slice(0, 4)}.jsonl`);
  await mkdir(dirname(vendi), { recursive: true });
  await appendFile(vendi, JSON.stringify(kalimi) + '\n');
}

// Një kalim: pyet KEDS-in për ditët e ardhshme dhe për ato që kanë mbetur, pastaj i ruan.

import { setTimeout as prit } from 'node:timers/promises';
import { lexoDiten, ruajDiten, shenoKalimin, shto, teMbetura } from './arkivi.js';
import { RAJONET, dataLokale, pyet, shtoDite } from './keds.js';

const HAPI = 1000; // së paku një sekondë mes dy kërkesave, sipas RREGULLAT.md
const PRITJET = [5_000, 15_000]; // sa pritet para provës së dytë dhe të tretë
const NDALU_PAS = 3; // pas kaq dështimeve radhazi faqja nuk ngarkohet më

export async function kalimi({
  dosja,
  nga,
  dite = 5,
  faqja,
  hapi = HAPI,
  pritjet = PRITJET,
  tani = () => new Date(),
  trego = () => {},
}) {
  const sot = dataLokale(tani());
  const fillimi = nga ?? sot;
  const puna = Array.from({ length: dite }, (_, n) => ({
    data: shtoDite(fillimi, n),
    rajonet: Object.keys(RAJONET),
  }));
  const merren = new Set(puna.map((p) => p.data));
  puna.push(...(await teMbetura(dosja, sot)).filter((p) => !merren.has(p.data)));

  const permbledhja = {
    koha: tani().toISOString(),
    nga: fillimi,
    dite,
    kerkesa: 0,
    i_ri: 0,
    ndryshoi: 0,
    u_hoq: 0,
    njesoj: 0,
    pa_njoftim: 0,
    vit_tjeter: 0,
    gabim: 0,
    gabimet: {},
  };
  let radhazi = 0;
  let kerkesaEFundit = -Infinity;

  async function lexo(rajoni, data) {
    if (radhazi >= NDALU_PAS) return { gjendja: 'gabim', gabimi: 'nuk u pyet, faqja nuk punonte' };
    const provat = radhazi ? 1 : pritjet.length + 1;
    let rezultati;
    for (let n = 0; n < provat; n++) {
      if (n) await prit(pritjet[n - 1]);
      const mbetet = kerkesaEFundit + hapi - performance.now();
      if (mbetet > 0) await prit(mbetet);
      kerkesaEFundit = performance.now();
      permbledhja.kerkesa++;
      rezultati = await pyet(rajoni, data, { faqja });
      // Kërkesa nuk e ka vitin: pas Vitit të Ri, një përgjigje e zbrazët nuk thotë asgjë për vitin e kaluar.
      if (rezultati.gjendja === 'pa_njoftim' && data.slice(0, 4) < sot.slice(0, 4)) {
        return { gjendja: 'gabim', gabimi: 'viti ka kaluar, faqja nuk e jep më këtë ditë' };
      }
      if (rezultati.gjendja !== 'gabim') break;
    }
    radhazi = rezultati.gjendja === 'gabim' ? radhazi + 1 : 0;
    return rezultati;
  }

  for (const { data, rajonet } of puna) {
    const dita = await lexoDiten(dosja, data);
    const ndodhi = {};
    for (const rajoni of rajonet) {
      const rezultati = await lexo(rajoni, data);
      ndodhi[rajoni] = shto(dita, rajoni, rezultati, tani().toISOString());
      permbledhja[ndodhi[rajoni]]++;
      if (rezultati.vitTjeter) permbledhja.vit_tjeter++;
      if (rezultati.gabimi) permbledhja.gabimet[rezultati.gabimi] = (permbledhja.gabimet[rezultati.gabimi] ?? 0) + 1;
    }
    await ruajDiten(dosja, dita);
    trego(data, ndodhi);
  }

  await shenoKalimin(dosja, permbledhja);
  return permbledhja;
}

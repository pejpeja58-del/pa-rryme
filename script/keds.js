// Pyet faqen e KEDS-it: një kërkesë për një rajon dhe një ditë.

export const FAQJA = 'https://www.keds-energy.com';
const RRUGA = '/NetworkWorksFront/GetNetworkWorksByFilters';

// Numrat i cakton faqja e KEDS-it. Numri 3 nuk përdoret.
export const RAJONET = {
  Prishtinë: 1,
  Pejë: 2,
  Prizren: 4,
  Ferizaj: 5,
  Mitrovicë: 6,
  Gjakovë: 7,
  Gjilan: 8,
};

/** Shifra e parë e kodit e tregon rajonin e daljes. */
export const RAJONI_I_KODIT = { 1: 'Prishtinë', 3: 'Prizren', 4: 'Ferizaj', 5: 'Pejë', 6: 'Gjilan', 7: 'Mitrovicë', 8: 'Gjakovë' };

// Ora e Kosovës, edhe kur skripti punon në një server jashtë saj.
const kalendari = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Tirane' });

/** Data në Kosovë si "2027-01-31". */
export const dataLokale = (koha) => kalendari.format(koha);

/** Data n ditë më vonë, ose më herët kur n është negativ. */
export function shtoDite(data, n) {
  const [viti, muaji, dita] = data.split('-').map(Number);
  return new Date(Date.UTC(viti, muaji - 1, dita + n)).toISOString().slice(0, 10);
}

/** KEDS-i e shkruan datën si "/Date(1797548400000)/", që është mesnata në Kosovë. */
function dataEPergjigjes(pergjigjja) {
  const ms = /^\/Date\((-?\d+)\)\/$/.exec(pergjigjja.Date)?.[1];
  return ms ? dataLokale(new Date(Number(ms))) : null;
}

const gabim = (gabimi) => ({ gjendja: 'gabim', gabimi });

/**
 * Kthen një nga këto:
 *   { gjendja: 'njoftim', pergjigjja }      përgjigjja origjinale, e paprekur
 *   { gjendja: 'pa_njoftim' }               KEDS-i nuk ka publikuar asgjë për atë ditë
 *   { gjendja: 'pa_njoftim', vitTjeter }    ktheu njoftimin e të njëjtës ditë nga një vit tjetër
 *   { gjendja: 'gabim', gabimi }            nuk u lexua, prandaj duhet pyetur prapë
 */
export async function pyet(rajoni, data, { faqja = FAQJA, afati = 20_000 } = {}) {
  const [, muaji, dita] = data.split('-').map(Number);
  let pergjigjja;
  try {
    const r = await fetch(faqja + RRUGA, {
      method: 'POST',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        'User-Agent': 'PaRryme/0.1 (+https://github.com/pejpeja58-del/pa-rryme)',
      },
      body: new URLSearchParams({ district: RAJONET[rajoni], day: dita, month: muaji, languageId: 1 }),
      signal: AbortSignal.timeout(afati),
    });
    const teksti = await r.text();
    if (!r.ok) return gabim(`HTTP ${r.status}`);
    if (!teksti.trim()) return { gjendja: 'pa_njoftim' };
    pergjigjja = JSON.parse(teksti);
  } catch (e) {
    if (e instanceof SyntaxError) return gabim('përgjigjja nuk është JSON');
    return gabim(e.name === 'TimeoutError' ? 'nuk u përgjigj me kohë' : 'lidhja dështoi');
  }

  if (pergjigjja === null) return { gjendja: 'pa_njoftim' };
  const kthyer = dataEPergjigjes(pergjigjja);
  if (!kthyer || pergjigjja.RegionId?.ID !== RAJONET[rajoni] || typeof pergjigjja.Description?.Description !== 'string') {
    return gabim('formati i përgjigjes ka ndryshuar');
  }

  // Kërkesa nuk e ka vitin, prandaj viti kontrollohet te përgjigjja.
  if (kthyer !== data) {
    if (kthyer.slice(5) !== data.slice(5)) return gabim('përgjigjja është për një ditë tjetër');
    return { gjendja: 'pa_njoftim', vitTjeter: Number(kthyer.slice(0, 4)) };
  }
  return { gjendja: 'njoftim', pergjigjja };
}

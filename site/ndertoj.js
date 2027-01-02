// Komanda: node site/ndertoj.js --dosja ../pa-rryme-arkiv --dalja ../faqja
// E ndërton faqen nga ditët e pastruara: sot, katër ditët në vijim dhe historinë. Origjinalet nuk i lexon.

import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { siKomande } from '../script/nisja.js';
import { lexoRaportet, ngjarjet } from '../script/raportet.js';
import { skedaret } from '../script/shkarkimi.js';
import { komunatPaNderprerje, statistikat } from '../script/statistikat.js';
import { RAJONET, esc, grupet, kurU, mesazhet, neKosove, rreshti, shtoDite } from './faqja.js';
import { GJUHA, komuna, meFjale, meLink, rajoni, t, vendosGjuhen } from './gjuha.js';
import { celesiIVendit, ndertoIndeksin, paPjese, perLink } from './kerkimi.js';
import { kaNumra, linketEViteve, vitiMeNumra } from './numrat.js';
import { DALIN } from './raporti.js';
import { kolonatHtml, skedari, vitetHtml } from './shkarko.js';

const BURIMI = fileURLToPath(new URL('.', import.meta.url));
const MODULET = ['gjuha.js', 'kerkimi.js', 'faqja.js', 'lagjja.js', 'raporti.js', 'butonat.js', 'harta.js']; // secili i merr vetëm ata para tij
const TE_PERBASHKETA = ['stili.css', 'pa-js.css', 'ikona.svg', 'shkronjat', 'sw.js'];
const DITE = 5; // aq sa i jep KEDS-i përpara; kështu faqja vlen edhe kur një lexim dështon

/** Vetëm fushat që i duhen faqes, që ajo të hapet shpejt edhe me internet të dobët. */
const shkurto = ({ id, rajoni, lloji, stacioni, daljet, shtrirja, oraret, vendet, komunat, arsyeja, shenimet }) => ({
  id, rajoni, lloji, stacioni, shtrirja, oraret, vendet, komunat, arsyeja,
  daljet: daljet.map(({ emri, kodi }) => ({ emri, kodi })),
  shenimet: shenimet.filter((s) => s === 'emra_te_panjohur'),
});

export const perFaqen = ({ data, burimi, rajonet, ne_kontroll, nderprerjet }) => ({
  data,
  ...(burimi.vonuar && { vonuar: burimi.vonuar }),
  rajonet,
  ne_kontroll,
  nderprerjet: nderprerjet.map((r) => ({
    ...shkurto(r),
    gjendja: r.gjendja,
    ndryshimet: r.ndryshimet.filter((n) => n.fusha === 'oraret').map(({ fusha, para }) => ({ fusha, para })),
  })),
});

/**
 * Historia e një viti deri dje, sipas komunave: { Pejë: { mungojne, nderprerjet } }. `mungojne` janë ditët kur nuk e dimë
 * çka ka njoftuar KEDS-i për rajonin e komunës: dita nuk është te arkivi, nuk u lexua, ose njoftimi doli bosh.
 */
export function historiaEVitit(viti, ditet, komunat, sot) {
  const teKaluarat = new Map(ditet.filter((d) => d.data < sot).map((d) => [d.data, d]));
  const krejt = [];
  for (let d = `${viti}-01-01`; d < sot && d.startsWith(viti); d = shtoDite(d, 1)) krejt.push(d);
  const nderprerjet = [...teKaluarat.values()].flatMap((d) => d.nderprerjet.filter((r) => r.gjendja !== 'hequr').map((r) => ({ data: d.data, ...shkurto(r) })));
  const paDitur = (gjendja) => !gjendja || gjendja === 'gabim' || gjendja === 'njoftim_bosh';
  return Object.fromEntries(
    Object.entries(komunat).map(([k, { rajoni }]) => [
      k,
      { mungojne: krejt.filter((d) => paDitur(teKaluarat.get(d)?.rajonet[rajoni])).length, nderprerjet: nderprerjet.filter((r) => r.komunat.includes(k)) },
    ]),
  );
}

/**
 * Rrugët që i përmend historia, për kërkimin: { Pejë: ["Rr. …"] }. Emri pa "Rr." nuk merret, sepse mund të jetë njeri, dhe
 * ai shumë i gjatë është listë vendesh. "Rr. Alfa te shkolla" gjendet te "Rr. Alfa", prandaj mbetet vetëm më i shkurtri.
 */
export function rrugetNga(nderprerjet) {
  const rruget = {};
  for (const r of nderprerjet) {
    for (const v of r.vendet.map(paPjese)) if (r.komunat.length && v.length < 60 && /^(?:Rr\.|Rruga|Bulevardi|Sheshi)\s/.test(v)) (rruget[r.komunat[0]] ??= new Map()).set(celesiIVendit(v), v);
  }
  const shkurto = (emrat) => [...emrat].filter(([k]) => ![...emrat.keys()].some((x) => k.startsWith(`${x} `))).map(([, v]) => v);
  return Object.fromEntries(Object.entries(rruget).map(([k, emrat]) => [k, shkurto(emrat).sort((a, b) => a.localeCompare(b, 'sq'))]));
}

/** Sa ndërprerje nuk hyjnë te asnjë vend, sepse nuk e kanë vendin ose komunën. */
export function paVend(nderprerjet) {
  const krejt = nderprerjet.filter((r) => r.gjendja !== 'hequr');
  const perqindja = Math.round((100 * krejt.filter((r) => !r.vendet.length || !r.komunat.length).length) / krejt.length);
  return perqindja
    ? t('Rreth {pjesa} e ndërprerjeve nuk hyjnë te asnjë vend, sepse njoftimi nuk e shkruan vendin, ose nuk dihet në cilën komunë është.', { pjesa: `${perqindja}%` })
    : t('Disa ndërprerje nuk hyjnë te asnjë vend, sepse njoftimi nuk e shkruan vendin, ose nuk dihet në cilën komunë është.');
}

/** Faqja pa JavaScript: dy ditët njëra pas tjetrës, me orarin e plotë. */
function listaPaJs(T, tani) {
  const { data: sot } = neKosove(tani);
  return [sot, shtoDite(sot, 1)]
    .map((data, i) => {
      const dita = T.ditet.find((d) => d.data === data);
      const g = grupet(dita?.nderprerjet ?? [], false, '');
      const rreshtat = g.flatMap((x) => x.rreshtat).map((x) => rreshti(x, { meRajon: true }));
      const m = mesazhet(dita, { eshteSot: i === 0, gjetur: rreshtat.length, tani });
      return `<section${i ? ' class="neser"' : ''}><h2>${i ? t('Nesër') : t('Sot')}, ${meFjale(data)}</h2>${m.join('')}<ul>${rreshtat.join('')}</ul></section>`;
    })
    .join('');
}

/**
 * E mbush një shabllon. `{{Shikoje edhe [faqen e KEDS-it].|https://…}}` përkthehet, dhe fjalët mes kllapave bëhen link.
 * `<!-- emri -->` merret nga `vlerat`; ajo që nuk është aty mbetet siç është.
 */
export const mbush = (shablloni, vlerat = {}) =>
  shablloni
    .replace(/\{\{([^}|]+)((?:\|[^}|]+)*)\}\}/g, (e, teksti, adresat) => adresat.split('|').slice(1).reduce(meLink, t(teksti)))
    .replace(/<!-- ([\w-]+) -->/g, (e, emri) => vlerat[emri] ?? e);

/** Modulet e shfletuesit marrin tekstet e përkthyera vetë te kodi, prandaj askush nuk e shkarkon gjuhën që nuk e lexon. */
export const perktheModulin = (kodi, { kodi: k, tekstet = {}, ...gjuha }) =>
  kodi
    .replace(/export const GJUHA = \{[^]*?\n\};/, () => `export const GJUHA = ${JSON.stringify({ kodi: k, ...gjuha, vendet: {}, tekstet: {} })};`)
    .replace(/\bt\('((?:[^'\\]|\\.)+)'/g, (e, teksti) => `t(${JSON.stringify(tekstet[teksti] ?? teksti)}`);

/** Linqet e gjuhëve te koka: e njëjta faqe në secilën gjuhë. */
function gjuhetHtml(gjuhet, skedari) {
  const [kjo] = gjuhet.filter((g) => (g.kodi ?? 'sq') === GJUHA.kodi);
  const linku = (g) => `<a href="${kjo.dosja && '../'}${g.dosja}${skedari}" lang="${g.kodi}" hreflang="${g.kodi}"${g === kjo ? ' aria-current="true"' : ''}>${g.emri}</a>`;
  return `<nav class="gjuhet" aria-label="${t('Gjuha')}">${gjuhet.map(linku).join(' ')}</nav>`;
}

/** Çka hyn te shablloni `index.html`. `T`: { lexuar, ditet, prova? }. */
export function kryefaqja(T, tani) {
  const { data: sot, ora } = neKosove(tani);
  return {
    prova: T.prova ? `<p class="prova">${t('Provë me një ditë të kaluar: {data} {viti}, ora {ora}.', { data: meFjale(sot), viti: sot.slice(0, 4), ora })}</p>` : '',
    ditet: [0, 1].map((i) => `<button type="button" aria-pressed="${!i}">${i ? t('Nesër') : t('Sot')}, ${meFjale(shtoDite(sot, i), 'S')}</button>`).join(''),
    rajonet: [null, ...RAJONET].map((q) => `<button type="button" aria-pressed="${!q}"${q ? ` data-rajoni="${esc(q)}"` : ''}><b>${esc(q ? rajoni(q) : t('Krejt'))}</b><span>–</span></button>`).join(''),
    lista: listaPaJs(T, tani),
    lexuar: kurU(T.lexuar, tani),
    'te-dhenat': JSON.stringify(T).replaceAll('<', '\\u003c'),
  };
}

/** Rregullat e sigurisë së faqes e lejojnë vetëm skriptin e shkurtër që është brenda saj, sipas shumës së tij. */
const lejaESkriptit = (html) => `'sha256-${createHash('sha256').update(/<script>([^<]*)<\/script>/.exec(html)?.[1] ?? '').digest('base64')}'`;

const versioni = (teksti) => createHash('sha256').update(teksti).digest('hex').slice(0, 8);
const lexoJson = async (rruga) => JSON.parse(await readFile(rruga, 'utf8'));

/** Gjuhët e faqes, e para shqipja, secila me dosjen e vet. Emrat serbisht të fshatrave janë te data/. */
export async function lexoGjuhet() {
  const lexo = async (dosja) => ({ dosja: `${dosja}/`, ...(await lexoJson(join(BURIMI, `gjuhet/${dosja}.json`))) });
  const [sr, en] = await Promise.all(['sr', 'en'].map(lexo));
  return [{ dosja: '', kodi: GJUHA.kodi, emri: GJUHA.emri }, { ...sr, vendet: await lexoJson(join(BURIMI, '../data/vendet-sr.json')) }, en];
}

/** Koha e leximit të fundit që dha diçka, nga ditari i kalimeve. Ditët para tij e kanë vetëm datën. */
async function leximiIFundit(dosja, ditet) {
  const vitet = (await readdir(join(dosja, 'kalimet')).catch(() => [])).filter((s) => s.endsWith('.jsonl')).sort();
  for (const s of vitet.reverse()) {
    const kalimet = (await readFile(join(dosja, 'kalimet', s), 'utf8')).split('\n').filter(Boolean).map((r) => JSON.parse(r));
    const mire = kalimet.findLast((k) => k.gabim < k.kerkesa && k.nga <= ditet.at(-1).data && k.koha.slice(0, 10) >= shtoDite(ditet[0].data, -2));
    if (mire) return mire.koha;
  }
  return ditet[0].burimi.lexuar;
}

async function main() {
  const { values: o } = parseArgs({ options: { dosja: { type: 'string' }, dalja: { type: 'string' }, prova: { type: 'string' }, raporto: { type: 'string' } } });
  if (!o.dosja || !o.dalja || (o.prova && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(o.prova)) || (o.raporto && !/^(?:https:\/\/|\/)[\w./-]+$/.test(o.raporto))) {
    console.error('Përdorimi: node site/ndertoj.js --dosja ../pa-rryme-arkiv --dalja ../faqja [--prova 2026-12-18T12:20] [--raporto https://…]');
    process.exit(2);
  }
  // Ora e provës jepet si në Kosovë. Zhvendosja merret nga vetë kalendari, sepse ndryshon verës dhe dimrit.
  const sikurUtc = o.prova && new Date(`${o.prova}:00Z`);
  const { data, ora } = sikurUtc ? neKosove(sikurUtc) : {};
  const tani = sikurUtc ? new Date(2 * sikurUtc - new Date(`${data}T${ora}:00Z`)) : new Date();
  const { data: sot } = neKosove(tani);

  const ditet = [];
  for (let i = 0; i < DITE; i++) {
    const d = shtoDite(sot, i);
    const dita = await lexoJson(join(o.dosja, 'pastruar', d.slice(0, 4), `${d}.json`)).catch((e) => (e.code === 'ENOENT' ? null : Promise.reject(e)));
    if (dita) ditet.push(dita);
  }
  // Një faqe pa asnjë ditë do të dukej sikur rryma nuk ndalet askund.
  if (ditet[0]?.data !== sot) {
    console.error(`Te arkivi nuk është dita e sotme, ${sot}. Faqja nuk u ndërtua.`);
    process.exit(1);
  }

  const lexoFjalorin = async (emri) => [emri, await lexoJson(join(BURIMI, `../data/${emri}.json`))];
  const fjalori = Object.fromEntries(await Promise.all(['komunat', 'vendet', 'lagjet'].map(lexoFjalorin)));

  // Historia ndahet sipas viteve dhe komunave, që kush e kërkon lagjen e vet të marrë vetëm pak KB.
  const vitet = {};
  const meNumra = {}; // vitet që kanë mjaft ditë për faqen „Viti me numra“
  const shkarkimet = [];
  const neHistori = [];
  const teLajmeruara = new Map(); // ndërprerjet e secilës ditë, për t'i hequr nga raportet e njerëzve
  for (const viti of (await readdir(join(o.dosja, 'pastruar'))).filter((v) => /^\d{4}$/.test(v) && v <= sot.slice(0, 4)).sort()) {
    const emrat = (await readdir(join(o.dosja, 'pastruar', viti))).filter((s) => s.endsWith('.json')).sort();
    const ditetEVitit = await Promise.all(emrat.map((s) => lexoJson(join(o.dosja, 'pastruar', viti, s))));
    for (const { data, nderprerjet } of ditetEVitit) teLajmeruara.set(data, nderprerjet.map((r) => ({ ...r, data })));
    if (sot <= `${viti}-01-01`) continue;
    const historia = historiaEVitit(viti, ditetEVitit, fjalori.komunat, sot);
    vitet[viti] = versioni(JSON.stringify(historia));
    const teKaluarat = ditetEVitit.filter((d) => d.data < sot);
    const rreshtat = teKaluarat.flatMap((d) => d.nderprerjet);
    neHistori.push(...rreshtat);
    const s = teKaluarat.length && statistikat(teKaluarat);
    if (s && kaNumra(s)) meNumra[viti] = s;
    if (rreshtat.length) {
      await mkdir(join(o.dalja, 'shkarko'), { recursive: true });
      const madhesite = {};
      for (const [lloji, permbajtja] of Object.entries(skedaret(teKaluarat))) {
        await writeFile(join(o.dalja, skedari(viti, lloji)), permbajtja);
        madhesite[lloji] = Buffer.byteLength(permbajtja);
      }
      const hequr = rreshtat.filter((r) => r.gjendja === 'hequr').length;
      shkarkimet.push({ viti, deri: s.deri, nderprerje: rreshtat.length - hequr, hequr, pa_lexuar: s.pa_lexuar, madhesite });
    }
    await mkdir(join(o.dalja, 'historia', viti), { recursive: true });
    for (const [k, x] of Object.entries(historia)) await writeFile(join(o.dalja, 'historia', viti, `${perLink(k)}.json`), JSON.stringify(x) + '\n');
  }

  // Kjo thuhet vetëm kur arkivi ka së paku një vit të plotë. Te pak ditë mungojnë edhe komuna që njoftohen rregullisht.
  const paNjoftim = Object.values(meNumra).some((s) => s.deri.endsWith('-12-31')) ? komunatPaNderprerje(neHistori) : [];
  for (const k of paNjoftim) fjalori.komunat[k].pa_njoftim = true;
  fjalori.rruget = rrugetNga(neHistori);

  // Raportet e njerëzve dalin në një skedar të vetin dhe nuk prekin asgjë tjetër: as historinë, as numrat, as shkarkimin.
  const raportet = (await lexoRaportet(o.dosja)).filter((r) => r.data <= sot && r.data >= shtoDite(sot, -DALIN));
  const tePaverifikuara = raportet.length ? ngjarjet(raportet, ndertoIndeksin(fjalori), (data) => teLajmeruara.get(data) ?? []) : {};
  const meRaporte = Object.keys(tePaverifikuara).length && JSON.stringify(tePaverifikuara) + '\n';
  if (meRaporte) await writeFile(join(o.dalja, 'raportet.json'), meRaporte);

  const gjuhet = await lexoGjuhet();
  // Komuna gjendet me emrin e secilës gjuhë: kush shkruan "Peć" e gjen Pejën edhe te faqja shqip.
  for (const [k, x] of Object.entries(fjalori.komunat)) x.tjera = [...new Set([...(x.tjera ?? []), ...gjuhet.flatMap((g) => g.komunat?.[k] ?? [])])];
  for (const emri of TE_PERBASHKETA) await cp(join(BURIMI, emri), join(o.dalja, emri), { recursive: true });
  const [, kufijte] = await lexoFjalorin('kufijte');
  const T = { lexuar: await leximiIFundit(o.dosja, ditet), ...(o.prova && { prova: tani.toISOString() }), ...(o.raporto && { raporto: o.raporto }), ...(meRaporte && { raportet: versioni(meRaporte) }), vitet, ditet: ditet.map(perFaqen) };

  for (const gjuha of gjuhet) {
    const { dosja, ...g } = gjuha;
    const rrenja = dosja && '../';
    const shkruaj = async (emri, permbajtja) => writeFile(join(o.dalja, dosja, emri), permbajtja);
    await mkdir(join(o.dalja, dosja), { recursive: true });
    vendosGjuhen(dosja ? g : {});

    // Me versionin te adresa, shfletuesi nuk i përzien skedarët e vjetër me të rinjtë.
    const versionet = { 'stili.css': versioni(await readFile(join(BURIMI, 'stili.css'))) };
    const meVersione = (teksti) => teksti.replace(/(?<=["'](?:\.\/)?)([\w-]+\.(?:js|css))(?=["'])/g, (e) => (versionet[e] ? `${e}?v=${versionet[e]}` : e));
    for (const emri of MODULET) {
      const burimi = await readFile(join(BURIMI, emri), 'utf8');
      const kodi = meVersione(dosja ? perktheModulin(burimi, g) : burimi);
      versionet[emri] = versioni(kodi);
      await shkruaj(emri, kodi);
    }
    const nga = async (shablloni, emri, vlerat) => {
      const teksti = await readFile(join(BURIMI, shablloni), 'utf8');
      const html = mbush(teksti, { gjuha: GJUHA.kodi, gjuhet: gjuhetHtml(gjuhet, emri), skripti: lejaESkriptit(teksti), ...vlerat });
      await shkruaj(emri, meVersione(html).replace(/(?<= href=")(?=(?:stili\.css|pa-js\.css|ikona\.svg|shkronjat\/))/g, rrenja));
    };

    // Te serbishtja edhe fshatrat dalin me emrin e tyre serbisht. Faqja i merr me vete vetëm ata të këtyre ditëve.
    const emrat = {};
    for (const r of g.vendet ? T.ditet.flatMap((d) => d.nderprerjet) : []) {
      for (const k of r.komunat) for (const v of r.vendet.map(paPjese)) if (g.vendet[k]?.[v]) (emrat[k] ??= {})[v] = g.vendet[k][v];
    }
    const kerkimi = JSON.stringify({ ...fjalori, ...(rrenja && { serbisht: gjuhet.find((x) => x.vendet).vendet }) }) + '\n';
    const Tg = { ...T, fjalori: versioni(kerkimi), ...(rrenja && { rrenja }), ...(g.vendet && { emrat }) };
    await shkruaj('kerkimi.json', kerkimi);
    await shkruaj('te-dhenat.json', JSON.stringify(Tg) + '\n');

    const linket = linketEViteve(Object.keys(meNumra)) + (shkarkimet.length ? `<p>${meLink(t('[Merri të dhënat] për Excel, si CSV ose JSON.'), 'shkarko.html')}</p>` : '');
    const kutia = o.raporto?.startsWith('https://') ? ` ${new URL(o.raporto).origin}` : '';
    await nga('index.html', 'index.html', { ...kryefaqja(Tg, tani), linket, kutia });
    await nga('si-numerohet.html', 'si-numerohet.html', {
      'pa-vend': paVend(neHistori),
      'pa-komuna': paNjoftim.length ? `<li>${t('Njoftimet nuk i përmendin kurrë këto komuna: {komunat}. Për to nuk dimë gjë.', { komunat: paNjoftim.map(komuna).join(', ') })}</li>` : '',
    });
    if (shkarkimet.length) await nga('shkarko.html', 'shkarko.html', { vitet: vitetHtml(shkarkimet, rrenja), kolonat: kolonatHtml() });
    for (const [viti, s] of Object.entries(meNumra)) await nga('viti.html', `viti-${viti}.html`, vitiMeNumra(s, Object.keys(meNumra), kufijte));
  }
  vendosGjuhen();
  console.log(`Faqja u ndërtua për ${sot}: ${T.ditet.length} ditë me ${T.ditet.reduce((n, d) => n + d.nderprerjet.length, 0)} ndërprerje, dhe ${neHistori.length} te historia.`);
}

if (siKomande(import.meta.url)) await main();

// Komanda: npm run prova
// E ndërton faqen me ditën e shembullit dhe e hap te ky kompjuter. Kur ruan një skedar, e ndërton prapë. Dita është e
// vërtetë, kurse historia para saj dhe raportet e njerëzve janë të shpikura, sepse arkivi nuk është publik.

import { execFile } from 'node:child_process';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { pergjigju } from '../kutia/kutia.js';
import { shtoDite } from '../script/keds.js';
import { siKomande } from '../script/nisja.js';
import { shtoRaportet } from '../script/raportet.js';

const REPOJA = fileURLToPath(new URL('..', import.meta.url));
const DITA = '2026-12-18';
const ORA = '12:20'; // në këtë orë disa ndërprerje kanë mbaruar, disa janë duke ndodhur dhe disa vijnë më vonë
const PORTA = 8026;
const SHENIMI = 'Provë: 18 dhjetor 2026, ora 12:20. Historia para kësaj dite dhe raportet e njerëzve janë të shpikura.';
const LLOJET = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

// Çdo herë nis program i ri, që të vlejë kodi i porsaruajtur dhe jo ai që u lexua në fillim. Nga gabimi hiqen rreshtat e
// vetë Node-it, që të mbetet ai i skedarit.
const nis = (...komanda) =>
  new Promise((gati) =>
    execFile(process.execPath, komanda, { cwd: REPOJA }, (gabimi, dalja, gabimet) => gati({ mire: !gabimi, teksti: (dalja + gabimet.replace(/^ +at .*\bnode:.*\n?/gm, '')).trim() })),
  );

/**
 * Një vit i shpikur: çdo ditë para shembullit merr disa ndërprerje të tij, disa muaj më shumë e disa më pak. Kështu kanë çka
 * të tregojnë edhe faqja e vendit, viti me numra dhe shkarkimi.
 */
export function ditetEShpikura(shembulli) {
  const dalin = [];
  for (let i = 0, d = `${DITA.slice(0, 4)}-01-01`; d < DITA; d = shtoDite(d, 1), i++) {
    const nderprerjet = shembulli.nderprerjet
      .filter((r, n) => (7 * i + 5 * n) % 23 < 1 + (Number(d.slice(5, 7)) % 4))
      .map((r) => ({ ...r, id: r.id.replace(DITA, d), arsyeja: 'E shpikur, vetëm për provë' }));
    const gjendja = (q) => (nderprerjet.some((r) => r.rajoni === q) ? 'njoftim' : 'pa_njoftim');
    dalin.push({ ...shembulli, data: d, rajonet: Object.fromEntries(Object.keys(shembulli.rajonet).map((q) => [q, gjendja(q)])), nderprerjet });
  }
  return dalin;
}

/** E ndërton faqen te `dosja/faqja`. Listat shikohen të parat, sepse gabimin e tyre e thonë me fjalë. */
export async function nderto(dosja) {
  const arkivi = join(dosja, 'arkivi', 'pastruar', DITA.slice(0, 4));
  await mkdir(arkivi, { recursive: true });
  const shembulli = JSON.parse(await readFile(join(REPOJA, 'data', 'shembuj', `${DITA}.json`), 'utf8'));
  for (const dita of [...ditetEShpikura(shembulli), shembulli]) await writeFile(join(arkivi, `${dita.data}.json`), JSON.stringify(dita));
  const listat = await nis('script/listat.js');
  return listat.mire ? nis('site/ndertoj.js', '--dosja', join(dosja, 'arkivi'), '--dalja', join(dosja, 'faqja'), '--prova', `${DITA}T${ORA}`, '--raporto', '/kutia') : listat;
}

/** Tri ndërprerje të shpikura te Vitomirica. E fundit ka vetëm një raport, prandaj nuk del derisa të dërgohet edhe një. */
export const raportetEShpikura = [
  ['2026-12-17', '18:30', '19:45'], ['2026-12-17', '18:40', '19:50'], ['2026-12-17', '18:30', null],
  ['2026-12-12', '23:40', '01:10'], ['2026-12-13', '00:05', '01:15'],
  ['2026-12-18', '08:00', '09:30'],
].map(([data, nga, deri], i) => ({ id: i + 1, marre: `${DITA}T10:00Z`, vendi: 'peje/vitomirice', data, nga, deri }));

/** Kutia e raporteve te ky kompjuter: i njëjti kod si te Cloudflare-i, por raportet shkojnë te arkivi i provës. */
const kutia = async (kerkesa, arkivi) => {
  const pjeset = [];
  for await (const x of kerkesa) pjeset.push(x);
  const { method, headers } = kerkesa;
  const raporti = new Request('http://localhost/kutia', { method, headers, body: Buffer.concat(pjeset) });
  return pergjigju(raporti, { FAQJA: headers.origin }, { shto: (r) => shtoRaportet(arkivi, [r]) }, new Date(`${DITA}T${ORA}+01:00`));
};

/**
 * I jep skedarët e një dosjeje, si GitHub Pages. Në krye të çdo faqeje del shënimi, që numrat e shpikur të mos merren për të
 * vërtetë. Raportet e dërguara nga formulari shkojnë te `arkivi`.
 */
export const serveri = (dosja, arkivi) =>
  createServer(async (kerkesa, pergjigjja) => {
    const jep = (kodi, lloji, permbajtja) => pergjigjja.writeHead(kodi, { 'Content-Type': lloji, 'Cache-Control': 'no-cache' }).end(permbajtja);
    try {
      if (kerkesa.method === 'POST' && kerkesa.url === '/kutia') return pergjigjja.writeHead((await kutia(kerkesa, arkivi)).status).end();
      const rruga = decodeURIComponent(kerkesa.url.replace(/[?#].*/, ''));
      if (!rruga.startsWith('/') || /\.\.|[\\:\0]/.test(rruga)) throw new Error('Rruga del jashtë dosjes.');
      const skedari = join(dosja, rruga, rruga.endsWith('/') ? 'index.html' : '');
      if ((await stat(skedari)).isDirectory()) return pergjigjja.writeHead(301, { Location: `${kerkesa.url.replace(/[?#].*/, '')}/` }).end();
      const lloji = LLOJET[extname(skedari)] ?? 'application/octet-stream';
      const permbajtja = await readFile(skedari);
      jep(200, lloji, extname(skedari) === '.html' ? String(permbajtja).replace(/<p class="prova">.*?<\/p>/, '').replace('<body>', `<body><p class="prova">${SHENIMI}</p>`) : permbajtja);
    } catch {
      jep(404, LLOJET['.txt'], 'Kjo faqe nuk ekziston.');
    }
  });

/** E hap te porta e kërkuar. Kur atë e ka zënë diçka tjetër, merr një të lirë. */
export const hape = (s, porta) =>
  new Promise((gati, gabim) => {
    s.once('error', (e) => (porta && /EADDRINUSE|EACCES/.test(e.code) ? gati(hape(s, 0)) : gabim(e)));
    s.listen(porta, '127.0.0.1', () => gati(s.address().port));
  });

/**
 * Kur u ndryshua secili skedar. Pyeten vetë dosjet, sepse njoftimet e sistemit nuk vijnë kudo: mungojnë te dosjet e
 * Windows-it të hapura nga Linux-i, dhe në disa versione të Node-it pas ruajtjes së parë.
 */
async function ndryshimet() {
  const skedaret = await Promise.all(['data', 'kutia', 'prova/arkivi/raporte', 'script', 'site'].map(async (d) => (await readdir(join(REPOJA, d), { recursive: true })).map((e) => join(REPOJA, d, e))));
  return (await Promise.all(skedaret.flat().map(async (s) => `${s} ${(await stat(s).catch(() => null))?.mtimeMs}`))).join('\n');
}

async function main() {
  const dosja = join(REPOJA, 'prova');
  await rm(dosja, { recursive: true, force: true });
  await shtoRaportet(join(dosja, 'arkivi'), raportetEShpikura);
  let adresa;
  for (let para; ; await setTimeout(500)) {
    const tani = await ndryshimet();
    if (tani === para) continue;
    para = tani;
    const { mire, teksti } = await nderto(dosja);
    console.log(mire ? `${new Date().toTimeString().slice(0, 8)}  Faqja u ndërtua.${adresa ? ' Rifreskoje te shfletuesi.' : ''}` : `\n${teksti}\n\nFaqja mbeti siç ishte. Ndreqe skedarin dhe ruaje prapë.`);
    if (adresa) continue;
    adresa = `http://localhost:${await hape(serveri(join(dosja, 'faqja'), join(dosja, 'arkivi')), PORTA)}/`;
    console.log(`\nHape ${adresa} te shfletuesi. Serbisht është te ${adresa}sr/, anglisht te ${adresa}en/.\nDita është e vërtetë, kurse historia para saj është e shpikur. Kur ruan një skedar, faqja ndërtohet prapë. Për ta ndalur: Ctrl+C.\n`);
  }
}

if (siKomande(import.meta.url)) await main();

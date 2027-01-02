// Kutia ku bien raportet e njerëzve. Punon te Cloudflare Workers, kurse te `npm run prova` i shkruan te një skedar.
// Ruan vetëm vendin, ditën dhe orët. Adresën e internetit të atij që dërgon nuk e ruan dhe nuk e shkruan askund.

const DITE = 7; // sa ditë prapa mund të raportohet
const MBAHEN = 30; // pas kaq ditësh raporti fshihet nga kutia, sepse arkivi e ka marrë me kohë
const NJEHERESH = 5000; // më shumë se kaq arkivi nuk merr në një kalim
const MADHESIA = 500; // shkronja, kurse një raport i vërtetë nuk i ka as 150
const ORA = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const kalendari = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Tirane', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const shtoDite = (data, n) => new Date(Date.parse(data) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * Raporti gati për ruajtje, ose null kur diçka nuk është si duhet. `vendi` është pjesa e linkut të vendit, si
 * "peje/vitomirice". Këtu shikohet vetëm forma e tij; ai që fjalori nuk e njeh nuk del kurrë te faqja.
 */
export function lexo({ vendi = '', data = '', nga = '', deri = '' }, tani = new Date()) {
  if (!/^[a-z\d-]{1,40}\/[a-z\d-]{1,80}$/.test(vendi) || !/^\d{4}-\d\d-\d\d$/.test(data) || !ORA.test(nga)) return null;
  if (Number.isNaN(Date.parse(data)) || shtoDite(data, 0) !== data || (deri && (!ORA.test(deri) || deri === nga))) return null;
  const sot = kalendari.format(tani); // "2027-03-12 20:00", sipas orës së Kosovës
  const fundi = deri && `${deri < nga ? shtoDite(data, 1) : data} ${deri}`;
  if (data < shtoDite(sot.slice(0, 10), -DITE) || `${data} ${nga}` > sot || fundi > sot) return null;
  return { marre: `${tani.toISOString().slice(0, 16)}Z`, vendi, data, nga, deri: deri || null };
}

/** Ruajtja te D1, databaza e Cloudflare-it. Tabela hapet vetë me raportin e parë. */
export const teD1 = (db) => {
  const tabela = () => db.prepare('CREATE TABLE IF NOT EXISTS raportet (id INTEGER PRIMARY KEY AUTOINCREMENT, marre TEXT NOT NULL, vendi TEXT NOT NULL, data TEXT NOT NULL, nga TEXT NOT NULL, deri TEXT)').run();
  return {
    async shto({ marre, vendi, data, nga, deri }) {
      const ruaj = () => db.prepare('INSERT INTO raportet (marre, vendi, data, nga, deri) VALUES (?, ?, ?, ?, ?)').bind(marre, vendi, data, nga, deri).run();
      try {
        await ruaj();
      } catch (e) {
        if (!/no such table/i.test(e.message)) throw e;
        await tabela();
        await ruaj();
      }
    },
    async pas(id, sa) {
      await tabela();
      return (await db.prepare('SELECT id, marre, vendi, data, nga, deri FROM raportet WHERE id > ? ORDER BY id LIMIT ?').bind(id, sa).all()).results;
    },
    fshiPara: (data) => db.prepare('DELETE FROM raportet WHERE marre < ?').bind(data).run(),
  };
};

/** Krahasohen shumat, që koha e përgjigjes të mos e tregojë sa shkronja të çelësit janë qëlluar. */
async function njesoj(a, b) {
  const [x, y] = await Promise.all([a, b].map((t) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));
  return new Uint8Array(x).join() === new Uint8Array(y).join();
}

/** Te IPv6 një shtëpi i ka të vetat krejt adresat me të njëjtin fillim. */
const lidhja = (ip) => (ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip);

/**
 * `mjedisi`: { FAQJA, CELESI?, KUFIRI? }. Kodet: 200 u ruajt, 400 nuk është raport i mundshëm, 403 nga një faqe tjetër ose
 * pa çelës, 429 shumë raporte nga e njëjta lidhje, 503 nuk u ruajt. Me GET raportet i merr vetëm arkivi, që e ka çelësin.
 */
export async function pergjigju(kerkesa, { FAQJA, CELESI, KUFIRI }, ruajtja, tani = new Date()) {
  const koka = (emri) => kerkesa.headers.get(emri) ?? '';
  if (kerkesa.method === 'GET') {
    if (!CELESI || !(await njesoj(koka('authorization'), `Bearer ${CELESI}`))) return new Response(null, { status: 403 });
    const raportet = await ruajtja.pas(Number(new URL(kerkesa.url).searchParams.get('pas')) || 0, NJEHERESH);
    await ruajtja.fshiPara(shtoDite(tani.toISOString().slice(0, 10), -MBAHEN));
    return Response.json(raportet);
  }
  const kthe = (status) => new Response(null, { status, headers: { 'Access-Control-Allow-Origin': FAQJA } });
  if (kerkesa.method !== 'POST') return kthe(405);
  if (koka('origin') !== FAQJA) return kthe(403); // një faqe tjetër nuk mund të dërgojë në emër të vizitorëve të vet
  // Numërimi mbahet vetëm në kujtesë, për një minutë. Te interneti i telefonit shumë njerëz e kanë të njëjtën adresë.
  if (KUFIRI && !(await KUFIRI.limit({ key: lidhja(koka('cf-connecting-ip')) })).success) return kthe(429);
  if (Number(koka('content-length')) > MADHESIA) return kthe(400);
  const teksti = await kerkesa.text();
  const raporti = teksti.length <= MADHESIA && lexo(Object.fromEntries(new URLSearchParams(teksti)), tani);
  if (!raporti) return kthe(400);
  try {
    await ruajtja.shto(raporti);
  } catch (e) {
    console.error(e);
    return kthe(503); // p.sh. kur databaza e ka arritur kufirin e ditës
  }
  return kthe(200);
}

export default { fetch: (kerkesa, mjedisi) => pergjigju(kerkesa, mjedisi, teD1(mjedisi.DB)) };

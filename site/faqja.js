// Renditja dhe tekstet e faqes "Sot dhe nesër". I përdorin butonat.js te shfletuesi dhe ndertoj.js kur e ndërton faqen, dhe
// provohen te faqja.test.js. Faqja e një lagjeje është te lagjja.js.
// Telefonat e vjetër (iPhone me iOS 15 e poshtë) nuk i njohin lookbehind-in, .at() dhe findLast(), prandaj këtu s'përdoren.

import { eShqip, komuna, meFjale, meLink, rajoni as emriIRajonit, t, vendi as emriIVendit } from './gjuha.js';
import { celesiIVendit, iTakon, kaKerkim, stacioniI } from './kerkimi.js';

export const RAJONET = ['Prishtinë', 'Pejë', 'Prizren', 'Ferizaj', 'Mitrovicë', 'Gjakovë', 'Gjilan'];
/** Llojet e punimeve, siç i ndan KEDS-i. Janë funksione, që të dalin në gjuhën e faqes. */
export const ARSYET = { siguria: () => t('siguria e sistemit'), investimi: () => t('investime'), pala_e_trete: () => t('pala e tretë'), kostt: () => t('KOSTT-i') };
export const KEDS = '<a href="tel:080079100">0800 791 00</a>';
export const FAQJA_E_KEDS = 'https://www.keds-energy.com/shq/punime-ne-rrjet/njoftime-per-punime-ne-rrjet/';

export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const kalendari = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Tirane', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Data dhe ora në Kosovë, edhe kur faqja hapet nga një vend tjetër: { data: '2027-01-31', ora: '12:20' }. */
export function neKosove(koha) {
  const [data, ora] = kalendari.format(koha).split(' ');
  return { data, ora };
}

export function shtoDite(data, n) {
  const [viti, muaji, dita] = data.split('-').map(Number);
  return new Date(Date.UTC(viti, muaji - 1, dita + n)).toISOString().slice(0, 10);
}

const orari = (o) => t('{nga} deri {deri}', o);
/** "09:00 deri 12:00 dhe 14:00 deri 15:00". */
const bashku = (oraret) => oraret.map(orari).join(t(' dhe '));

/** Si qëndron një ndërprerje në këtë orë: { grupi, fjala, koha, teksti }. */
export function pershkruaj(r, eshteSot, ora) {
  const oraret = [...r.oraret].sort((a, b) => (a.nga < b.nga ? -1 : 1));
  if (r.gjendja === 'hequr') {
    const teksti = oraret.length ? t('KEDS-i e hoqi nga njoftimi. Orari ishte {oraret}', { oraret: bashku(oraret) }) : t('KEDS-i e hoqi nga njoftimi');
    return { grupi: 'hequr', fjala: t('u hoq'), koha: oraret[0]?.nga ?? '–', teksti };
  }
  if (!oraret.length) return { grupi: 'paOrar', fjala: t('orari'), koha: '?', teksti: t('KEDS-i nuk e ka shkruar qartë orarin') };
  const aktiv = eshteSot && oraret.find((o) => o.nga <= ora && ora < o.deri);
  const [tjetri, ...pastaj] = oraret.filter((o) => !eshteSot || o.nga > ora);
  const edhe = (lista) => lista.map((o) => t(', pastaj {orari}', { orari: orari(o) })).join('');
  const nderruar = [...(r.ndryshimet ?? [])].reverse().find((n) => n.fusha === 'oraret' && n.para.length);
  const ishte = nderruar ? t('. Orari ndryshoi, më parë ishte {oraret}', { oraret: bashku(nderruar.para) }) : '';
  if (aktiv) return { grupi: 'tani', fjala: t('kthehet'), koha: aktiv.deri, teksti: t('pa rrymë që nga {ora}', { ora: aktiv.nga }) + edhe(tjetri ? [tjetri, ...pastaj] : []) + ishte };
  if (tjetri) return { grupi: 'vone', fjala: t('ndalet'), koha: tjetri.nga, teksti: t('deri në {ora}', { ora: tjetri.deri }) + edhe(pastaj) + ishte };
  const fundit = oraret[oraret.length - 1];
  return { grupi: 'mbaroi', fjala: t('deri në'), koha: fundit.deri, teksti: t('ishte pa rrymë që nga {ora}', { ora: fundit.nga }) + ishte };
}

/** Grupet sipas radhës që i duhet dikujt pa rrymë. Ndërprerja që sapo ka mbaruar del para atyre të mëngjesit. */
export function grupet(lista, eshteSot, ora) {
  const titujt = { tani: t('Tani pa rrymë'), paOrar: t('Orari nuk dihet'), vone: eshteSot ? t('Më vonë sot') : t('Pa rrymë këtë ditë'), mbaroi: t('Orari mbaroi'), hequr: t('KEDS-i i hoqi') };
  const rreshtat = lista.map((r) => ({ r, ...pershkruaj(r, eshteSot, ora) }));
  const krahaso = (a, b) => (a.koha < b.koha ? -1 : a.koha > b.koha ? 1 : 0);
  return Object.entries(titujt)
    .map(([grupi, titulli]) => ({ grupi, titulli, rreshtat: rreshtat.filter((x) => x.grupi === grupi).sort((a, b) => (grupi === 'mbaroi' ? krahaso(b, a) : krahaso(a, b))) }))
    .filter((g) => g.rreshtat.length);
}

/** Vendi i kërkuar del i pari, që të shihet pse doli rreshti. */
const sePari = (vendet, kerkuar) => [...vendet.filter(kerkuar), ...vendet.filter((v) => !kerkuar(v))];

/** Arsyen e shkruan KEDS-i shqip. Te gjuhët e tjera para saj del lloji i punimeve, që e kupton edhe kush nuk di shqip. */
export function arsyejaHtml({ arsyeja, lloji }) {
  if (!arsyeja) return '';
  if (eShqip()) return `<p>${t('Arsyeja: {arsyeja}', { arsyeja: esc(arsyeja) })}</p>`;
  const llojiHtml = lloji ? `${t('Arsyeja: {lloji}.', { lloji: ARSYET[lloji]() })} ` : '';
  return `<p>${llojiHtml}${t('Te njoftimi, shqip: {arsyeja}', { arsyeja: `<span lang="sq">${esc(arsyeja)}</span>` })}</p>`;
}

/** Çka del kur hapet rreshti: të gjitha vendet, arsyeja, dalja dhe stacioni. */
export function hollesite(r, kerkuar = () => false) {
  const vendet = sePari(r.vendet, kerkuar).map((v) => emriIVendit(v, r.komunat));
  const stacioni = stacioniI(r);
  const dalje = r.daljet.filter((d) => d.emri || d.kodi).map((d) => [d.emri, d.kodi && t('kodi {kodi}', { kodi: d.kodi })].filter(Boolean).join(', '));
  return [
    vendet.length && `<p>${esc(vendet.join(', '))}</p>`,
    r.shenimet?.includes('emra_te_panjohur') && `<p>${t('Kjo listë mund të mos jetë e plotë.')}</p>`,
    arsyejaHtml(r),
    (dalje.length || stacioni) && `<p>${esc([...dalje.map((dalja) => t('Dalja {dalja}', { dalja })), stacioni && (dalje.length ? t('Stacioni {stacioni}', { stacioni }) : t('Ndalet krejt stacioni {stacioni}', { stacioni }))].filter(Boolean).join('. '))}.</p>`,
  ]
    .filter(Boolean)
    .join('');
}

/** Një rresht i listës. Preket për të gjitha vendet, arsyen dhe daljen. */
export function rreshti({ r, fjala, koha, teksti }, { kerkuar = () => false, meRajon = false, meKomune = true } = {}) {
  const vendet = sePari(r.vendet, kerkuar).map((v) => emriIVendit(v, r.komunat));
  const dalja = r.daljet.find((d) => d.emri)?.emri;
  const stacioni = stacioniI(r);
  const koka = vendet.slice(0, 3).join(', ') || (dalja && t('Dalja {dalja}', { dalja })) || (stacioni && t('Stacioni {stacioni}', { stacioni })) || t('Vend i pashkruar');
  const shkurt = vendet.length > 3 ? `${t('dhe {n} vende të tjera', { n: vendet.length - 3 })}, ${teksti}` : teksti;
  const komunat = r.komunat.map(komuna).join(', ');
  const ku = komunat ? meKomune && (r.komunat.length > 1 ? t('Komunat: {komunat}', { komunat }) : t('Komuna: {komunat}', { komunat })) : meRajon && t('Rajoni: {rajoni}', { rajoni: emriIRajonit(r.rajoni) });
  return `<li><details><summary><span class="rreshti"><span class="koha"><span>${esc(fjala)}</span> <b>${esc(koha)}</b></span><span class="vendi"><b>${esc(koka)}</b> <span>${esc(shkurt)}</span>${ku ? ` <span>${esc(ku)}</span>` : ''}</span></span></summary><div class="me-shume">${hollesite(r, kerkuar)}</div></details></li>`;
}

export const thirrKeds = () => t('Nëse rryma nuk është kthyer, thirr KEDS-in në {tel}.', { tel: KEDS });
export const mundDefekt = () => t('Nëse nuk ke rrymë, mund të jetë defekt. Thirr KEDS-in në {tel}.', { tel: KEDS });

export const listaHtml = (g, si) =>
  g.map(({ grupi, titulli, rreshtat }) => `<section class="${grupi}"><h2>${esc(titulli)}</h2>${grupi === 'mbaroi' ? `<p>${thirrKeds()}</p>` : ''}<ul>${rreshtat.map((x) => rreshti(x, si)).join('')}</ul></section>`).join('');

/** A e dimë çka ka njoftuar KEDS-i për këtë rajon? `vjeter` e vë butonat.js, kur leximi i fundit ka qenë para më shumë se një dite. */
export const eLexuar = (dita, q) => ['njoftim', 'pa_njoftim'].includes(dita.rajonet[q]) && !dita.vonuar?.[q] && !dita.vjeter;

/** A mund të thuhet me siguri që KEDS-i nuk ka njoftuar asgjë te këto rajone. */
export const eSigurt = (dita, rajonet) => !dita.ne_kontroll && rajonet.every((q) => dita.rajonet[q] === 'pa_njoftim' && eLexuar(dita, q));

/** Vendi i zgjedhur me fjalë: "Dardania, Pejë", "Komuna Pejë". */
export const etiketa = (h) =>
  h.krejt ? t('Komuna {komuna}', { komuna: komuna(h.emri) }) : [emriIVendit(h.emri, h.komunat), h.komunat.map(komuna).join(', ') || (h.rajoni && emriIRajonit(h.rajoni))].filter(Boolean).join(', ');

/** "sot", "nesër" ose "më 20 dhjetor". */
const kurEshte = (data, sot) => (data === sot ? t('sot') : data === shtoDite(sot, 1) ? t('nesër') : t('më {data}', { data: meFjale(data, 'G') }));

/** Ndërprerja e radhës e një vendi: { data, teksti }, me tekstin "pa rrymë deri në 15:00" ose "nesër nga 09:00 deri në 15:00". */
export function eRadhes(ditet, h, sot, ora, eTij = iTakon) {
  for (const { data, nderprerjet } of ditet) {
    const eshteSot = data === sot;
    const g = data >= sot && grupet(nderprerjet.filter((r) => eTij(r, h)), eshteSot, ora).find((x) => ['tani', 'paOrar', 'vone'].includes(x.grupi));
    if (!g) continue;
    const [{ r, koha }] = g.rreshtat;
    if (g.grupi === 'tani') return { data, teksti: t('pa rrymë deri në {ora}', { ora: koha }) };
    const kur = kurEshte(data, sot);
    if (g.grupi === 'paOrar') return { data, teksti: t('{kur}, pa orar të qartë', { kur }) };
    return { data, teksti: t('{kur} nga {nga} deri në {deri}', { kur, nga: koha, deri: r.oraret.find((o) => o.nga === koha).deri }) };
  }
  return null;
}

/** Një propozim nën fushën e kërkimit: vendi, komuna, dhe ndërprerja e radhës kur ka. Kur nuk ka, nuk thotë asgjë. */
export function propozimi(h, i, zgjedhur, radha) {
  const ku = h.krejt ? t('krejt komuna') : h.komunat.map(komuna).join(', ') || t('rajoni {rajoni}', { rajoni: emriIRajonit(h.rajoni) });
  const emri = h.krejt ? komuna(h.emri) : emriIVendit(h.emri, h.komunat);
  // Kush e gjeti vendin me një emër tjetër e sheh edhe atë emër, që ta dijë pse doli. "Peja" dhe "Pejë" janë njësoj.
  const gjetur = h.shkrimi ?? (celesiIVendit(h.emri) === celesiIVendit(emri) ? emri : h.emri);
  const edhe = gjetur !== emri && t('edhe „{emri}“', { emri: gjetur });
  return `<li role="option" id="p${i}" aria-selected="${zgjedhur}"><b>${esc(emri)}</b> <span>${esc([ku, edhe, radha].filter(Boolean).join(', '))}</span></li>`;
}

/**
 * Çka thotë faqja kur nuk ka çka të listojë, ose kur lista nuk është e plotë. Nuk thotë kurrë që rryma ka.
 * `pastaj` është ndërprerja e mëvonshme e vendit, `neKomune` sa ndërprerje të asaj dite ka komuna e tij.
 */
export function mesazhet(dita, { rajoni = null, kerkimi = '', vendi = null, eshteSot, gjetur, pastaj = null, neKomune = 0, tani }) {
  const kur = eshteSot ? t('sot') : t('nesër');
  if (!dita) return [`<p>${meLink(t('Për {kur} nuk kemi të dhëna. Shikoje [faqen e KEDS-it].', { kur }), FAQJA_E_KEDS)}</p>`];
  const m = [];
  const kerkuar = !!vendi || kaKerkim(kerkimi);
  const rajonet = rajoni && !kerkuar ? [rajoni] : RAJONET;
  const pse = eshteSot ? mundDefekt() : t('Njoftimi mund të dalë edhe më vonë.');
  if (!gjetur) {
    if (vendi?.paNjoftim && !pastaj) m.push(`<p><b>${t('{vendi}: nuk dimë kur ndalet rryma.', { vendi: esc(etiketa(vendi)) })}</b> ${t('Njoftimet e KEDS-it nuk e përmendin këtë komunë.')}</p>`);
    else if (kerkuar) {
      const kush = esc(vendi?.krejt ? etiketa(vendi) : t('„{emri}“', { emri: vendi ? etiketa(vendi) : kerkimi.trim() }));
      const paLexuar = vendi?.rajoni && !eLexuar(dita, vendi.rajoni);
      const tjeter = pastaj ? t('Por del {radha}.', { radha: esc(pastaj) }) : !vendi ? t('Provo me lagjen, me fshatin ose me komunën.') : paLexuar ? '' : pse;
      const fjalia = paLexuar
        ? t('{vendi} nuk del te ndërprerjet e njoftuara për {kur}, por lista nuk është e plotë.', { vendi: kush, kur })
        : t('{vendi} nuk del te ndërprerjet e njoftuara për {kur}.', { vendi: kush, kur });
      m.push(`<p><b>${fjalia}</b> ${tjeter}</p>`);
      if (neKomune) {
        const [k] = vendi.komunat;
        m.push(`<p>${t('KEDS-i ndonjëherë i shkruan vetëm rrugët.')} <button type="button" data-komuna="${esc(k)}">${t('Shiko krejt komunën {komuna} ({n})', { komuna: esc(komuna(k)), n: neKomune })}</button></p>`);
      }
    } else if (!eSigurt(dita, rajonet)) m.push(`<p><b>${t('Këtu nuk del asnjë ndërprerje për {kur}, por lista nuk është e plotë.', { kur })}</b></p>`);
    else {
      const fjalia = rajoni
        ? t('KEDS-i nuk ka njoftuar asnjë ndërprerje për {kur} në rajonin {rajoni}.', { kur, rajoni: esc(emriIRajonit(rajoni)) })
        : t('KEDS-i nuk ka njoftuar asnjë ndërprerje për {kur}.', { kur });
      m.push(`<p><b>${fjalia}</b> ${pse}</p>`);
    }
  }
  return [...m, ...paralajmerimet(dita, tani, rajonet)];
}

/** Çka mungon te lista e një dite: rajoni që nuk u lexua, leximi i vjetër, njoftimi bosh dhe ajo që pret kontrollin. */
export function paralajmerimet(dita, tani, rajonet = RAJONET) {
  const m = [];
  const me = (gjendja) => esc(rajonet.filter((q) => (dita.rajonet[q] ?? 'gabim') === gjendja).map(emriIRajonit).join(', '));
  const [gabim, bosh] = [me('gabim'), me('njoftim_bosh')];
  if (gabim) m.push(`<p><b>${t('Nuk u lexuan njoftimet për: {rajonet}.', { rajonet: gabim })}</b> ${t('Faqja e KEDS-it nuk u përgjigj. Provojmë prapë në leximin tjetër.')}</p>`);
  const vonuar = rajonet.filter((q) => dita.vonuar?.[q]).map((q) => t('{rajoni} (lexuar {kur})', { rajoni: emriIRajonit(q), kur: kurU(dita.vonuar[q], tani) }));
  if (vonuar.length) m.push(`<p><b>${t('Në leximin e fundit KEDS-i nuk u përgjigj për: {rajonet}.', { rajonet: esc(vonuar.join(', ')) })}</b> ${t('Mund të ketë dalë diçka e re pas asaj kohe.')}</p>`);
  if (bosh) m.push(`<p>${t('KEDS-i e publikoi njoftimin pa tekst për: {rajonet}.', { rajonet: bosh })}</p>`);
  if (dita.ne_kontroll) m.push(`<p>${t('Një pjesë e njoftimeve për këtë ditë nuk u lexua dot dhe nuk është këtu.')}</p>`);
  return m;
}

/** "sot në 06:37", "dje në 18:23", "më 16 dhjetor në 18:23". */
export function kurU(lexuar, tani) {
  const l = neKosove(new Date(lexuar));
  const s = neKosove(tani).data;
  const dita = l.data === s ? t('sot') : l.data === shtoDite(s, -1) ? t('dje') : t('më {data}', { data: meFjale(l.data, 'G') });
  return lexuar.length > 10 ? t('{dita} në {ora}', { dita, ora: l.ora }) : dita;
}

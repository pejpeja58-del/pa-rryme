// Renditja dhe tekstet e faqes "Sot dhe nesër". I përdorin butonat.js te shfletuesi dhe ndertoj.js kur e ndërton faqen, dhe
// provohen te faqja.test.js. Faqja e një lagjeje është te lagjja.js.
// Telefonat e vjetër (iPhone me iOS 15 e poshtë) nuk i njohin lookbehind-in, .at() dhe findLast(), prandaj këtu s'përdoren.

import { iTakon, kaKerkim, stacioniI } from './kerkimi.js';

export const RAJONET = ['Prishtinë', 'Pejë', 'Prizren', 'Ferizaj', 'Mitrovicë', 'Gjakovë', 'Gjilan'];
export const MUAJT = ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'];
export const KEDS = '<a href="tel:080079100">0800 791 00</a>';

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

export const meFjale = (data) => `${Number(data.slice(8))} ${MUAJT[Number(data.slice(5, 7)) - 1]}`;

/** Si qëndron një ndërprerje në këtë orë: { grupi, fjala, koha, teksti }. */
export function pershkruaj(r, eshteSot, ora) {
  const oraret = [...r.oraret].sort((a, b) => (a.nga < b.nga ? -1 : 1));
  if (r.gjendja === 'hequr') {
    const ishte = oraret.length ? `. Orari ishte ${oraret.map((o) => `${o.nga} deri ${o.deri}`).join(' dhe ')}` : '';
    return { grupi: 'hequr', fjala: 'u hoq', koha: oraret[0]?.nga ?? '–', teksti: `KEDS-i e hoqi nga njoftimi${ishte}` };
  }
  if (!oraret.length) return { grupi: 'paOrar', fjala: 'orari', koha: '?', teksti: 'KEDS-i nuk e ka shkruar qartë orarin' };
  const aktiv = eshteSot && oraret.find((o) => o.nga <= ora && ora < o.deri);
  const [tjetri, ...pastaj] = oraret.filter((o) => !eshteSot || o.nga > ora);
  const edhe = (lista) => lista.map((o) => `, pastaj ${o.nga} deri ${o.deri}`).join('');
  const nderruar = [...(r.ndryshimet ?? [])].reverse().find((n) => n.fusha === 'oraret' && n.para.length);
  const ishte = nderruar ? `. Orari ndryshoi, më parë ishte ${nderruar.para.map((o) => `${o.nga} deri ${o.deri}`).join(' dhe ')}` : '';
  if (aktiv) return { grupi: 'tani', fjala: 'kthehet', koha: aktiv.deri, teksti: `pa rrymë që nga ${aktiv.nga}${edhe(tjetri ? [tjetri, ...pastaj] : [])}${ishte}` };
  if (tjetri) return { grupi: 'vone', fjala: 'ndalet', koha: tjetri.nga, teksti: `deri në ${tjetri.deri}${edhe(pastaj)}${ishte}` };
  const fundit = oraret[oraret.length - 1];
  return { grupi: 'mbaroi', fjala: 'deri në', koha: fundit.deri, teksti: `ishte pa rrymë që nga ${fundit.nga}${ishte}` };
}

/** Grupet sipas radhës që i duhet dikujt pa rrymë. Ndërprerja që sapo ka mbaruar del para atyre të mëngjesit. */
export function grupet(lista, eshteSot, ora) {
  const titujt = { tani: 'Tani pa rrymë', paOrar: 'Orari nuk dihet', vone: eshteSot ? 'Më vonë sot' : 'Pa rrymë këtë ditë', mbaroi: 'Orari mbaroi', hequr: 'KEDS-i i hoqi' };
  const rreshtat = lista.map((r) => ({ r, ...pershkruaj(r, eshteSot, ora) }));
  const krahaso = (a, b) => (a.koha < b.koha ? -1 : a.koha > b.koha ? 1 : 0);
  return Object.entries(titujt)
    .map(([grupi, titulli]) => ({ grupi, titulli, rreshtat: rreshtat.filter((x) => x.grupi === grupi).sort((a, b) => (grupi === 'mbaroi' ? krahaso(b, a) : krahaso(a, b))) }))
    .filter((g) => g.rreshtat.length);
}

const vende = (n) => `dhe ${n} ${n === 1 ? 'vend tjetër' : 'vende të tjera'}`;

/** Vendi i kërkuar del i pari, që të shihet pse doli rreshti. */
const sePari = (vendet, kerkuar) => [...vendet.filter(kerkuar), ...vendet.filter((v) => !kerkuar(v))];

/** Çka del kur hapet rreshti: të gjitha vendet, arsyeja, dalja dhe stacioni. */
export function hollesite(r, kerkuar = () => false) {
  const vendet = sePari(r.vendet, kerkuar);
  const stacioni = stacioniI(r);
  const dalje = r.daljet.filter((d) => d.emri || d.kodi).map((d) => [d.emri, d.kodi && `kodi ${d.kodi}`].filter(Boolean).join(', '));
  return [
    vendet.length && `<p>${esc(vendet.join(', '))}</p>`,
    r.shenimet?.includes('emra_te_panjohur') && '<p>Kjo listë mund të mos jetë e plotë.</p>',
    r.arsyeja && `<p>Arsyeja: ${esc(r.arsyeja)}</p>`,
    (dalje.length || stacioni) && `<p>${esc([...dalje.map((d) => `Dalja ${d}`), stacioni && (dalje.length ? `Stacioni ${stacioni}` : `Ndalet krejt stacioni ${stacioni}`)].filter(Boolean).join('. '))}.</p>`,
  ]
    .filter(Boolean)
    .join('');
}

/** Një rresht i listës. Preket për të gjitha vendet, arsyen dhe daljen. */
export function rreshti({ r, fjala, koha, teksti }, { kerkuar = () => false, meRajon = false, meKomune = true } = {}) {
  const vendet = sePari(r.vendet, kerkuar);
  const emriIDaljes = r.daljet.find((d) => d.emri)?.emri;
  const stacioni = stacioniI(r);
  const koka = vendet.slice(0, 3).join(', ') || (emriIDaljes && `Dalja ${emriIDaljes}`) || (stacioni && `Stacioni ${stacioni}`) || 'Vend i pashkruar';
  const shkurt = vendet.length > 3 ? `${vende(vendet.length - 3)}, ${teksti}` : teksti;
  const ku = r.komunat.length ? meKomune && `${r.komunat.length > 1 ? 'Komunat' : 'Komuna'}: ${r.komunat.join(', ')}` : meRajon && `Rajoni: ${r.rajoni}`;
  return `<li><details><summary><span class="rreshti"><span class="koha"><span>${esc(fjala)}</span> <b>${esc(koha)}</b></span><span class="vendi"><b>${esc(koka)}</b> <span>${esc(shkurt)}</span>${ku ? ` <span>${esc(ku)}</span>` : ''}</span></span></summary><div class="me-shume">${hollesite(r, kerkuar)}</div></details></li>`;
}

const SHENIME = { mbaroi: `<p>Nëse rryma nuk është kthyer, thirr KEDS-in në ${KEDS}.</p>` };

export const listaHtml = (g, si) =>
  g.map(({ grupi, titulli, rreshtat }) => `<section class="${grupi}"><h2>${esc(titulli)}</h2>${SHENIME[grupi] ?? ''}<ul>${rreshtat.map((x) => rreshti(x, si)).join('')}</ul></section>`).join('');

export const eLexuar = (dita, q) => ['njoftim', 'pa_njoftim'].includes(dita.rajonet[q]) && !dita.vonuar?.[q];

/** A mund të thuhet me siguri që KEDS-i nuk ka njoftuar asgjë te këto rajone. */
export const eSigurt = (dita, rajonet) => !dita.ne_kontroll && rajonet.every((q) => dita.rajonet[q] === 'pa_njoftim' && eLexuar(dita, q));

/** Vendi i zgjedhur me fjalë: "Dardania, Pejë", "Komuna Pejë". */
export const etiketa = (h) => (h.krejt ? `Komuna ${h.emri}` : [h.emri, h.komunat.join(', ') || h.rajoni].filter(Boolean).join(', '));

/** Ndërprerja e radhës e një vendi: { data, teksti }, me tekstin "pa rrymë deri në 15:00" ose "nesër nga 09:00 deri në 15:00". */
export function eRadhes(ditet, h, sot, ora, eTij = iTakon) {
  for (const { data, nderprerjet } of ditet) {
    const eshteSot = data === sot;
    const g = data >= sot && grupet(nderprerjet.filter((r) => eTij(r, h)), eshteSot, ora).find((x) => ['tani', 'paOrar', 'vone'].includes(x.grupi));
    if (!g) continue;
    const [{ koha, teksti }] = g.rreshtat;
    if (g.grupi === 'tani') return { data, teksti: `pa rrymë deri në ${koha}` };
    const kur = eshteSot ? 'sot' : data === shtoDite(sot, 1) ? 'nesër' : `më ${meFjale(data)}`;
    return { data, teksti: g.grupi === 'paOrar' ? `${kur}, pa orar të qartë` : `${kur} nga ${koha} ${teksti.replace(/[,.].*/, '')}` };
  }
  return null;
}

/** Një propozim nën fushën e kërkimit: vendi, komuna, dhe ndërprerja e radhës kur ka. Kur nuk ka, nuk thotë asgjë. */
export function propozimi(h, i, zgjedhur, radha) {
  const ku = h.krejt ? 'krejt komuna' : h.komunat.join(', ') || `rajoni ${h.rajoni}`;
  return `<li role="option" id="p${i}" aria-selected="${zgjedhur}"><b>${esc(h.emri)}</b> <span>${esc([ku, h.shkrimi && `edhe „${h.shkrimi}“`, radha].filter(Boolean).join(', '))}</span></li>`;
}

/**
 * Çka thotë faqja kur nuk ka çka të listojë, ose kur lista nuk është e plotë. Nuk thotë kurrë që rryma ka.
 * `pastaj` është ndërprerja e mëvonshme e vendit, `neKomune` sa ndërprerje të asaj dite ka komuna e tij.
 */
export function mesazhet(dita, { rajoni = null, kerkimi = '', vendi = null, eshteSot, gjetur, pastaj = null, neKomune = 0, tani }) {
  const kur = eshteSot ? 'sot' : 'nesër';
  if (!dita) return [`<p>Për ${kur} nuk kemi të dhëna. Shikoje <a href="https://www.keds-energy.com/shq/punime-ne-rrjet/njoftime-per-punime-ne-rrjet/">faqen e KEDS-it</a>.</p>`];
  const m = [];
  const kerkuar = !!vendi || kaKerkim(kerkimi);
  const rajonet = rajoni && !kerkuar ? [rajoni] : RAJONET;
  const pse = eshteSot ? `Nëse nuk ke rrymë, mund të jetë defekt. Thirr KEDS-in në ${KEDS}.` : 'Njoftimi mund të dalë edhe më vonë.';
  if (!gjetur) {
    if (vendi?.paNjoftim && !pastaj) m.push(`<p><b>${esc(etiketa(vendi))}: nuk dimë kur ndalet rryma.</b> Njoftimet e KEDS-it nuk e përmendin këtë komunë.</p>`);
    else if (kerkuar) {
      const kush = vendi?.krejt ? etiketa(vendi) : `„${vendi ? etiketa(vendi) : kerkimi.trim()}“`;
      const paLexuar = vendi?.rajoni && !eLexuar(dita, vendi.rajoni);
      const tjeter = pastaj ? `Por del ${esc(pastaj)}.` : !vendi ? 'Provo me lagjen, me fshatin ose me komunën.' : paLexuar ? '' : pse;
      m.push(`<p><b>${esc(kush)} nuk del te ndërprerjet e njoftuara për ${kur}${paLexuar ? ', por lista nuk është e plotë' : ''}.</b> ${tjeter}</p>`);
      if (neKomune) m.push(`<p>KEDS-i ndonjëherë i shkruan vetëm rrugët. <button type="button" data-komuna="${esc(vendi.komunat[0])}">Shiko krejt komunën ${esc(vendi.komunat[0])} (${neKomune})</button></p>`);
    } else if (!eSigurt(dita, rajonet)) m.push(`<p><b>Këtu nuk del asnjë ndërprerje për ${kur}, por lista nuk është e plotë.</b></p>`);
    else m.push(`<p><b>KEDS-i nuk ka njoftuar asnjë ndërprerje për ${kur}${rajoni ? ` në rajonin ${esc(rajoni)}` : ''}.</b> ${pse}</p>`);
  }
  return [...m, ...paralajmerimet(dita, tani, rajonet)];
}

/** Çka mungon te lista e një dite: rajoni që nuk u lexua, leximi i vjetër, njoftimi bosh dhe ajo që pret kontrollin. */
export function paralajmerimet(dita, tani, rajonet = RAJONET) {
  const m = [];
  const me = (gjendja) => rajonet.filter((q) => (dita.rajonet[q] ?? 'gabim') === gjendja);
  if (me('gabim').length) m.push(`<p><b>Nuk u lexuan njoftimet për: ${esc(me('gabim').join(', '))}.</b> Faqja e KEDS-it nuk u përgjigj. Provojmë prapë në leximin tjetër.</p>`);
  const vonuar = rajonet.filter((q) => dita.vonuar?.[q]).map((q) => `${q} (lexuar ${kurU(dita.vonuar[q], tani)})`);
  if (vonuar.length) m.push(`<p><b>Në leximin e fundit KEDS-i nuk u përgjigj për: ${esc(vonuar.join(', '))}.</b> Mund të ketë dalë diçka e re pas asaj kohe.</p>`);
  if (me('njoftim_bosh').length) m.push(`<p>KEDS-i e publikoi njoftimin pa tekst për: ${esc(me('njoftim_bosh').join(', '))}.</p>`);
  if (dita.ne_kontroll) m.push('<p>Një pjesë e njoftimeve për këtë ditë nuk u lexua dot dhe nuk është këtu.</p>');
  return m;
}

/** "sot në 06:37", "dje në 18:23", "më 16 dhjetor në 18:23". */
export function kurU(lexuar, tani) {
  const l = neKosove(new Date(lexuar));
  const s = neKosove(tani).data;
  const dita = l.data === s ? 'sot' : l.data === shtoDite(s, -1) ? 'dje' : `më ${meFjale(l.data)}`;
  return lexuar.length > 10 ? `${dita} në ${l.ora}` : dita;
}

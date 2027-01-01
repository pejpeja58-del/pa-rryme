// Faqja "Sot dhe nesër". Funksionet e para i përdor edhe ndertoj.js dhe provohen te faqja.test.js.
// Pjesa e fundit i lidh butonat, vetëm kur skripti hapet në shfletues. Kërkimi vetë është te kerkimi.js.
// Telefonat e vjetër (iPhone me iOS 15 e poshtë) nuk i njohin lookbehind-in, .at() dhe findLast(), prandaj këtu s'përdoren.

import { adresa, celesi, eKerkuar, filtro, iTakon, kaKerkim, kerko, ndertoIndeksin, ngaAdresa, pershtatet, stacioniI } from './kerkimi.js';

export const RAJONET = ['Prishtinë', 'Pejë', 'Prizren', 'Ferizaj', 'Mitrovicë', 'Gjakovë', 'Gjilan'];
const MUAJT = ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'];
const KEDS = '<a href="tel:080079100">0800 791 00</a>';
const ORE = 3_600_000;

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

/** Një rresht i listës. Preket për të gjitha vendet, arsyen dhe daljen. */
export function rreshti({ r, fjala, koha, teksti }, { kerkuar = () => false, meRajon = false } = {}) {
  // Vendi i kërkuar del i pari, që të shihet pse doli rreshti.
  const gjetur = r.vendet.filter(kerkuar);
  const vendet = [...gjetur, ...r.vendet.filter((v) => !gjetur.includes(v))];
  const emriIDaljes = r.daljet.find((d) => d.emri)?.emri;
  const stacioni = stacioniI(r);
  const koka = vendet.slice(0, 3).join(', ') || (emriIDaljes && `Dalja ${emriIDaljes}`) || (stacioni && `Stacioni ${stacioni}`) || 'Vend i pashkruar';
  const shkurt = vendet.length > 3 ? `${vende(vendet.length - 3)}, ${teksti}` : teksti;
  const dalje = r.daljet.filter((d) => d.emri || d.kodi).map((d) => [d.emri, d.kodi && `kodi ${d.kodi}`].filter(Boolean).join(', '));
  const meShume = [
    vendet.length && `<p>${esc(vendet.join(', '))}</p>`,
    r.shenimet?.includes('emra_te_panjohur') && '<p>Kjo listë mund të mos jetë e plotë.</p>',
    r.arsyeja && `<p>Arsyeja: ${esc(r.arsyeja)}</p>`,
    (dalje.length || stacioni) && `<p>${esc([...dalje.map((d) => `Dalja ${d}`), stacioni && (dalje.length ? `Stacioni ${stacioni}` : `Ndalet krejt stacioni ${stacioni}`)].filter(Boolean).join('. '))}.</p>`,
  ].filter(Boolean);
  const ku = r.komunat.length ? `${r.komunat.length > 1 ? 'Komunat' : 'Komuna'}: ${r.komunat.join(', ')}` : meRajon && `Rajoni: ${r.rajoni}`;
  return `<li><details><summary><span class="rreshti"><span class="koha"><span>${esc(fjala)}</span> <b>${esc(koha)}</b></span><span class="vendi"><b>${esc(koka)}</b> <span>${esc(shkurt)}</span>${ku ? ` <span>${esc(ku)}</span>` : ''}</span></span></summary><div class="me-shume">${meShume.join('')}</div></details></li>`;
}

const SHENIME = { mbaroi: `<p>Nëse rryma nuk është kthyer, thirr KEDS-in në ${KEDS}.</p>` };

export const listaHtml = (g, si) =>
  g.map(({ grupi, titulli, rreshtat }) => `<section class="${grupi}"><h2>${esc(titulli)}</h2>${SHENIME[grupi] ?? ''}<ul>${rreshtat.map((x) => rreshti(x, si)).join('')}</ul></section>`).join('');

const eLexuar = (dita, q) => ['njoftim', 'pa_njoftim'].includes(dita.rajonet[q]) && !dita.vonuar?.[q];

/** A mund të thuhet me siguri që KEDS-i nuk ka njoftuar asgjë te këto rajone. */
const eSigurt = (dita, rajonet) => !dita.ne_kontroll && rajonet.every((q) => dita.rajonet[q] === 'pa_njoftim' && eLexuar(dita, q));

/** Vendi i zgjedhur me fjalë: "Dardania, Pejë", "Komuna Pejë". */
export const etiketa = (h) => (h.krejt ? `Komuna ${h.emri}` : [h.emri, h.komunat.join(', ') || h.rajoni].filter(Boolean).join(', '));

/** Ndërprerja e radhës e një vendi: { data, teksti }, me tekstin "pa rrymë deri në 15:00" ose "nesër nga 09:00 deri në 15:00". */
export function eRadhes(ditet, h, sot, ora) {
  for (const { data, nderprerjet } of ditet) {
    const eshteSot = data === sot;
    const g = data >= sot && grupet(nderprerjet.filter((r) => iTakon(r, h)), eshteSot, ora).find((x) => ['tani', 'paOrar', 'vone'].includes(x.grupi));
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
  const me = (gjendja) => rajonet.filter((q) => (dita.rajonet[q] ?? 'gabim') === gjendja);
  const pse = eshteSot ? `Nëse nuk ke rrymë, mund të jetë defekt. Thirr KEDS-in në ${KEDS}.` : 'Njoftimi mund të dalë edhe më vonë.';
  if (!gjetur) {
    if (kerkuar) {
      const kush = vendi?.krejt ? etiketa(vendi) : `„${vendi ? etiketa(vendi) : kerkimi.trim()}“`;
      const paLexuar = vendi?.rajoni && !eLexuar(dita, vendi.rajoni);
      const tjeter = pastaj ? `Por del ${esc(pastaj)}.` : !vendi ? 'Provo me lagjen, me fshatin ose me komunën.' : paLexuar ? '' : pse;
      m.push(`<p><b>${esc(kush)} nuk del te ndërprerjet e njoftuara për ${kur}${paLexuar ? ', por lista nuk është e plotë' : ''}.</b> ${tjeter}</p>`);
      if (neKomune) m.push(`<p>KEDS-i ndonjëherë i shkruan vetëm rrugët. <button type="button" data-komuna="${esc(vendi.komunat[0])}">Shiko krejt komunën ${esc(vendi.komunat[0])} (${neKomune})</button></p>`);
    } else if (!eSigurt(dita, rajonet)) m.push(`<p><b>Këtu nuk del asnjë ndërprerje për ${kur}, por lista nuk është e plotë.</b></p>`);
    else m.push(`<p><b>KEDS-i nuk ka njoftuar asnjë ndërprerje për ${kur}${rajoni ? ` në rajonin ${esc(rajoni)}` : ''}.</b> ${pse}</p>`);
  }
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

const eVjeter = (lexuar, tani) => tani - new Date(lexuar) > 30 * ORE;

function nis() {
  const $ = (id) => document.getElementById(id);
  const fusha = $('kerko');
  const ngushte = matchMedia('(max-width: 55.99rem)');
  let T = JSON.parse($('te-dhenat').textContent);
  const gjendja = { dita: 0, rajoni: null, kerkimi: '', vendi: null };
  // Te faqja e provës ora është e ngrirë.
  const tani = () => (T.prova ? new Date(T.prova) : new Date());

  // Zgjedhja e fundit ruhet vetëm në këtë shfletues. Te linku ndahet me #prizren, kurse vendi me #prizren/ortakoll.
  const rajoniNga = (t) => RAJONET.find((q) => celesi(q) === celesi(t ?? '')) ?? null;
  const ruaj = () => {
    const { rajoni, vendi } = gjendja;
    try {
      history.replaceState(null, '', vendi ? `#${adresa(vendi)}` : rajoni ? `#${celesi(rajoni)}` : location.pathname + location.search);
      localStorage.setItem('rajoni', rajoni ?? '');
    } catch {}
  };
  const lidhja = () => {
    try {
      return decodeURIComponent(location.hash.slice(1));
    } catch {
      return '';
    }
  };
  gjendja.rajoni = rajoniNga(lidhja());
  try {
    gjendja.rajoni = gjendja.rajoni ?? rajoniNga(localStorage.getItem('rajoni'));
  } catch {}

  // Prek vetëm pjesën që ka ndryshuar. Përndryshe lexuesi i ekranit do t'i thoshte prapë mesazhet çdo minutë.
  const shkruar = {};
  const shkruaj = (id, html) => {
    if (shkruar[id] !== html) $(id).innerHTML = shkruar[id] = html;
  };

  // Fjalori merret pasi të jetë vizatuar faqja. Pa të kërkohet vetëm te ndërprerjet e këtyre ditëve.
  let fjalori = null;
  let indeksi = null;
  const merrFjalorin = async () => {
    if (!fjalori) fjalori = await fetch('kerkimi.json').then((a) => (a.ok ? a.json() : null)).catch(() => null);
    indeksi = ndertoIndeksin(fjalori, T.ditet);
  };

  function vizato() {
    const koha = tani();
    const { data: sot, ora } = neKosove(koha);
    const ditet = [sot, shtoDite(sot, 1)];
    const neDite = (i) => T.ditet.find((d) => d.data === ditet[i]);
    const dita = neDite(gjendja.dita);
    const lista = dita?.nderprerjet ?? [];
    const { rajoni, kerkimi } = gjendja;
    const eshteSot = gjendja.dita === 0;
    const kerkuar = kaKerkim(kerkimi);

    // Kur teksti i shkruar nuk gjendet te asnjë rresht, por e thotë qartë vendin, vlen vendi: "dardania pejë".
    let { vendi } = gjendja;
    let gjetur = vendi ? [] : filtro(lista, rajoni, kerkimi, indeksi);
    if (!vendi && kerkuar && !gjetur.length) {
      const [pari, dyti] = kerko(indeksi, kerkimi, { rajoni, sa: 2 });
      if (pari && !pari.afer && !(dyti?.n <= pari.n)) vendi = pari;
    }
    if (vendi) gjetur = lista.filter((r) => iTakon(r, vendi));

    for (const [i, b] of [...$('ditet').children].entries()) {
      b.textContent = `${i ? 'Nesër' : 'Sot'}, ${meFjale(ditet[i])}`;
      b.setAttribute('aria-pressed', i === gjendja.dita);
    }
    for (const b of $('rajonet').children) {
      const q = b.dataset.rajoni || null;
      b.setAttribute('aria-pressed', !kerkuar && q === rajoni);
      const teTij = filtro(lista, q);
      const padijtur = !dita || (!teTij.length && !eSigurt(dita, q ? [q] : RAJONET));
      b.lastElementChild.textContent = padijtur ? '?' : teTij.filter((r) => r.gjendja !== 'hequr').length;
    }
    const teNesermen = eshteSot ? (neDite(1)?.nderprerjet ?? []) : [];
    const pastaj = vendi ? eRadhes(T.ditet.filter((d) => d.data > ditet[gjendja.dita]), vendi, sot, ora)?.teksti : filtro(teNesermen, rajoni, kerkimi, indeksi).length ? 'nesër' : null;
    const neKomune = vendi && !vendi.krejt && vendi.komunat.length ? lista.filter((r) => r.komunat.includes(vendi.komunat[0])).length : 0;
    shkruaj('mesazhet', mesazhet(dita, { rajoni, kerkimi, vendi, eshteSot, gjetur: gjetur.length, pastaj, neKomune, tani: koha }).join(''));
    const teKerkuara = vendi ? (v) => eKerkuar(v, vendi) : kerkuar ? (v) => pershtatet(v, kerkimi, indeksi) : undefined;
    shkruaj('lista', listaHtml(grupet(gjetur, eshteSot, ora), { kerkuar: teKerkuara, meRajon: kerkuar || !rajoni }));
    shkruaj('sa', `${vendi ? `${esc(etiketa(vendi))}: ` : ''}${gjetur.length} ndërprerje`);
    shkruaj('lexuar', kurU(T.lexuar, koha));
    $('vjeter').hidden = !!T.prova || !eVjeter(T.lexuar, koha);
  }

  // Propozimet nën fushë. I pari është i zgjedhur vetë, që Enter ta marrë, përveç kur shkrimi është vetëm i përafërt.
  let propozimet = [];
  let shenuar = -1;
  function shfaqPropozimet(lista) {
    propozimet = lista;
    shenuar = lista.length && !lista[0].afer ? 0 : -1;
    const { data: sot, ora } = neKosove(tani());
    const teSotmet = T.ditet.find((d) => d.data === sot)?.nderprerjet ?? [];
    const radha = (h) => {
      const sa = h.krejt && teSotmet.filter((r) => iTakon(r, h)).length;
      return sa ? `sot ${sa} ndërprerje` : eRadhes(T.ditet, h, sot, ora)?.teksti;
    };
    $('propozimet').innerHTML = lista.map((h, n) => propozimi(h, n, n === shenuar, radha(h))).join('');
    $('propozimet').hidden = !lista.length;
    fusha.setAttribute('aria-expanded', !!lista.length);
    sheno(shenuar);
  }
  function sheno(n) {
    shenuar = n;
    [...$('propozimet').children].forEach((li, j) => li.setAttribute('aria-selected', j === n));
    if (n < 0) fusha.removeAttribute('aria-activedescendant');
    else fusha.setAttribute('aria-activedescendant', `p${n}`);
  }
  function propozo() {
    const { data: sot, ora } = neKosove(tani());
    const { rajoni, kerkimi, vendi } = gjendja;
    const peshaE = (h) => {
      const radha = eRadhes(T.ditet, h, sot, ora);
      return radha ? (radha.data === sot ? 2 : 1) : 0;
    };
    shfaqPropozimet(vendi ? [] : kerko(indeksi, kerkimi, { rajoni, peshaE }));
  }
  function zgjidh(h) {
    gjendja.vendi = h;
    gjendja.kerkimi = fusha.value = h.krejt ? h.emri : etiketa(h);
    shfaqPropozimet([]);
    ruaj();
    vizato();
  }
  /** Pas zgjedhjes tastiera e telefonit mbyllet dhe shihet përgjigjja, me emrin e vendit mbi të. */
  function shkoTeLista() {
    $('permbajtja').focus({ preventScroll: true });
    if (ngushte.matches) $('forma').scrollIntoView({ block: 'start' });
  }

  $('ditet').addEventListener('click', (e) => {
    const n = [...$('ditet').children].indexOf(e.target.closest('button'));
    if (n >= 0) {
      gjendja.dita = n;
      vizato();
    }
  });
  $('rajonet').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    Object.assign(gjendja, { rajoni: b.dataset.rajoni || null, vendi: null, kerkimi: '' });
    fusha.value = '';
    ruaj();
    vizato();
  });
  $('mesazhet').addEventListener('click', (e) => {
    const komuna = e.target.closest('button')?.dataset.komuna;
    const h = komuna && indeksi.hyrjet.find((x) => x.krejt && x.emri === komuna);
    if (h) zgjidh(h);
  });

  // Lista ndjek pak më vonë se propozimet, që telefoni i vjetër dhe lexuesi i ekranit të mos lodhen me çdo shkronjë.
  let pritja;
  fusha.addEventListener('input', () => {
    const kishte = gjendja.vendi;
    Object.assign(gjendja, { kerkimi: fusha.value, vendi: null });
    if (kishte) ruaj();
    propozo();
    clearTimeout(pritja);
    pritja = setTimeout(vizato, 200);
  });
  fusha.addEventListener('focus', () => {
    if (!fjalori) merrFjalorin();
    if (gjendja.vendi) fusha.select();
    else propozo();
    // Mbi tastierë duhet të ketë vend për propozimet.
    if (ngushte.matches) $('forma').scrollIntoView({ block: 'start' });
  });
  fusha.addEventListener('blur', () => shfaqPropozimet([]));
  fusha.addEventListener('keydown', (e) => {
    const hapi = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.key === 'Escape' && propozimet.length) {
      e.preventDefault();
      shfaqPropozimet([]);
    } else if (hapi && propozimet.length) {
      e.preventDefault();
      sheno((Math.max(shenuar, hapi > 0 ? -1 : 0) + hapi + propozimet.length) % propozimet.length);
      $(`p${shenuar}`).scrollIntoView({ block: 'nearest' });
    }
  });
  // Pa këtë, prekja e propozimit do ta mbyllte listën para se të merret zgjedhja.
  $('propozimet').addEventListener('pointerdown', (e) => e.preventDefault());
  $('propozimet').addEventListener('click', (e) => {
    const n = [...$('propozimet').children].indexOf(e.target.closest('li'));
    if (n < 0) return;
    zgjidh(propozimet[n]);
    shkoTeLista();
  });
  $('forma').addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(pritja);
    // Emri i përafërt merret vetëm kur njeriu e pranon: Enter-i i parë e shënon, i dyti e merr.
    if (propozimet.length && shenuar < 0) return sheno(0);
    if (propozimet.length) zgjidh(propozimet[shenuar]);
    else vizato();
    shkoTeLista();
  });

  // Skeda mund të rrijë hapur me orë. Ora ecën vetë, kurse të dhënat merren prapë kur kthehet njeriu. Kur nuk ka
  // internet, mbetet ajo që është: pa rrymë shpesh nuk ka as internet.
  let marre = Date.now();
  const rifresko = async () => {
    if (T.prova || document.hidden) return;
    if (Date.now() - marre > ORE) {
      marre = Date.now();
      const e = await fetch('te-dhenat.json', { cache: 'no-cache' }).then((a) => (a.ok ? a.json() : null)).catch(() => null);
      if (e) {
        T = e;
        await merrFjalorin();
      }
    }
    // Rreshti i hapur nuk mbyllet vetë ndërsa dikush po e lexon.
    if (!document.querySelector('#lista details[open]')) vizato();
  };
  document.addEventListener('visibilitychange', rifresko);
  setInterval(rifresko, 60_000);

  /** Linku "#prizren/ortakoll" e hap faqen te ai vend. */
  const hapLidhjen = () => {
    const h = ngaAdresa(indeksi, lidhja());
    const rajoni = rajoniNga(lidhja());
    if (h) zgjidh(h);
    else if (rajoni) $('rajonet').querySelector(`[data-rajoni="${rajoni}"]`).click();
  };
  window.addEventListener('hashchange', hapLidhjen);
  vizato();
  merrFjalorin().then(() => {
    if (lidhja().includes('/')) hapLidhjen();
    else if (document.activeElement === fusha) propozo();
  });
}

if (typeof document !== 'undefined') nis();

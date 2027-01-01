// Faqja "Sot dhe nesër". Funksionet e para i përdor edhe ndertoj.js dhe provohen te faqja.test.js.
// Pjesa e fundit i lidh butonat, vetëm kur skripti hapet në shfletues.
// Telefonat e vjetër (iPhone me iOS 15 e poshtë) nuk i njohin lookbehind-in, .at() dhe findLast(), prandaj këtu s'përdoren.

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

/** E njëjta fjalë kërkohet shumë herë, prandaj përgjigjja mbahet mend. */
function meKujtese(f) {
  const kujtesa = new Map();
  return (t) => {
    if (!kujtesa.has(t)) kujtesa.set(t, f(t));
    return kujtesa.get(t);
  };
}

/** Për krahasim: pa ë e ç, pa shkronja dyfishe. "Vragolli" dhe "vragoli" bëhen njësoj. */
export const celesi = meKujtese((t) =>
  t
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/(\p{L})\1/gu, '$1')
    .replace(/[^\p{L}\d]+/gu, ' ')
    .trim(),
);

const ROMAKE = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };

/**
 * Çelësi i një vendi, edhe për fjalorin te script/fjalori.js. Të njëjtin vend KEDS-i dhe njerëzit e shkruajnë ndryshe:
 * "Vragoli" dhe "Vragolli", "Gramaçel" dhe "Gramaqeli", "Prugoc" dhe "Prugovc", "i Ulët" dhe "i Poshtëm".
 */
export const celesiIVendit = meKujtese((v) =>
  v
    .replace(/([\p{Ll}\s.])(IX|IV|V?I{1,3}|V|X)$/u, (e, para, numri) => `${para} ${ROMAKE[numri]}`)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/(\p{L})\1+/gu, '$1')
    .replace(/[^\p{L}\d]+/gu, ' ')
    .replace(/ [ie](?= )/g, ' ')
    .trim()
    .replace(/q/g, 'c')
    .replace(/xh/g, 'gj')
    .replace(/[jy]/g, 'i')
    .replace(/i{2,}/g, 'i')
    .replace(/[vf](?=c[aeiu]?(?!\p{L}))/gu, '')
    .replace(/(^| )(?:ulte?|ulete?|posht?e?me?|posh)(?= |$)/g, '$1poshtem')
    .replace(/(^| )(?:eper[mt]?|eperme|nalte?)(?= |$)/g, '$1eperm')
    .replace(/(\p{L}{3})(?:i?[ae]|[iu])(?!\p{L})/gu, '$1')
    .replace(/ +/g, ' '),
);

/** Kushdo e shkruan vendin me mbaresën e vet: "Komorani", "Komoranit" dhe "Komoran" kërkojnë të njëjtën gjë. */
const trungu = (t) => celesi(t).replace(/(\p{L}{3})(?:it|ut|es|se|[aeiu])$/u, '$1');
const celesiIKerkimit = meKujtese((t) => celesiIVendit(trungu(t)).replace(/ [ie]$/, ''));

export const kaKerkim = (t) => trungu(t).length > 1;

/** `tjera` i ka shkrimet e tjera nga fjalori: kush kërkon "Laplje Selo" e gjen Llapllasellën. */
const pershtatet = (v, kerkimi, tjera = {}) =>
  [v, ...(tjera[v.replace(' (një pjesë)', '')] ?? [])].some((x) => ` ${celesi(x)}`.includes(` ${trungu(kerkimi)}`) || ` ${celesiIKerkimit(x)}`.includes(` ${celesiIKerkimit(kerkimi)}`));

const KOMUNA_TJETER = { Drenas: 'Gllogoc', Obiliq: 'Kastriot', Suharekë: 'Therandë', Podujevë: 'Besianë', Dragash: 'Sharr', Novobërdë: 'Artanë' };
const stacioniI = (r) => r.stacioni?.replace(/^TS (?:[\d/()]+ kV )?/, '');

/** Kur komuna nuk dihet, vlejnë rajoni dhe stacioni: më mirë një rresht më shumë se një ndërprerje e fshehur. */
function eKomunes(r, kerkimi) {
  const k = celesiIKerkimit(kerkimi);
  const emrat = r.komunat.length ? r.komunat : [r.rajoni, stacioniI(r) ?? ''];
  return k.length > 2 && emrat.some((q) => [q, KOMUNA_TJETER[q] ?? ''].some((x) => celesiIVendit(x).startsWith(k)));
}

/** Ndërprerjet e rajonit të zgjedhur, ose ato që e kanë vendin a komunën e kërkuar. */
export function filtro(lista, rajoni, kerkimi = '', tjera = {}) {
  if (!kaKerkim(kerkimi)) return rajoni ? lista.filter((r) => r.rajoni === rajoni) : lista;
  // Kush kërkon fshatin nuk duhet ta dijë nën cilin rajon e vë KEDS-i, prandaj kërkohet gjithkund.
  return lista.filter((r) => r.vendet.some((v) => pershtatet(v, kerkimi, tjera)) || eKomunes(r, kerkimi));
}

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
export function rreshti({ r, fjala, koha, teksti }, { kerkimi = '', meRajon = false, tjera } = {}) {
  // Vendi i kërkuar del i pari, që të shihet pse doli rreshti.
  const gjetur = kaKerkim(kerkimi) ? r.vendet.filter((v) => pershtatet(v, kerkimi, tjera)) : [];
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

/** A mund të thuhet me siguri që KEDS-i nuk ka njoftuar asgjë te këto rajone. */
const eSigurt = (dita, rajonet) => !dita.ne_kontroll && rajonet.every((q) => dita.rajonet[q] === 'pa_njoftim' && !dita.vonuar?.[q]);

/** Çka thotë faqja kur nuk ka çka të listojë, ose kur lista nuk është e plotë. Nuk thotë kurrë që rryma ka. */
export function mesazhet(dita, { rajoni = null, kerkimi = '', eshteSot, gjetur, neser = 0, tani }) {
  const kur = eshteSot ? 'sot' : 'nesër';
  if (!dita) return [`<p>Për ${kur} nuk kemi të dhëna. Shikoje <a href="https://www.keds-energy.com/shq/punime-ne-rrjet/njoftime-per-punime-ne-rrjet/">faqen e KEDS-it</a>.</p>`];
  const m = [];
  const kerkuar = kaKerkim(kerkimi);
  const rajonet = rajoni && !kerkuar ? [rajoni] : RAJONET;
  const me = (gjendja) => rajonet.filter((q) => (dita.rajonet[q] ?? 'gabim') === gjendja);
  if (!gjetur) {
    if (kerkuar) m.push(`<p><b>„${esc(kerkimi.trim())}“ nuk del te ndërprerjet e njoftuara për ${kur}.</b> ${neser ? 'Por del nesër.' : 'Provo me komunën, ose shiko krejt rajonin.'}</p>`);
    else if (!eSigurt(dita, rajonet)) m.push(`<p><b>Këtu nuk del asnjë ndërprerje për ${kur}, por lista nuk është e plotë.</b></p>`);
    else {
      const pse = eshteSot ? `Nëse nuk ke rrymë, mund të jetë defekt. Thirr KEDS-in në ${KEDS}.` : 'Njoftimi mund të dalë edhe më vonë.';
      m.push(`<p><b>KEDS-i nuk ka njoftuar asnjë ndërprerje për ${kur}${rajoni ? ` në rajonin ${esc(rajoni)}` : ''}.</b> ${pse}</p>`);
    }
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
  let T = JSON.parse($('te-dhenat').textContent);
  const gjendja = { dita: 0, rajoni: null, kerkimi: '' };
  // Te faqja e provës ora është e ngrirë.
  const tani = () => (T.prova ? new Date(T.prova) : new Date());

  // Zgjedhja e fundit ruhet vetëm në këtë shfletues. Te linku ndahet me #prizren.
  const nga = (t) => RAJONET.find((q) => celesi(q) === celesi(decodeURIComponent(t ?? ''))) ?? null;
  const ruaj = (q) => {
    try {
      history.replaceState(null, '', q ? `#${celesi(q)}` : location.pathname + location.search);
      localStorage.setItem('rajoni', q ?? '');
    } catch {}
  };
  try {
    gjendja.rajoni = nga(location.hash.slice(1)) ?? nga(localStorage.getItem('rajoni'));
  } catch {}

  // Prek vetëm pjesën që ka ndryshuar. Përndryshe lexuesi i ekranit do t'i thoshte prapë mesazhet çdo minutë.
  const shkruar = {};
  const shkruaj = (id, html) => {
    if (shkruar[id] !== html) $(id).innerHTML = shkruar[id] = html;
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
    const gjetur = filtro(lista, rajoni, kerkimi, T.tjera);

    for (const [i, b] of [...$('ditet').children].entries()) {
      b.textContent = `${i ? 'Nesër' : 'Sot'}, ${meFjale(ditet[i])}`;
      b.setAttribute('aria-pressed', i === gjendja.dita);
    }
    for (const b of $('rajonet').children) {
      const q = b.dataset.rajoni || null;
      b.setAttribute('aria-pressed', q === (kerkuar ? null : rajoni));
      const teTij = filtro(lista, q);
      const padijtur = !dita || (!teTij.length && !eSigurt(dita, q ? [q] : RAJONET));
      b.lastElementChild.textContent = padijtur ? '?' : teTij.filter((r) => r.gjendja !== 'hequr').length;
    }
    const neser = eshteSot ? filtro(neDite(1)?.nderprerjet ?? [], rajoni, kerkimi, T.tjera).length : 0;
    shkruaj('mesazhet', mesazhet(dita, { rajoni, kerkimi, eshteSot, gjetur: gjetur.length, neser, tani: koha }).join(''));
    shkruaj('lista', listaHtml(grupet(gjetur, eshteSot, ora), { kerkimi, meRajon: kerkuar || !rajoni, tjera: T.tjera }));
    shkruaj('sa', `${gjetur.length} ndërprerje`);
    shkruaj('lexuar', kurU(T.lexuar, koha));
    $('vjeter').hidden = !!T.prova || !eVjeter(T.lexuar, koha);
  }

  $('ditet').addEventListener('click', (e) => {
    const i = [...$('ditet').children].indexOf(e.target.closest('button'));
    if (i >= 0) {
      gjendja.dita = i;
      vizato();
    }
  });
  $('rajonet').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    gjendja.rajoni = b.dataset.rajoni || null;
    gjendja.kerkimi = $('kerko').value = '';
    ruaj(gjendja.rajoni);
    vizato();
  });
  $('kerko').addEventListener('input', (e) => {
    gjendja.kerkimi = e.target.value;
    vizato();
  });
  $('forma').addEventListener('submit', (e) => {
    e.preventDefault();
    $('kerko').blur(); // e mbyll tastierën e telefonit, që të shihet lista
  });

  // Skeda mund të rrijë hapur me orë. Ora ecën vetë, kurse të dhënat merren prapë kur kthehet njeriu. Kur nuk ka
  // internet, mbetet ajo që është: pa rrymë shpesh nuk ka as internet.
  let marre = Date.now();
  const rifresko = async () => {
    if (T.prova || document.hidden) return;
    if (Date.now() - marre > ORE) {
      marre = Date.now();
      const e = await fetch('te-dhenat.json', { cache: 'no-cache' }).then((a) => (a.ok ? a.json() : null)).catch(() => null);
      if (e) T = e;
    }
    // Rreshti i hapur nuk mbyllet vetë ndërsa dikush po e lexon.
    if (!document.querySelector('#lista details[open]')) vizato();
  };
  document.addEventListener('visibilitychange', rifresko);
  setInterval(rifresko, 60_000);
  vizato();
}

if (typeof document !== 'undefined') nis();

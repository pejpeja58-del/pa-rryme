// Lidh butonat, kërkimin dhe linkun me faqen. Punon vetëm te shfletuesi; tekstet dhe renditja janë te faqja.js, lagjja.js
// dhe kerkimi.js.

import { GJUHA, komuna, meFjale, t, vendi as emriIVendit } from './gjuha.js';
import { adresa, celesi, eKerkuar, filtro, iTakon, kaKerkim, kerko, ndertoIndeksinPakNgaPak, ngaAdresa, perLink, pershtatet } from './kerkimi.js';
import { RAJONET, eRadhes, eSigurt, esc, etiketa, grupet, kurU, listaHtml, mesazhet, neKosove, paralajmerimet, propozimi, shtoDite } from './faqja.js';
import { ditetHtml, mbaroi, tabelaHtml, vitiHtml } from './lagjja.js';
import { formulariHtml, pergjigjja, raportetHtml, shqyrto } from './raporti.js';

const ORE = 3_600_000;
const eVjeter = (lexuar, tani) => tani - new Date(lexuar) > 30 * ORE;
const merr = (skedari, si) => fetch(skedari, si).then((a) => (a.ok ? a.json() : null)).catch(() => null);

const $ = (id) => document.getElementById(id);
const fusha = $('kerko');
const ngushte = matchMedia('(max-width: 55.99rem)');
const titulli = document.title;
let T = JSON.parse($('te-dhenat').textContent);
if (T.emrat) GJUHA.vendet = T.emrat;
const gjendja = { dita: 0, rajoni: null, kerkimi: '', vendi: null };
// Te faqja e provës ora është e ngrirë.
const tani = () => (T.prova ? new Date(T.prova) : new Date());
let paPergjigje = false; // kur të dhënat e reja u kërkuan dhe nuk erdhën

// Zgjedhja e fundit ruhet vetëm në këtë shfletues. Te linku ndahet me #prizren, kurse vendi me #prizren/ortakoll.
const rajoniNga = (t) => RAJONET.find((q) => celesi(q) === celesi(t ?? '')) ?? null;
/** `eRe` e shton një hap te shfletuesi, që butoni "mbrapa" të kthejë te ajo që ishte. */
function ruaj(eRe = false) {
  const { rajoni, vendi } = gjendja;
  try {
    const linku = vendi ? `#${adresa(vendi)}` : rajoni ? `#${celesi(rajoni)}` : location.pathname + location.search;
    history[eRe ? 'pushState' : 'replaceState'](null, '', linku);
    localStorage.setItem('rajoni', rajoni ?? '');
  } catch {}
}
function lidhja() {
  try {
    return decodeURIComponent(location.hash.slice(1));
  } catch {
    return '';
  }
}
gjendja.rajoni = rajoniNga(lidhja());
try {
  gjendja.rajoni = gjendja.rajoni ?? rajoniNga(localStorage.getItem('rajoni'));
} catch {}

// Prek vetëm pjesën që ka ndryshuar. Përndryshe lexuesi i ekranit do t'i thoshte prapë mesazhet çdo minutë.
const shkruar = {};
function shkruaj(id, html) {
  if (shkruar[id] !== html) $(id).innerHTML = shkruar[id] = html;
}

// Fjalori merret pasi të jetë vizatuar faqja. Pa të kërkohet vetëm te ndërprerjet e këtyre ditëve.
let fjalori = null;
let indeksi = null;
async function merrFjalorin() {
  fjalori = fjalori ?? (await merr(`kerkimi.json?v=${T.fjalori}`));
  if (T.emrat && fjalori?.serbisht) GJUHA.vendet = fjalori.serbisht;
  indeksi = await ndertoIndeksinPakNgaPak(fjalori, T.ditet);
}

// Historia merret vetëm kur hapet një vend: për çdo vit, skedari i komunës së tij, dhe raportet e njerëzve. Skedarët janë të
// njëjtë për të gjitha gjuhët.
const skedaret = new Map();
const skedari = (viti, k) => `${T.rrenja ?? ''}historia/${viti}/${perLink(k)}.json?v=${T.vitet[viti]}`;
const meRaporte = () => `${T.rrenja ?? ''}raportet.json?v=${T.raportet}`;
function merrHistorine(h) {
  const duhen = h.krejt ? [] : Object.keys(T.vitet ?? {}).flatMap((viti) => h.komunat.map((k) => skedari(viti, k)));
  for (const s of T.raportet ? [...duhen, meRaporte()] : duhen) {
    if (skedaret.get(s)) continue;
    skedaret.set(s, 'pritet');
    merr(s).then((x) => {
      skedaret.set(s, x ?? 'gabim');
      vizato();
    });
  }
}

/** Ndërprerjet e këtyre ditëve, secila me datën e vet. */
const teFaqes = () => T.ditet.flatMap((d) => d.nderprerjet.map((r) => ({ ...r, data: d.data })));

/** Vitet nga më i riu, secili me nga një titull. Ditët e faqes që kanë mbaruar hyjnë te viti i vet. */
function historiaHtml(h, sot, ora) {
  const vitet = Object.keys(T.vitet ?? {}).sort((a, b) => b - a);
  if (!vitet.length || !h.komunat.length) return '';
  const pjeset = vitet.map((viti) => [viti, h.komunat.map((k) => skedaret.get(skedari(viti, k)))]);
  const krejt = pjeset.flatMap(([, lista]) => lista);
  if (krejt.includes('gabim')) return `<p>${t('Historia e këtij vendi nuk u ngarkua.')}</p><button type="button" id="prape">${t('Provo prapë')}</button>`;
  if (krejt.some((x) => !x || x === 'pritet')) return `<p>${t('Po ngarkohet historia e këtij vendi…')}</p>`;
  const teMbaruarat = teFaqes().filter((r) => mbaroi(r, sot, ora));
  return pjeset
    .map(([viti, lista]) => {
      // Vendi i shkruar te dy komuna i ka ndërprerjet e veta te dy skedarë.
      const nderprerjet = new Map(lista.flatMap((x) => x.nderprerjet).filter((r) => r.data < T.ditet[0].data).map((r) => [r.id, r]));
      const mungojne = Math.max(...lista.map((x) => x.mungojne));
      return vitiHtml(h, { viti, mungojne, nderprerjet: [...nderprerjet.values(), ...teMbaruarat.filter((r) => r.data.startsWith(viti))] }, sot.startsWith(viti));
    })
    .join('');
}

function vizatoVendin(h, koha, sot, ora) {
  const dita = T.ditet.find((d) => d.data === sot);
  const neKomune = (dita?.nderprerjet ?? []).filter((r) => r.komunat.includes(h.komunat[0])).length;
  shkruaj('vendi-emri', esc(emriIVendit(h.emri, h.komunat)));
  shkruaj('vendi-tani', tabelaHtml(T.ditet, h, sot, ora, neKomune));
  shkruaj('mesazhet', dita ? paralajmerimet(dita, koha).join('') : mesazhet(null, { eshteSot: true }).join(''));
  shkruaj('lista', ditetHtml(T.ditet, h, sot, ora));
  shkruaj('vitet', historiaHtml(h, sot, ora));
  shkruaj('sa', '');
}

function vizatoDiten(koha, sot, ora) {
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
    b.textContent = `${i ? t('Nesër') : t('Sot')}, ${meFjale(ditet[i], 'S')}`;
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
  const pastaj = vendi ? eRadhes(T.ditet.filter((d) => d.data > ditet[gjendja.dita]), vendi, sot, ora)?.teksti : filtro(teNesermen, rajoni, kerkimi, indeksi).length ? t('nesër') : null;
  const neKomune = vendi && !vendi.krejt && vendi.komunat.length ? lista.filter((r) => r.komunat.includes(vendi.komunat[0])).length : 0;
  shkruaj('mesazhet', mesazhet(dita, { rajoni, kerkimi, vendi, eshteSot, gjetur: gjetur.length, pastaj, neKomune, tani: koha }).join(''));
  const teKerkuara = vendi ? (v) => eKerkuar(v, vendi) : kerkuar ? (v) => pershtatet(v, kerkimi, indeksi) : undefined;
  shkruaj('lista', listaHtml(grupet(gjetur, eshteSot, ora), { kerkuar: teKerkuara, meRajon: kerkuar || !rajoni }));
  shkruaj('sa', `${vendi ? `${esc(etiketa(vendi))}: ` : ''}${t('{n} ndërprerje', { n: gjetur.length })}`);
}

function vizato() {
  const koha = tani();
  const { data: sot, ora } = neKosove(koha);
  const { vendi } = gjendja;
  const faqeEVendit = !!vendi && !vendi.krejt;
  // KEDS-i mund të ketë njoftuar diçka pas leximit të fundit. Kur ai është i vjetër, faqja nuk thotë që nuk ka ndërprerje.
  const vjeter = !T.prova && eVjeter(T.lexuar, koha);
  for (const d of T.ditet) d.vjeter = vjeter;
  for (const id of ['kryefaqja', 'ditet', 'rajonet']) $(id).hidden = faqeEVendit;
  for (const id of ['vendi', 'tjeter']) $(id).hidden = !faqeEVendit;
  // Kush vjen me link të një vendi pret fjalorin, prandaj nuk i shfaqet lista e krejt Kosovës.
  document.documentElement.classList.toggle('vend', !indeksi && lidhja().includes('/'));
  if (faqeEVendit) vizatoVendin(vendi, koha, sot, ora);
  else vizatoDiten(koha, sot, ora);
  shkruaj('raporto', vendi && T.raporto ? formulariHtml(vendi, sot, indeksi) : '');
  shkruaj('raportet', vendi ? raportetHtml(skedaret.get(meRaporte())?.[adresa(vendi)] ?? [], vendi) : '');
  // Çka është më poshtë del pasi të vijë ajo që hyn para saj, që të mos kërcejë para syve.
  $('historia').hidden = !faqeEVendit || skedaret.get(meRaporte()) === 'pritet';
  $('fundi').hidden = !!vendi && [...skedaret.values()].includes('pritet');
  for (const a of document.querySelectorAll('.gjuhet a')) a.hash = location.hash;
  document.title = vendi ? t('{vendi}: kur kthehet rryma?', { vendi: etiketa(vendi) }) : titulli;
  shkruaj('lexuar', kurU(T.lexuar, koha));
  const paInternet = paPergjigje || navigator.onLine === false;
  $('pa-internet').hidden = !paInternet;
  shkruaj('ruajtur', t('Këto të dhëna janë lexuar {kur}.', { kur: kurU(T.lexuar, koha) }));
  $('vjeter').hidden = paInternet || !vjeter;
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
    return sa ? t('sot {n} ndërprerje', { n: sa }) : eRadhes(T.ditet, h, sot, ora)?.teksti;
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

/** Pas zgjedhjes tastiera e telefonit mbyllet dhe shihet përgjigjja. */
function shkoTeLista() {
  $('permbajtja').focus({ preventScroll: true });
  if (ngushte.matches) $('forma').scrollIntoView({ block: 'start' });
}

/** Hap faqen e vendit ose listën e komunës. Pa `h` kthehet te kryefaqja. */
function zgjidh(h, ngaLinku = false) {
  gjendja.vendi = h;
  gjendja.kerkimi = fusha.value = !h ? '' : h.krejt ? komuna(h.emri) : etiketa(h);
  shfaqPropozimet([]);
  if (!ngaLinku) ruaj(true);
  if (h) merrHistorine(h);
  vizato();
  if (h && !h.krejt) {
    $('vendi-emri').focus({ preventScroll: true });
    scrollTo(0, 0);
  }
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
$('vitet').addEventListener('click', (e) => {
  if (e.target.id !== 'prape') return;
  for (const [skedari, x] of skedaret) if (x === 'gabim') skedaret.delete(skedari);
  merrHistorine(gjendja.vendi);
  vizato();
});
// Ky telefon i mban mend ndërprerjet që i ka raportuar, { vendi: [minuta] }, që një njeri të mos numërohet si dy.
let raportuar = {};
try {
  raportuar = JSON.parse(localStorage.getItem('raportuar')) ?? {};
} catch {}
$('raporto').addEventListener('submit', async (e) => {
  e.preventDefault();
  const forma = e.target;
  const thuaj = (teksti) => (forma.querySelector('[role=status]').textContent = teksti);
  const { vendi } = forma.dataset;
  const r = Object.fromEntries(new FormData(forma));
  const nderprerjet = [...teFaqes(), ...[...skedaret.values()].flatMap((x) => x.nderprerjet ?? [])];
  const { gabimi, minutat } = shqyrto(r, gjendja.vendi, neKosove(tani()), nderprerjet, raportuar[vendi] ?? []);
  if (gabimi) {
    thuaj(gabimi[1]);
    return forma.elements[gabimi[0]].focus();
  }
  if (forma.dataset.pret) return; // prekja e dytë nuk e dërgon prapë
  forma.dataset.pret = 1;
  thuaj(t('Po dërgohet…'));
  const kodi = await fetch(T.raporto, { method: 'POST', body: new URLSearchParams({ vendi, ...r }) }).then((a) => a.status, () => 0);
  delete forma.dataset.pret;
  if (kodi === 200) {
    raportuar[vendi] = [...(raportuar[vendi] ?? []), ...minutat];
    try {
      localStorage.setItem('raportuar', JSON.stringify(raportuar));
    } catch {}
    forma.reset();
  }
  thuaj(pergjigjja(kodi));
});
for (const id of ['emri', 'tjeter']) {
  $(id).addEventListener('click', (e) => {
    if (!e.target.closest('a')) return;
    e.preventDefault();
    zgjidh(null);
    scrollTo(0, 0);
    if (id === 'tjeter') fusha.focus();
  });
}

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
function merrPropozimin(h) {
  clearTimeout(pritja);
  zgjidh(h);
  if (h.krejt) shkoTeLista();
}
$('propozimet').addEventListener('click', (e) => {
  const n = [...$('propozimet').children].indexOf(e.target.closest('li'));
  if (n >= 0) merrPropozimin(propozimet[n]);
});
$('forma').addEventListener('submit', (e) => {
  e.preventDefault();
  // Emri i përafërt merret vetëm kur njeriu e pranon: Enter-i i parë e shënon, i dyti e merr.
  if (propozimet.length && shenuar < 0) return sheno(0);
  if (propozimet.length) return merrPropozimin(propozimet[shenuar]);
  clearTimeout(pritja);
  vizato();
  shkoTeLista();
});

// Skeda mund të rrijë hapur me orë. Ora ecën vetë, kurse të dhënat merren prapë kur kthehet njeriu. Kur nuk ka
// internet, mbetet ajo që është dhe provohet prapë: pa rrymë shpesh nuk ka as internet.
// KEDS-i lexohet dy herë në ditë. Kur të dhënat janë më të vjetra, faqja mund të ketë dalë nga telefoni, prandaj pyetet rrjeti.
let marre = tani() - new Date(T.lexuar) > 13 * ORE ? 0 : Date.now();
async function rifresko() {
  if (T.prova || document.hidden) return;
  if (Date.now() - marre > ORE) {
    marre = Date.now();
    const e = await merr('te-dhenat.json', { cache: 'no-cache' });
    paPergjigje = !e;
    if (e) {
      T = e;
      await merrFjalorin();
      if (gjendja.vendi) merrHistorine(gjendja.vendi);
    } else marre = 0;
  }
  // Rreshti i hapur nuk mbyllet vetë ndërsa dikush po e lexon.
  if (!document.querySelector('#permbajtja details[open]')) vizato();
}
document.addEventListener('visibilitychange', rifresko);
for (const e of ['online', 'offline']) window.addEventListener(e, rifresko);
setInterval(rifresko, 60_000);

/** Linku "#prizren/ortakoll" e hap faqen te ai vend. Edhe butoni "mbrapa" vjen këtu. */
function hapLidhjen() {
  const h = ngaAdresa(indeksi, lidhja());
  if (!h) gjendja.rajoni = rajoniNga(lidhja()) ?? gjendja.rajoni;
  zgjidh(h, true);
}
window.addEventListener('hashchange', hapLidhjen);
vizato();
merrFjalorin().then(() => {
  if (lidhja().includes('/')) hapLidhjen();
  else if (document.activeElement === fusha) propozo();
  rifresko();
});

/** E ruan faqen në telefon, që të hapet edhe pa internet: skedarët që ka marrë deri tani dhe ata që i merr më vonë. */
async function ruajFaqen() {
  await navigator.serviceWorker.register(`${T.rrenja ?? ''}sw.js`);
  const { active } = await navigator.serviceWorker.ready;
  active.postMessage([location.href]);
  new PerformanceObserver((lista) => active.postMessage(lista.getEntries().map((r) => r.name))).observe({ type: 'resource', buffered: true });
}
// Kur shfletuesi nuk e lejon, faqja punon si më parë.
ruajFaqen().catch(() => {});

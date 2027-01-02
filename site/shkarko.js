// Faqja „Merri të dhënat“: linket e skedarëve dhe shpjegimi i kolonave. Skedarët i bën script/shkarkimi.js.

import { KOLONAT } from '../script/shkarkimi.js';
import { meFjale, numri, t } from './gjuha.js';
import { mungojneHtml } from './numrat.js';

const LLOJET = () => [
  ['xlsx', 'Excel', t('Tabelë me filtra. Hapet edhe me Google Sheets dhe LibreOffice.')],
  ['csv', 'CSV', t('E njëjta tabelë, për programe të tjera.')],
  ['json', 'JSON', t('Për programues, me të gjitha fushat.')],
];

const madhesia = (bajt) => (bajt < 999_500 ? `${Math.max(1, Math.round(bajt / 1000))}&nbsp;KB` : `${numri((bajt / 1e6).toFixed(1))}&nbsp;MB`);

export const skedari = (viti, lloji) => `shkarko/pa-rryme-${viti}.${lloji}`;

/** `vitet`: [{ viti, deri, nderprerje, hequr, pa_lexuar, madhesite: { xlsx, csv, json } }]. Viti i fundit del i pari. `rrenja` është rruga deri te dosja kryesore. */
export const vitetHtml = (vitet, rrenja = '') =>
  [...vitet]
    .reverse()
    .map(({ viti, deri, nderprerje, hequr, pa_lexuar, madhesite }) =>
      [
        `<section><h2>${t('Viti {viti}', { viti })}</h2>`,
        `<p>${deri.endsWith('-12-31') ? '' : `${t('Deri më {data}', { data: meFjale(deri, 'G') })}: `}${t('{n} ndërprerje', { n: nderprerje })}${hequr ? t(', dhe {n} të tjera që KEDS-i i hoqi para kohe', { n: hequr }) : ''}.</p>`,
        mungojneHtml(pa_lexuar),
        '<ul class="shkarko">',
        ...LLOJET().map(([lloji, emri, sqarimi]) => `<li><a href="${rrenja}${skedari(viti, lloji)}" download aria-label="${emri}, ${t('viti {viti}', { viti })}">${emri}</a> <span>${sqarimi} ${madhesia(madhesite[lloji])}.</span></li>`),
        '</ul></section>',
      ].join(''),
    )
    .join('\n');

export const kolonatHtml = () => `<dl class="kolonat">${KOLONAT.map((k) => `<dt lang="sq">${k.emri}</dt><dd>${t(k.shpjegimi)}</dd>`).join('')}</dl>`;

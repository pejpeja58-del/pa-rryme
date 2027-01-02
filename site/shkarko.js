// Faqja „Merri të dhënat“: linket e skedarëve dhe shpjegimi i kolonave. Skedarët i bën script/shkarkimi.js.

import { KOLONAT } from '../script/shkarkimi.js';
import { meFjale } from './faqja.js';
import { mungojneHtml, numri } from './numrat.js';

const LLOJET = [
  ['xlsx', 'Excel', 'Tabelë me filtra. Hapet edhe me Google Sheets dhe LibreOffice.'],
  ['csv', 'CSV', 'E njëjta tabelë, për programe të tjera.'],
  ['json', 'JSON', 'Për programues, me të gjitha fushat.'],
];

const madhesia = (bajt) => (bajt < 999_500 ? `${Math.max(1, Math.round(bajt / 1000))}&nbsp;KB` : `${(bajt / 1e6).toFixed(1).replace('.', ',')}&nbsp;MB`);

const teHequrat = (n) => (n === 1 ? ', dhe një tjetër që KEDS-i e hoqi para kohe' : n ? `, dhe ${numri(n)} të tjera që KEDS-i i hoqi para kohe` : '');

export const skedari = (viti, lloji) => `shkarko/pa-rryme-${viti}.${lloji}`;

/** `vitet`: [{ viti, deri, nderprerje, hequr, pa_lexuar, madhesite: { xlsx, csv, json } }]. Viti i fundit del i pari. */
export const vitetHtml = (vitet) =>
  [...vitet]
    .reverse()
    .map(({ viti, deri, nderprerje, hequr, pa_lexuar, madhesite }) =>
      [
        `<section><h2>Viti ${viti}</h2>`,
        `<p>${deri.endsWith('-12-31') ? '' : `Deri më ${meFjale(deri)}: `}${numri(nderprerje)} ndërprerje${teHequrat(hequr)}.</p>`,
        mungojneHtml(pa_lexuar),
        '<ul class="shkarko">',
        ...LLOJET.map(([lloji, emri, sqarimi]) => `<li><a href="${skedari(viti, lloji)}" download aria-label="${emri}, viti ${viti}">${emri}</a> <span>${sqarimi} ${madhesia(madhesite[lloji])}.</span></li>`),
        '</ul></section>',
      ].join(''),
    )
    .join('\n');

export const kolonatHtml = () => `<dl class="kolonat">${KOLONAT.map((k) => `<dt>${k.emri}</dt><dd>${k.shpjegimi}</dd>`).join('')}</dl>`;

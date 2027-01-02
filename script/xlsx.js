// Skedar Excel (.xlsx) pa asnjë bibliotekë: disa skedarë XML brenda një zip-i. Mban tekst, numra dhe data, pa formula.

import { crc32, deflateRawSync } from 'node:zlib';

const KOKA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const FLETA = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const LIDHJA = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PAKOJA = 'http://schemas.openxmlformats.org/package/2006';
const STILET = { teksti: 0, koka: 1, data: 2, numri: 3 };

// Karakteret e kontrollit nuk lejohen në XML, dhe Excel-i nuk do ta hapte skedarin.
const xml = (t) => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (k) => `&#${k.charCodeAt(0)};`);
const shkronja = (i) => (i < 26 ? '' : shkronja(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));
/** Excel-i i numëron ditët nga 30 dhjetori 1899. */
const numriIDites = (data) => Date.parse(`${data}T00:00:00Z`) / 86_400_000 + 25_569;

/** Hapësirat në fillim dhe në fund Excel-i i ruan vetëm kur i thuhet. */
const teksti = (t) => `<t${/^\s|\s$/.test(t) ? ' xml:space="preserve"' : ''}>${xml(t)}</t>`;

/** Tekstet rrinë në një listë të përbashkët, si te skedarët e vetë Excel-it. Disa programe nuk i shohin tekstet brenda qelizave. */
function listaETeksteve() {
  const vendet = new Map();
  let gjithsej = 0;
  return {
    vendi(t) {
      gjithsej++;
      if (!vendet.has(t)) vendet.set(t, vendet.size);
      return vendet.get(t);
    },
    xml: () => `${KOKA}<sst xmlns="${FLETA}" count="${gjithsej}" uniqueCount="${vendet.size}">${[...vendet.keys()].map((t) => `<si>${teksti(t)}</si>`).join('')}</sst>`,
  };
}

function qeliza(vlera, tipi, vendi, tekstet) {
  if (vlera === null || vlera === undefined || vlera === '') return '';
  const c = `<c r="${vendi}" s="${STILET[tipi] ?? STILET.teksti}"`;
  if (tipi === 'numri') return `${c}><v>${vlera}</v></c>`;
  if (tipi === 'data') return `${c}><v>${numriIDites(vlera)}</v></c>`;
  return `${c} t="s"><v>${tekstet.vendi(String(vlera))}</v></c>`;
}

/** Krejt tabela, si "A1:N3521". */
const shtrirja = ({ kolonat, rreshtat }) => `A1:${shkronja(kolonat.length - 1)}${rreshtat.length + 1}`;

/** Rreshti i parë është koka dhe rri në vend kur rrëshqet fleta. */
function fleta(f, e_para, tekstet) {
  const rreshti = (r, i) => `<row r="${i + 1}">${r.map((v, j) => qeliza(v, i ? f.kolonat[j].tipi : 'koka', `${shkronja(j)}${i + 1}`, tekstet)).join('')}</row>`;
  return [
    `${KOKA}<worksheet xmlns="${FLETA}"><dimension ref="${shtrirja(f)}"/>`,
    `<sheetViews><sheetView${e_para ? ' tabSelected="1"' : ''} workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`,
    `<cols>${f.kolonat.map((k, i) => `<col min="${i + 1}" max="${i + 1}" width="${k.gjeresia}" customWidth="1"/>`).join('')}</cols>`,
    `<sheetData>${[f.kolonat.map((k) => k.emri), ...f.rreshtat].map(rreshti).join('')}</sheetData>`,
    f.meFiltra ? `<autoFilter ref="${shtrirja(f)}"/>` : '',
    '</worksheet>',
  ].join('');
}

/** Lista e fletëve. Excel-i i do filtrat të shënuar edhe këtu. */
function libri(fletet) {
  const vargu = (f) => `'${f.emri.replaceAll("'", "''")}'!${shtrirja(f).replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}`;
  const filtrat = fletet.map((f, i) => (f.meFiltra ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${xml(vargu(f))}</definedName>` : '')).join('');
  return [
    `${KOKA}<workbook xmlns="${FLETA}" xmlns:r="${LIDHJA}"><bookViews><workbookView/></bookViews>`,
    `<sheets>${fletet.map((f, i) => `<sheet name="${xml(f.emri)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>`,
    filtrat && `<definedNames>${filtrat}</definedNames>`,
    '</workbook>',
  ].join('');
}

const STILI = [
  `${KOKA}<styleSheet xmlns="${FLETA}">`,
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/></numFmts>',
  '<fonts count="2"><font><sz val="11"/><name val="Arial"/><family val="2"/></font><font><b/><sz val="11"/><name val="Arial"/><family val="2"/></font></fonts>',
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFD400"/></patternFill></fill></fills>',
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>',
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
  '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>',
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf>',
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="right" indent="1"/></xf></cellXfs>',
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
].join('');

/** Koha brenda zip-it është gjithmonë e njëjta, që të njëjtat të dhëna ta japin të njëjtin skedar. */
function zip(skedaret) {
  const trupi = [];
  const lista = [];
  let vendi = 0;
  for (const [emri, permbajtja] of skedaret) {
    const e = Buffer.from(emri);
    const plot = Buffer.from(permbajtja);
    const ngjeshur = deflateRawSync(plot, { level: 9 });
    const fushat = Buffer.alloc(26);
    fushat.writeUInt16LE(20, 0); // versioni i zip-it
    fushat.writeUInt16LE(8, 4); // deflate
    fushat.writeUInt16LE(0x21, 8); // 1 janar 1980
    fushat.writeUInt32LE(crc32(plot), 10);
    fushat.writeUInt32LE(ngjeshur.length, 14);
    fushat.writeUInt32LE(plot.length, 18);
    fushat.writeUInt16LE(e.length, 22);
    const fundi = Buffer.alloc(14);
    fundi.writeUInt32LE(vendi, 10);
    lista.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), fushat, fundi, e);
    const pjesa = [Buffer.from('PK\x03\x04', 'latin1'), fushat, e, ngjeshur];
    trupi.push(...pjesa);
    vendi += pjesa.reduce((n, p) => n + p.length, 0);
  }
  const fund = Buffer.alloc(22);
  fund.write('PK\x05\x06', 0, 'latin1');
  fund.writeUInt16LE(skedaret.length, 8);
  fund.writeUInt16LE(skedaret.length, 10);
  fund.writeUInt32LE(lista.reduce((n, p) => n + p.length, 0), 12);
  fund.writeUInt32LE(vendi, 16);
  return Buffer.concat([...trupi, ...lista, fund]);
}

/** `fletet`: [{ emri, meFiltra?, kolonat: [{ emri, tipi?: 'numri' | 'data', gjeresia }], rreshtat }]. Pa tip, kolona mban tekst. */
export function xlsx(fletet) {
  const tekstet = listaETeksteve();
  const faqet = fletet.map((f, i) => [`worksheets/sheet${i + 1}.xml`, fleta(f, i === 0, tekstet)]);
  const pjeset = [...faqet.map(([rruga]) => [rruga, 'worksheet', 'worksheet']), ['styles.xml', 'styles', 'styles'], ['sharedStrings.xml', 'sharedStrings', 'sharedStrings']];
  const lloji = (rruga, emri) => `<Override PartName="/xl/${rruga}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${emri}+xml"/>`;
  return zip([
    ['[Content_Types].xml', `${KOKA}<Types xmlns="${PAKOJA}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[['workbook.xml', 'sheet.main'], ...pjeset].map(([rruga, emri]) => lloji(rruga, emri)).join('')}</Types>`],
    ['_rels/.rels', `${KOKA}<Relationships xmlns="${PAKOJA}/relationships"><Relationship Id="rId1" Type="${LIDHJA}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', libri(fletet)],
    ['xl/_rels/workbook.xml.rels', `${KOKA}<Relationships xmlns="${PAKOJA}/relationships">${pjeset.map(([rruga, , emri], i) => `<Relationship Id="rId${i + 1}" Type="${LIDHJA}/${emri}" Target="${rruga}"/>`).join('')}</Relationships>`],
    ['xl/styles.xml', STILI],
    ['xl/sharedStrings.xml', tekstet.xml()],
    ...faqet.map(([rruga, permbajtja]) => [`xl/${rruga}`, permbajtja]),
  ]);
}

// Niset para testeve dhe para provës. Pa të, Node-i i vjetër nxjerr një gabim që nuk e tregon shkakun.

import { readFileSync } from 'node:fs';

const kerkohet = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).engines.node.replace(/[^\d.]/g, '');
const [[a, b], [x, y]] = [kerkohet, process.versions.node].map((v) => v.split('.').map(Number));
if (x < a || (x === a && y < b)) {
  console.error(`Duhet Node.js ${kerkohet} ose më i ri, kurse ky është ${process.versions.node}. Merre nga https://nodejs.org.\nNode.js ${kerkohet} or newer is needed.`);
  process.exit(1);
}

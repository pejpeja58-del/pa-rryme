import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

/**
 * A u nis vetë ky skedar si komandë, apo e mori dikush me import? Krahasohen rrugët e vërteta: kur dosja hapet përmes një
 * lidhjeje, siç është `/tmp` te Mac-i, rruga e shkruar është tjetër dhe komanda do të mbaronte pa bërë asgjë.
 */
export function siKomande(url) {
  try {
    return createRequire(url).resolve(process.argv[1]) === fileURLToPath(url);
  } catch {
    return false; // kodi erdhi me -e ose nga hyrja, pa skedar
  }
}

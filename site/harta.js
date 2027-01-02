// Harta e viteve: kur prek një komunë, numrat e saj dalin mbi hartë. Pa JavaScript mbeten ngjyrat, kurse numrat i ka tabela.

const harta = document.querySelector('.harta');
const teksti = harta.querySelector('output');
const rrethi = harta.querySelector('.zgjedhur');

function trego({ target }) {
  const komuna = target.closest('path');
  if (!komuna) return;
  const [kryesorja, tjera = ''] = komuna.querySelector('title').textContent.split('. ');
  const b = document.createElement('b');
  b.textContent = tjera ? `${kryesorja}.` : kryesorja;
  teksti.textContent = '';
  teksti.append(b, ` ${tjera}`);
  rrethi.setAttribute('d', komuna.getAttribute('d'));
}

teksti.textContent = 'Prek një komunë për t’i parë numrat e saj.';
harta.addEventListener('click', trego);
harta.addEventListener('pointerover', (e) => e.pointerType === 'mouse' && trego(e));

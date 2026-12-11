// Datos de ejemplo: sabores, formatos, extras y los ingredientes dibujados en SVG
export const FLAVORS = [
  { name: 'Dulce de leche', word: 'DULCE', desc: 'Dulce de leche repostero batido lento, con lluvia de chocolate amargo partido a mano.', tags: ['Dulce de leche', 'Chocolate amargo', 'El más pedido'], price: 4500, c: '#b8692c', s: '#e9b26e', sh: '#a8692c', ik: '#fff8ef', ing: ['gota', 'choco'] },
  { name: 'Frutilla a la crema', word: 'FRUTILLA', desc: 'Frutillas frescas de la quinta con crema suave. Rosado de verdad, sin colorantes.', tags: ['Frutilla', 'Crema', 'Fresco'], price: 4500, c: '#d9475f', s: '#ffc4ce', sh: '#e98a99', ik: '#fff5f6', ing: ['frutilla', 'frutilla'] },
  { name: 'Limón al agua', word: 'LIMÓN', desc: 'Exprimido en el día, ácido justo y bien helado. El que pedís después de la playa.', tags: ['Limón', 'Al agua', 'Apto veganos'], price: 4200, c: '#e3a812', s: '#fff3a0', sh: '#e0b52a', ik: '#2b2006', ing: ['limon', 'hoja'] },
  { name: 'Chocolate suizo', word: 'CHOCO', desc: 'Cacao al 60% con trozos de chocolate con leche. Para los que no negocian.', tags: ['Cacao 60%', 'Trozos de chocolate', 'Cremoso'], price: 4800, c: '#3f2419', s: '#9a6448', sh: '#6b3d2a', ik: '#fff3ea', ing: ['choco', 'choco'] },
  { name: 'Maracuyá', word: 'MARACUYÁ', desc: 'Pulpa de maracuyá con sus semillas, entre dulce y ácido. Sabe a vacaciones.', tags: ['Maracuyá', 'Semillas', 'Al agua'], price: 4800, c: '#ee8619', s: '#ffd776', sh: '#d9a23f', ik: '#2e1704', ing: ['maracuya', 'hoja'] },
  { name: 'Menta granizada', word: 'MENTA', desc: 'Menta fresca de la huerta con chips de chocolate negro. Frío del bueno.', tags: ['Menta', 'Chips de chocolate', 'Fresco'], price: 4500, c: '#23876b', s: '#c3f1dd', sh: '#7cc8a8', ik: '#f2fffa', ing: ['hoja', 'choco'] },
];

export const FORMATS = [['Cucurucho · 2 bochas', 0], ['Vasito · 3 bochas', 1200], ['Cuarto kilo', 3000]];
export const EXTRAS = [['Baño de chocolate', 800], ['Granas de colores', 500], ['Salsa de dulce de leche', 600]];

// Ingredientes del cucurucho SVG (respaldo sin WebGL)
export const ING_SVG = {
  frutilla: '<path d="M20 36C6 26 4 12 12 8C16 6 20 9 20 9S24 6 28 8C36 12 34 26 20 36Z" fill="#e23b4e"/><path d="M13 8L20 2L27 8L20 11Z" fill="#3e9b4a"/><g fill="#ffe08a"><circle cx="15" cy="16" r="1.3"/><circle cx="24" cy="15" r="1.3"/><circle cx="19" cy="22" r="1.3"/><circle cx="25" cy="24" r="1.3"/><circle cx="15" cy="25" r="1.3"/></g>',
  limon: '<circle cx="20" cy="20" r="17" fill="#f1d42e"/><circle cx="20" cy="20" r="13.5" fill="#fbf2a8"/><path d="M20 7V33M7 20H33M11 11L29 29M29 11L11 29" stroke="#f1d42e" stroke-width="2"/>',
  choco: '<g transform="rotate(14 20 20)"><rect x="8" y="8" width="24" height="24" rx="4" fill="#4a2a1c"/><rect x="11" y="11" width="10" height="10" rx="2" fill="#6b4130"/><rect x="22" y="22" width="7" height="7" rx="2" fill="#6b4130"/></g>',
  hoja: '<path d="M6 32C6 14 18 6 34 6C34 22 26 34 6 32Z" fill="#3fa36b"/><path d="M8 30L30 9" stroke="#2b7a4e" stroke-width="2"/>',
  gota: '<path d="M20 4C26 14 32 20 32 26A12 12 0 0 1 8 26C8 20 14 14 20 4Z" fill="#c07a34"/><ellipse cx="15" cy="25" rx="3" ry="5" fill="#fff" opacity=".4"/>',
  maracuya: '<circle cx="20" cy="20" r="17" fill="#6a3c6e"/><circle cx="20" cy="20" r="14" fill="#f5b52e"/><g fill="#2a1a10"><circle cx="15" cy="16" r="1.8"/><circle cx="24" cy="14" r="1.8"/><circle cx="20" cy="21" r="1.8"/><circle cx="26" cy="24" r="1.8"/><circle cx="14" cy="25" r="1.8"/></g>',
};

// Posición de los ingredientes SVG: [left %, top %, tamaño px, desenfocado]
export const ING_SVG_POS = [[6, 8, 58, 0], [76, 4, 44, 1], [86, 44, 66, 0], [2, 56, 40, 1], [68, 78, 50, 0], [20, 82, 36, 1], [48, 0, 30, 1], [90, 84, 34, 0], [28, 28, 26, 1]];

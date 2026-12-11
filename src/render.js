import { FLAVORS as F, FORMATS, EXTRAS } from './flavors.js';

// Marcado a partir de los datos. Lo usan main.js (al cambiar de sabor) y vite.config.js,
// que lo pre-renderiza en index.html: así al recargar no aparece nada de golpe.

export const money = (n) => '$' + n.toLocaleString('es-AR');
export const COLOR_KEYS = ['c', 's', 'sh', 'ik'];

export const wordHtml = (f) => [...f.word].map((ch) => `<span>${ch}</span>`).join('');
export const tagsHtml = (f) => f.tags.map((t) => `<li>${t}</li>`).join('');
export const thumbsHtml = (cur) => F.map((f, i) => `<button class="th" type="button" data-i="${i}" aria-label="${f.name}" aria-current="${i === cur}"><i style="background:${f.s}"></i></button>`).join('');
export const menuHtml = (cur) => F.map((f, i) => `<li><button type="button" data-i="${i}" aria-current="${i === cur}"><i style="background:${f.s}"></i><b>${f.name}</b><em>${money(f.price)}</em><small>${f.desc}</small></button></li>`).join('');
export const formatsHtml = () => FORMATS.map((x, i) => `<label><input type="radio" name="fmt" value="${i}"${i ? '' : ' checked'}><span>${x[0]}${x[1] ? ' +' + money(x[1]) : ''}</span></label>`).join('');
export const extrasHtml = () => EXTRAS.map((x, i) => `<label><input type="checkbox" name="ext" value="${i}"><span>${x[0]}<em>+${money(x[1])}</em></span></label>`).join('');
export const counterText = (i) => String(i + 1).padStart(2, '0') + ' / ' + String(F.length).padStart(2, '0');

/** Piezas que reemplazan los comentarios <!--clave--> de index.html, para el primer sabor. */
export function prerender() {
  const f = F[0];
  return {
    // va en el style de <html>: gana sobre los valores por defecto de styles.css sin importar el orden
    vars: `${COLOR_KEYS.map((k) => `--${k}:${f[k]}`).join(';')};--paint:${f.c}`,
    len: String(f.word.length),
    word: wordHtml(f),
    name: f.name,
    desc: f.desc,
    tags: tagsHtml(f),
    price: money(f.price),
    add: 'Agregar ' + money(f.price),
    count: counterText(0),
    bar: (100 / F.length).toFixed(4) + '%',
    thumbs: thumbsHtml(0),
    formats: formatsHtml(),
    extras: extrasHtml(),
    menu: menuHtml(0),
  };
}

import config from './config.js';
import { FLAVORS as F, FORMATS, EXTRAS } from './flavors.js';

// Marcado a partir de config.js. Lo usan main.js (al cambiar de sabor) y vite.config.js,
// que lo pre-renderiza en index.html: así al recargar no aparece nada de golpe.

/** Texto de config.js listo para meter en HTML (también dentro de atributos). */
export const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
export const money = (n) => config.moneda.simbolo + n.toLocaleString(config.moneda.idioma);
export const COLOR_KEYS = ['c', 's', 'sh', 'ik'];

export const wordHtml = (f) => [...f.word].map((ch) => `<span>${esc(ch)}</span>`).join('');
export const tagsHtml = (f) => f.tags.map((t) => `<li>${esc(t)}</li>`).join('');
export const thumbsHtml = (cur) => F.map((f, i) => `<button class="th" type="button" data-i="${i}" aria-label="${esc(f.name)}" aria-current="${i === cur}"><i style="background:${f.s}"></i></button>`).join('');
export const menuHtml = (cur) => F.map((f, i) => `<li><button type="button" data-i="${i}" aria-current="${i === cur}"><i style="background:${f.s}"></i><b>${esc(f.name)}</b><em>${money(f.price)}</em><small>${esc(f.desc)}</small></button></li>`).join('');
export const formatsHtml = () => FORMATS.map((x, i) => `<label><input type="radio" name="fmt" value="${i}"${i ? '' : ' checked'}><span>${esc(x.nombre)}${x.precio ? ' +' + money(x.precio) : ''}</span></label>`).join('');
export const extrasHtml = () => EXTRAS.map((x, i) => `<label><input type="checkbox" name="ext" value="${i}"><span>${esc(x.nombre)}<em>+${money(x.precio)}</em></span></label>`).join('');
export const counterText = (i) => String(i + 1).padStart(2, '0') + ' / ' + String(F.length).padStart(2, '0');

// --- Marca: logo, favicon y manifiesto

const NUMBERS = ['Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez', 'Once', 'Doce'];
const icon = (attrs) => config.logo.icono.replace(/^<svg/, `<svg ${attrs}`);
const logoHtml = () => (config.logo.icono ? icon('aria-hidden="true"') : '') + esc(config.logo.texto);

/**
 * Favicon: círculo del color del sabor con el dibujo del logo encima (`ink`). Con `square` es el ícono de iOS:
 * fondo lleno (las transparencias salen negras) y el dibujo más chico porque iOS redondea las esquinas.
 */
export function faviconSvg(fill = F[0].c, ink = F[0].ik, square = false) {
  const art = config.logo.favicon
    ? `<g color="${ink}">${config.logo.favicon}</g>`
    : config.logo.icono
      ? icon(`x="5" y="5" width="22" height="22" color="${ink}"`)
      : `<text x="16" y="22.5" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="20" fill="${ink}">${esc([...config.logo.texto][0].toUpperCase())}</text>`;
  const shape = square ? `<rect width="32" height="32" fill="${fill}"/>` : `<circle cx="16" cy="16" r="16" fill="${fill}"/>`;
  const body = square ? `<g transform="translate(16 16) scale(.78) translate(-16 -16)">${art}</g>` : art;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${shape}${body}</svg>`;
}

export const manifest = () => JSON.stringify({
  name: config.nombre,
  short_name: config.logo.texto,
  icons: [
    { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
    { src: 'apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
  ],
  theme_color: F[0].c,
  background_color: F[0].c,
}, null, 2);

// Etiquetas para buscadores y para la vista previa al compartir el link (WhatsApp, redes)
function headHtml() {
  const t = esc(config.nombre), d = esc(config.descripcion);
  const tags = [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}">`,
    `<meta name="theme-color" content="${F[0].c}">`,
    '<meta property="og:type" content="website">',
    `<meta property="og:title" content="${t}">`,
    `<meta property="og:description" content="${d}">`,
    `<meta property="og:image" content="${esc(config.url)}share.jpg">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta name="twitter:card" content="summary_large_image">',
  ];
  if (config.url) tags.push(`<meta property="og:url" content="${esc(config.url)}">`);
  return tags.join('\n');
}

const marquee = () => {
  const once = config.textos.marquesina.map(esc).join(' <i>·</i> ') + ' <i>·</i> ';
  return once + once + '&nbsp;';
};
const steps = () => config.textos.armalo.map(([h, p], i) => `<li class="step"><b aria-hidden="true">${String(i + 1).padStart(2, '0')}</b><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('');
const address = () => (config.direccion
  ? `<p class="dir"><a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(config.direccion)}" target="_blank" rel="noopener">${esc(config.direccion)}</a></p>`
  : '');
const socials = () => config.redes.map((r) => `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.nombre)}</a>`).join('');

/** Piezas que reemplazan los comentarios <!--clave--> de index.html, para el primer sabor. */
export function prerender() {
  const f = F[0], c = config, n = F.length;
  return {
    head: headHtml(),
    // va en el style de <html>: gana sobre los valores por defecto de styles.css sin importar el orden
    vars: `${COLOR_KEYS.map((k) => `--${k}:${f[k]}`).join(';')};--paint:${f.c};--bg:light-dark(${c.colores.fondo},${c.colores.fondoOscuro});--ink:light-dark(${c.colores.texto},${c.colores.textoOscuro})`,
    logo: logoHtml(),
    logoLabel: esc(`${c.logo.texto}, inicio`),
    footLabel: esc(`${c.logo.texto}, volver arriba`),
    footMark: (c.logo.icono ? icon('aria-hidden="true"') : '') + `<span>${esc(c.logo.texto)}</span>`,
    len: String(f.word.length),
    word: wordHtml(f),
    name: esc(f.name),
    desc: esc(f.desc),
    tags: tagsHtml(f),
    price: money(f.price),
    note: c.demo ? '<p class="note">Precios, sabores y horarios de ejemplo.</p>' : '',
    add: 'Agregar ' + money(f.price),
    count: counterText(0),
    bar: (100 / n).toFixed(4) + '%',
    thumbs: thumbsHtml(0),
    formats: formatsHtml(),
    extras: extrasHtml(),
    steps: steps(),
    marquee: marquee(),
    cartaTitle: esc(c.textos.carta.titulo),
    cartaIntro: esc(c.textos.carta.bajada.replace('{n}', NUMBERS[n - 1] ?? n)),
    menu: menuHtml(0),
    localTitle: esc(c.textos.local.titulo),
    localText: c.textos.local.parrafos.map((p) => `<p>${esc(p)}</p>`).join('') + address(),
    hours: c.horarios.map(([k, v]) => `<li>${esc(k)} <b>${esc(v)}</b></li>`).join(''),
    foot: esc(c.textos.pie),
    socials: socials(),
    demo: c.demo ? '<p class="foot-demo">Sitio de demostración</p>' : '',
    mName: esc(f.name),
  };
}

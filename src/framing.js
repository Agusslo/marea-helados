// Encuadre compartido entre el canvas 3D y el poster que lo reemplaza mientras carga
export const POSTER_W = 896;
export const POSTER_H = 1120; // aspecto 0.8: el escenario nunca es más angosto sin zoom

// Escenario angosto: se aleja la cámara con zoom; el poster hace lo mismo con @container en styles.css
export const narrowZoom = (w, h) => (w / h <= 0.8 ? 0.8 : 1);

export const posterUrl = (i) => `${import.meta.env.BASE_URL}posters/${i}.webp`;

/**
 * clip-path del canvas: la unión de los lugares del helado (rectángulos redondeados en px de pantalla), relativa al
 * canvas en (ox, oy). Así el helado solo se dibuja dentro del hero, el arco y la tarjeta: nunca sobre textos.
 * Par-impar: una forma dentro de otra es un agujero (los lugares no se tocan entre sí).
 * @param {{r: DOMRect, rad: number[]}[]} shapes rad: radios [arriba izq, arriba der, abajo der, abajo izq]
 */
export function clipPath(shapes, ox, oy) {
  return `path(evenodd, '${shapes.map(({ r, rad }) => roundRect(r.left - ox, r.top - oy, r.width, r.height, rad)).join(' ')}')`;
}
function roundRect(x, y, w, h, rad) {
  // los radios que no entran se achican todos juntos, como en border-radius
  const f = Math.min(1, w / (rad[0] + rad[1] || 1), w / (rad[3] + rad[2] || 1), h / (rad[0] + rad[3] || 1), h / (rad[1] + rad[2] || 1));
  const [a, b, c, d] = rad.map((v) => +(v * f).toFixed(1));
  const n = (v) => +v.toFixed(1);
  const arc = (r, ex, ey) => (r ? `A${r} ${r} 0 0 1 ${n(ex)} ${n(ey)}` : `L${n(ex)} ${n(ey)}`);
  return `M${n(x + a)} ${n(y)}H${n(x + w - b)}${arc(b, x + w, y + b)}V${n(y + h - c)}${arc(c, x + w - c, y + h)}H${n(x + d)}${arc(d, x, y + h - d)}V${n(y + a)}${arc(a, x + a, y)}Z`;
}

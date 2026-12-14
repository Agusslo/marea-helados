import config from './config.js';
import { faviconSvg } from './render.js';
import { POSTER_W, POSTER_H } from './framing.js';

const toBase64 = (blob) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1]);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(blob);
});
const loadImage = (src) => new Promise((res, rej) => {
  const img = new Image();
  img.onload = () => res(img);
  img.onerror = () => rej(new Error('No se pudo dibujar ' + src.slice(0, 40)));
  img.src = src;
});
const canvasBlob = (c, type, q) => new Promise((res) => c.toBlob(res, type, q));
// el centro claro del hero: 70 % del color y 30 % de blanco
const lighten = (hex) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.7 + 255 * 0.3).toString(16).padStart(2, '0')).join('');

// Favicon de config.js pasado a PNG (el .ico de 32 px y el ícono de iOS de 180 px)
async function iconPng(size, square) {
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size });
  c.getContext('2d').drawImage(await loadImage('data:image/svg+xml,' + encodeURIComponent(faviconSvg(undefined, undefined, square))), 0, 0, size, size);
  return canvasBlob(c, 'image/png');
}

// Imagen al compartir el link (1200×630): color del primer sabor, su helado y el nombre del local
async function shareJpg(f, poster) {
  const W = 1200, H = 630, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d');
  await document.fonts.ready;
  const g = x.createRadialGradient(W * 0.7, H * 0.45, 0, W * 0.7, H * 0.45, W * 0.6);
  g.addColorStop(0, lighten(f.c));
  g.addColorStop(1, f.c);
  x.fillStyle = f.c;
  x.fillRect(0, 0, W, H);
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  const img = await loadImage(URL.createObjectURL(poster)), ph = H * 1.02, pw = ph * POSTER_W / POSTER_H;
  x.drawImage(img, W - pw - 30, (H - ph) / 2 + 10, pw, ph);
  x.fillStyle = f.ik;
  x.font = 'italic 110px "DM Serif Display", Georgia, serif';
  x.textBaseline = 'alphabetic';
  x.fillText(config.logo.texto, 70, 250, W - pw - 120);
  x.font = '500 34px Outfit, system-ui, sans-serif';
  // la descripción en líneas que entren a la izquierda del helado
  const words = config.descripcion.split(' '), lines = [''];
  for (const w of words) {
    const t = lines.at(-1) ? lines.at(-1) + ' ' + w : w;
    if (x.measureText(t).width > W - pw - 150 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = t;
  }
  lines.slice(0, 5).forEach((l, i) => x.fillText(l, 72, 330 + i * 46));
  return canvasBlob(c, 'image/jpeg', 0.88);
}

// Solo en dev (http://localhost:5173/?posters): captura el helado de cada sabor y genera favicon.ico,
// apple-touch-icon.png y share.jpg; vite.config.js los guarda en public/
export async function makePosters(three, flavors) {
  await three.loaded;
  const posters = [];
  for (const f of flavors) posters.push(await three.snapshot(f, POSTER_W, POSTER_H));
  const body = {
    posters: await Promise.all(posters.map(toBase64)),
    icon32: await toBase64(await iconPng(32, false)),
    icon180: await toBase64(await iconPng(180, true)),
    share: await toBase64(await shareJpg(flavors[0], posters[0])),
  };
  const res = await fetch('/__posters', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`No se pudieron guardar las imágenes: ${res.status} ${await res.text()}`);
  document.title = 'Posters listos';
}

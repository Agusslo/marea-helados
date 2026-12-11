import { POSTER_W, POSTER_H } from './framing.js';

const toBase64 = (blob) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1]);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(blob);
});

// Solo en dev (http://localhost:5173/?posters): captura el helado de cada sabor y lo guarda en public/posters/
export async function makePosters(three, flavors) {
  await three.loaded;
  const list = [];
  for (const f of flavors) list.push(await toBase64(await three.snapshot(f, POSTER_W, POSTER_H)));
  const res = await fetch('/__posters', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(list) });
  if (!res.ok) throw new Error(`No se pudieron guardar los posters: ${res.status}`);
  document.title = 'Posters listos';
}

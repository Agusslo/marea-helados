import { defineConfig } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import { prerender } from './src/render.js';

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
// Viene de tu compu, de una pestaña de este mismo sitio y con un dominio local: así ninguna otra página
// abierta en el navegador puede mandar posters (ni directo ni con DNS rebinding)
const isOwnPage = (req) => LOOPBACK.has(req.socket.remoteAddress) && req.headers['sec-fetch-site'] === 'same-origin' && LOCAL_HOST.test(req.headers.host ?? '');
const MAX_BODY_BYTES = 12_000_000;
const POSTER_COUNT = 6;

const isWebp = (buf) => buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';

// Solo en dev: recibe los posters que genera http://localhost:5173/?posters y los guarda en public/posters/.
// Llegan los 6 en un pedido: escribir en public/ puede recargar la página y cortaría una generación de a uno.
const posterWriter = {
  name: 'poster-writer',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__posters', async (req, res) => {
      if (req.method !== 'POST' || !isOwnPage(req)) {
        res.statusCode = 403;
        return res.end();
      }
      const chunks = [];
      let size = 0;
      for await (const c of req) {
        size += c.length;
        if (size > MAX_BODY_BYTES) { res.statusCode = 413; return res.end(); }
        chunks.push(c);
      }
      let bufs;
      try {
        const list = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        bufs = Array.isArray(list) && list.length === POSTER_COUNT ? list.map((b64) => Buffer.from(String(b64), 'base64')) : null;
      } catch {
        bufs = null;
      }
      if (!bufs || !bufs.every(isWebp)) {
        res.statusCode = 400;
        return res.end('se esperaban 6 WebP');
      }
      await mkdir('public/posters', { recursive: true });
      await Promise.all(bufs.map((b, i) => writeFile(`public/posters/${i}.webp`, b)));
      res.end('ok');
    });
  },
};

// Rellena los <!--clave--> de index.html con el primer sabor (ver src/render.js)
const prerenderFlavor = {
  name: 'prerender-flavor',
  transformIndexHtml: {
    order: 'pre',
    handler(html) {
      const parts = prerender();
      return html.replace(/<!--(\w+)-->/g, (m, key) => parts[key] ?? m);
    },
  },
};

export default defineConfig({ plugins: [prerenderFlavor, posterWriter] });

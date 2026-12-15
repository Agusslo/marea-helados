# Marea Helados

Sitio de una heladería artesanal "a una cuadra del mar". Tiene un helado 3D que se arma en vivo: elegís sabor, formato (cucurucho, vasito o cuarto kilo) y extras (baño de chocolate, granas de colores, salsa de dulce de leche), y el pedido sale por WhatsApp.

Es un sitio de demostración: los precios, los sabores y los horarios son de ejemplo.

![Portada con el helado 3D y el panel "Armalo a tu gusto"](docs/hero.png)

| Armalo | La carta | Celular |
|---|---|---|
| ![Sección Armalo: el helado se arma con el scroll](docs/arma.png) | ![La carta de sabores](docs/carta.png) | ![Portada en el celular](docs/mobile.png) |

## Stack

- **[Vite](https://vite.dev)**: dev server y build. Un plugin precarga en el HTML el primer sabor (`src/render.js`).
- **[three.js](https://threejs.org)**: el helado 3D, con shaders propios para el baño y la salsa, granas con física y post-procesado en compu.
- **[GSAP](https://gsap.com)** con ScrollTrigger: transiciones, el armado con el scroll, la marquesina y el pie de página.
- **[Lenis](https://lenis.darkroom.engineering)**: scroll suave, en el mismo loop que GSAP y three.js.

No usa ningún framework de UI; todo es JavaScript sin dependencias extra. Respeta `prefers-reduced-motion`. Mientras carga el 3D se ve un poster en WebP, y si el navegador no tiene WebGL queda un cucurucho en SVG.

## Cómo correrlo

Necesitás Node 20.19 o más nuevo (o 22.12+).

```bash
npm install
npm run dev
```

Abrí http://localhost:5173.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo, también accesible desde el celu en la misma red (`--host`). |
| `npm run build` | Build de producción en `dist/`. |
| `npm run preview` | Sirve `dist/` para probar el build. |
| `npm test` | Prueba el control de `config.js`, los horarios, la planilla y el mensaje del pedido. |

## Usarlo para otra heladería

Todo lo del local está en [`src/config.js`](src/config.js): nombre, logo, colores, sabores, formatos y extras con precios, horarios, dirección, WhatsApp, redes, textos y `demo` (la línea "Sitio de demostración" del pie). Si algo está mal escrito, `npm run dev` y `npm run build` dicen qué.

Lo que sale de la config además de los textos:

- **Cartel "Abierto ahora / Cerrado · abre a las…"**: lo calcula `apertura` (días, horas y, si hay temporada, meses) en la hora del local (`zonaHoraria`). `horarios` es solo el texto que se lee en "El local y horarios": cuando cambien, cambiá los dos.
- **Pedido**: antes de abrir WhatsApp se pide nombre, retiro o delivery (con ubicación en la playa, opcional), horario deseado y forma de pago. Todo va en el mensaje. Las opciones están en `pedido`.
- **"Cómo llegar"**: con `direccion`, abre Google Maps con el recorrido.
- **Buscadores**: un bloque JSON-LD `IceCreamShop` con nombre, dirección, horarios (de `apertura`) y teléfono (el de `whatsapp`). Los horarios por temporada llevan las fechas de la temporada actual o la próxima, calculadas al construir: con un push por año se mantienen al día.
- **Estadísticas** (opcional, gratis y sin cookies): el código de [GoatCounter](https://www.goatcounter.com) o el token de [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/) en `analytics`. Vacío = no se carga nada.

### Precios desde una Google Sheet (opcional)

Para que el local cambie precios y descripciones sin tocar código:

1. Armá una planilla con una fila de títulos y estas columnas (en cualquier orden):

   | sabor | precio | descripcion |
   |---|---|---|
   | Dulce de leche | 4500 | Dulce de leche repostero batido lento… |
   | Limón al agua | 4200 | |

   - **sabor**: igual que el `nombre` en `config.js` (no importan mayúsculas ni tildes).
   - **precio**: el número; `$` y puntos se ignoran (`$ 4.500` = 4500). Sin precio queda el de `config.js`.
   - **descripcion** (opcional): vacía = queda la de `config.js`.
2. **Archivo → Compartir → Publicar en la Web**: elegí la hoja, formato **Valores separados por comas (.csv)** y **Publicar**. Copiá el link (termina en `output=csv`).
3. Pegalo en `cartaCsv` de `config.js` y publicá el sitio.

La planilla se lee cada vez que alguien abre la página (Google puede tardar unos minutos en mostrar un cambio). Si no carga, se usan los precios de `config.js`. Solo cambia sabores que ya están en `config.js`: un sabor nuevo necesita sus colores y su poster, así que se agrega ahí.

Después de cambiar sabores, colores o logo, abrí http://localhost:5173/?posters con `npm run dev` corriendo y esperá a que la pestaña diga "Posters listos": regenera los posters de cada sabor, `favicon.ico`, `apple-touch-icon.png` y `share.jpg` (la imagen al compartir el link). `favicon.svg` y `site.webmanifest` salen solos de la config.

## Publicarlo

Es un sitio estático: `npm run build` deja todo en `dist/`, sin servidor.

### La demo: GitHub Pages

La demo (https://agusslo.github.io/marea-helados/) se publica sola con cada push a `main`: el workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) instala, corre `npm run build -- --base=/<repo>/` (Pages sirve el sitio en `/<repo>/`) y sube `dist/`. En un repo nuevo hay que elegir una vez **Settings → Pages → Source: GitHub Actions**.

GitHub Pages no es para sitios comerciales (sus condiciones excluyen tiendas y negocios online), así que es solo para la demo.

### El sitio de cada heladería: Cloudflare Pages

1. Pasá la config del local a `src/config.js` (con `demo: false` y `url` con su dominio) y regenerá las imágenes con `?posters`.
2. Subí el repo a GitHub o GitLab.
3. En Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**, elegí el repo y completá:
   - Framework preset: **Vite** (o ninguno)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Variable de entorno `NODE_VERSION` = `22`
4. Cada push a la rama elegida vuelve a publicar. En **Custom domains** se conecta el dominio del local.

Cloudflare sirve el sitio en la raíz del dominio, así que no hace falta `--base`.

## Estructura

```
index.html          página (el primer sabor se precarga en el build)
public/             modelo 3D (cone.json + tex.jpg), HDRI, posters e íconos
src/main.js         arranque: carrito, sabores, scroll, cursor, sonido
src/scene.js        escena three.js: helado, formatos, extras, loop de render
src/journey.js      el helado viaja entre portada, "Armalo" y la carta
src/config.js       todo lo personalizable del local
src/render.js       marcado, meta tags y favicon a partir de la config
src/styles.css      estilos
```

## Créditos

- **Modelo 3D:** basado en un modelo de [Tripo AI](https://www.tripo3d.ai) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), generado con [Hunyuan3D 2.1](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1).
- **Iluminación:** HDRI [Studio Small 09](https://polyhaven.com/a/studio_small_09) de [Poly Haven](https://polyhaven.com) ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)).
- **Tipografías:** Anton, DM Serif Display y Outfit, de [Google Fonts](https://fonts.google.com).

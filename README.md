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

## Usarlo para otra heladería

Todo lo del local está en [`src/config.js`](src/config.js): nombre, logo, colores, sabores, formatos y extras con precios, horarios, dirección, WhatsApp, redes, textos y `demo` (la línea "Sitio de demostración" del pie). Si algo está mal escrito, `npm run dev` y `npm run build` dicen qué (`node src/config-check.test.js` prueba ese control).

Después de cambiar sabores, colores o logo, abrí http://localhost:5173/?posters con `npm run dev` corriendo y esperá a que la pestaña diga "Posters listos": regenera los posters de cada sabor, `favicon.ico`, `apple-touch-icon.png` y `share.jpg` (la imagen al compartir el link). `favicon.svg` y `site.webmanifest` salen solos de la config.

## Deploy en Vercel

El proyecto ya trae `vercel.json` (framework Vite, `npm run build` y carpeta `dist`):

1. Subí el repo a GitHub, GitLab o Bitbucket.
2. En Vercel: **Add New → Project**, importá el repo y aceptá la configuración detectada.

También se puede publicar desde la terminal con `npx vercel` (vista previa) o `npx vercel --prod`.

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

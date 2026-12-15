// Todo lo personalizable del sitio. El resto del código lee de acá: no hace falta tocar nada más.
//
// Después de cambiar sabores, colores o logo, regenerá las imágenes:
//   npm run dev  →  abrí http://localhost:5173/?posters  →  esperá a que la pestaña diga "Posters listos"
// Eso guarda en public/ la foto de carga de cada sabor, favicon.ico, apple-touch-icon.png y share.jpg
// (la imagen al compartir el link). Si algo está mal escrito, `npm run dev` y `npm run build` avisan qué.

export default {
  // true: muestra "Sitio de demostración" en el pie y la aclaración de precios de ejemplo
  demo: true,

  nombre: 'Marea Helados', // pestaña del navegador, al compartir y en el manifiesto
  descripcion: 'Helado artesanal a una cuadra del mar. Elegí sabor, formato y extras y pedí por WhatsApp.',
  // Dirección publicada, terminada en /. WhatsApp necesita la URL completa para mostrar la imagen al compartir
  url: 'https://agusslo.github.io/marea-helados/',

  logo: {
    texto: 'marea', // al lado del ícono, en el pie gigante y en el vaso y el pote del 3D
    // Ícono opcional (SVG con viewBox y sin width/height; pintá con currentColor para que tome el color del sitio). '' = solo texto
    icono: '<svg viewBox="0 0 30 18"><path d="M1 12c3.5 0 3.5-5 7-5s3.5 5 7 5 3.5-5 7-5 3.5 5 7 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    // Dibujo del favicon sobre un círculo del color del sabor, en una grilla de 32×32 (trazo grueso: se ve a 16 px).
    // '' = usa el ícono (o la inicial del texto si no hay ícono)
    favicon: '<path d="M5.5 18c2.6 0 2.6-4 5.25-4s2.6 4 5.25 4 2.6-4 5.25-4 2.6 4 5.25 4" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>',
  },

  // Colores base de la página (los de cada sabor van en `sabores`)
  colores: { fondo: '#fffaf3', texto: '#1d120c', fondoOscuro: '#140f0d', textoOscuro: '#fff7ee' },
  moneda: { simbolo: '$', idioma: 'es-AR' }, // idioma: separador de miles (es-AR → 4.500)

  // Con código de país, sin + ni espacios (Argentina: 54 9 + área sin 0 + número sin 15 → 5491123456789).
  // '' = WhatsApp le pide al cliente que elija a quién mandarlo
  whatsapp: '',
  saludoWhatsapp: 'Hola Marea! Quiero pedir:',
  // Se muestra en "El local" con el botón "Cómo llegar" (abre Google Maps) y va en los datos para buscadores. '' = no se muestra
  direccion: 'Playa Grande, Mar del Plata',
  redes: [], // ej. [{ nombre: 'Instagram', url: 'https://instagram.com/marea' }]

  // Cuándo abre el local: calcula el cartel "Abierto ahora / Cerrado · abre a las…" y va en los datos para buscadores.
  // dias: 'todos' o lista de 'lun' 'mar' 'mie' 'jue' 'vie' 'sab' 'dom'. abre y cierra: 'HH:MM' (si cierra después
  // de medianoche, poné la hora igual: '11:00' a '01:00'). meses: 1 a 12, opcional (sin meses = todo el año).
  apertura: [
    { dias: 'todos', abre: '11:00', cierra: '01:00', meses: [12, 1, 2, 3] },
    { dias: ['sab', 'dom'], abre: '13:00', cierra: '22:00', meses: [4, 11] },
  ],
  zonaHoraria: 'America/Argentina/Buenos_Aires', // la del local: el cartel no depende de dónde esté el cliente
  // Lo que se lee en "El local y horarios" (texto libre)
  horarios: [
    ['Diciembre a marzo', '11 a 1 h'],
    ['Abril y noviembre', 'Fines de semana, 13 a 22 h'],
    ['Delivery en la playa', '14 a 19 h'],
    ['Retiro en el local', 'Sin cargo'],
  ],

  // Antes de mandar el pedido por WhatsApp se piden nombre, entrega, horario deseado y forma de pago
  pedido: {
    retiro: 'Retiro en el local', // '' = sin retiro
    delivery: 'Delivery en la playa', // '' = sin delivery. Con delivery se pide la ubicación (opcional para el cliente)
    ubicacion: 'Bajada o parador', // ejemplo que se ve en el campo de la ubicación
    pagos: ['Efectivo', 'Transferencia', 'Mercado Pago'],
  },

  // Sabores y precios desde una Google Sheet publicada como CSV (ver README). '' = se usan los de `sabores`.
  // Si la planilla no carga, también se usan los de `sabores`.
  cartaCsv: '',

  // Estadísticas de visitas gratis, sin cookies. '' = desactivado
  analytics: {
    goatcounter: '', // el código de tu sitio: si tu panel es https://marea.goatcounter.com, es 'marea'
    cloudflare: '', // el token de Cloudflare Web Analytics (32 letras y números)
  },

  textos: {
    marquesina: ['Helado artesanal', 'a una cuadra del mar'],
    // La sección "Armalo" arma el helado en 3 pasos: barquillo, bochas y toppings (tienen que ser 3)
    armalo: [
      ['El barquillo.', 'Crocante, siempre.'],
      ['Las bochas.', 'Hacemos cada sabor todos los días en el local.'],
      ['El final es tuyo.', 'Baño, granas o salsa.'],
    ],
    // {n}: cantidad de sabores. Después de la bajada va la pista: `mouse` en compu, `tactil` en pantallas táctiles
    carta: { titulo: 'La carta de hoy', bajada: '{n} sabores hechos en el día.', mouse: 'Pasá el mouse o tocá uno para verlo de cerca.', tactil: 'Tocá uno para verlo de cerca.' },
    local: {
      titulo: 'Helado artesanal a una cuadra del mar',
      parrafos: [
        'Hacemos cada sabor todos los días en el local, con leche entera y fruta de estación. Pedí desde la web, armalo como quieras y te lo tenemos listo para retirar o te lo llevamos a la playa.',
        'Si pedís por la web, el pedido llega directo a nuestro WhatsApp con el detalle y el total.',
      ],
    },
    pie: 'Heladería de playa · Costa Atlántica',
  },

  // Colores de cada sabor: fondo (página y pie), helado (la bocha), sombra (de la bocha en el dibujo sin 3D),
  // texto (sobre el fondo: claro u oscuro según contraste). palabra: la tipografía gigante (opcional).
  // Ingredientes que flotan (2, se alternan): choco, frutilla, limon, hoja, gota, maracuya
  sabores: [
    { nombre: 'Dulce de leche', palabra: 'DULCE', descripcion: 'Dulce de leche repostero batido lento, con lluvia de chocolate amargo partido a mano.', etiquetas: ['Dulce de leche', 'Chocolate amargo', 'El más pedido'], precio: 4500, colores: { fondo: '#b8692c', helado: '#e9b26e', sombra: '#a8692c', texto: '#fff8ef' }, ingredientes: ['gota', 'choco'] },
    { nombre: 'Frutilla a la crema', palabra: 'FRUTILLA', descripcion: 'Frutillas frescas de la quinta con crema suave. Rosado de verdad, sin colorantes.', etiquetas: ['Frutilla', 'Crema', 'Fresco'], precio: 4500, colores: { fondo: '#d9475f', helado: '#ffc4ce', sombra: '#e98a99', texto: '#fff5f6' }, ingredientes: ['frutilla', 'frutilla'] },
    { nombre: 'Limón al agua', palabra: 'LIMÓN', descripcion: 'Exprimido en el día, ácido justo y bien helado. El que pedís después de la playa.', etiquetas: ['Limón', 'Al agua', 'Apto veganos'], precio: 4200, colores: { fondo: '#e3a812', helado: '#fff3a0', sombra: '#e0b52a', texto: '#2b2006' }, ingredientes: ['limon', 'hoja'] },
    { nombre: 'Chocolate suizo', palabra: 'CHOCO', descripcion: 'Cacao al 60% con trozos de chocolate con leche. Para los que no negocian.', etiquetas: ['Cacao 60%', 'Trozos de chocolate', 'Cremoso'], precio: 4800, colores: { fondo: '#3f2419', helado: '#9a6448', sombra: '#6b3d2a', texto: '#fff3ea' }, ingredientes: ['choco', 'choco'] },
    { nombre: 'Maracuyá', palabra: 'MARACUYÁ', descripcion: 'Pulpa de maracuyá con sus semillas, entre dulce y ácido. Sabe a vacaciones.', etiquetas: ['Maracuyá', 'Semillas', 'Al agua'], precio: 4800, colores: { fondo: '#ee8619', helado: '#ffd776', sombra: '#d9a23f', texto: '#2e1704' }, ingredientes: ['maracuya', 'hoja'] },
    { nombre: 'Menta granizada', palabra: 'MENTA', descripcion: 'Menta fresca de la huerta con chips de chocolate negro. Frío del bueno.', etiquetas: ['Menta', 'Chips de chocolate', 'Fresco'], precio: 4500, colores: { fondo: '#23876b', helado: '#c3f1dd', sombra: '#7cc8a8', texto: '#f2fffa' }, ingredientes: ['hoja', 'choco'] },
  ],

  // modelo: cómo se ve en 3D (cucurucho, vasito o pote). El primero viene elegido.
  formatos: [
    { nombre: 'Cucurucho · 2 bochas', precio: 0, modelo: 'cucurucho' },
    { nombre: 'Vasito · 3 bochas', precio: 1200, modelo: 'vasito' },
    { nombre: 'Cuarto kilo', precio: 3000, modelo: 'pote' },
  ],
  // efecto: qué se ve en 3D al elegirlo (baño, granas o salsa; '' = ninguno)
  extras: [
    { nombre: 'Baño de chocolate', precio: 800, efecto: 'baño' },
    { nombre: 'Granas de colores', precio: 500, efecto: 'granas' },
    { nombre: 'Salsa de dulce de leche', precio: 600, efecto: 'salsa' },
  ],
};

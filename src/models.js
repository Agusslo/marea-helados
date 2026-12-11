import * as THREE from 'three';

// Los tres formatos del pedido como modelos 3D. Todos apoyan en el mismo piso y usan las bochas del
// modelo escaneado, así el vasito y el pote se ven del mismo helado que el cucurucho.

// Cortes del modelo (coordenadas propias del escaneo, alto 1,986): perfil de radios medido por altura
const CONE_TOP = 0.13; // donde el barquillo se mete bajo la bocha de abajo
const NECK = 0.45; // cuello entre las dos bochas
const CUT_R = [0.34, 0.33]; // radio de cada corte, para las tapas

/** Copia de la geometría con solo los triángulos cuyo centro cae en [y0, y1). Comparte los atributos. */
function sliceByHeight(geo, y0, y1) {
  const idx = geo.index.array, p = geo.attributes.position, out = [];
  for (let t = 0; t < idx.length; t += 3) {
    const cy = (p.getY(idx[t]) + p.getY(idx[t + 1]) + p.getY(idx[t + 2])) / 3;
    if (cy >= y0 && cy < y1) out.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  const g = new THREE.BufferGeometry();
  for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(out);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

// Tapa de un corte: domo de helado arriba (se ve al separar las bochas), disco plano abajo
function cap(r, y, up, mat) {
  const geo = up
    ? new THREE.SphereGeometry(r, 32, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.32, 1)
    : new THREE.CircleGeometry(r, 32).rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.y = y;
  m.castShadow = true;
  return m;
}

/**
 * Corta el escaneo en barquillo, bocha de abajo y bocha de arriba (cada una con sus tapas).
 * Devuelve las geometrías en coordenadas del escaneo, para armar el cucurucho y copiar bochas.
 */
export function splitScan(geo) {
  const b = geo.boundingBox;
  return {
    cone: sliceByHeight(geo, -Infinity, CONE_TOP),
    low: sliceByHeight(geo, CONE_TOP, NECK),
    top: sliceByHeight(geo, NECK, Infinity),
    bottom: b.min.y,
    cx: (b.min.x + b.max.x) / 2, // el cucurucho se centra en x y z, como lo encuadran los posters
    cz: (b.min.z + b.max.z) / 2,
    height: b.max.y - b.min.y,
  };
}

/** Alturas del helado para las capas de baño y salsa (icecream.js), en coordenadas del escaneo. */
export const SCAN_LAYERS = {
  cone: { y0: CONE_TOP, coatDepth: 0.64, sauceDepth: 0.95 },
  scoop: { y0: NECK, coatDepth: 0.78, sauceDepth: 0.95 },
};

// Papel con una franja del color del sabor y la ola de Marea; se repinta al cambiar de sabor
function paperTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  const paint = (band) => {
    const x = c.getContext('2d');
    x.fillStyle = '#fbf3e6';
    x.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 1024; i += 16) { // acanalado del cartón
      x.fillStyle = i % 32 ? 'rgba(120,80,40,.035)' : 'rgba(255,255,255,.25)';
      x.fillRect(i, 0, 8, 256);
    }
    x.fillStyle = band;
    x.fillRect(0, 150, 1024, 64);
    x.font = 'italic 64px "DM Serif Display", Georgia, serif';
    x.textBaseline = 'middle';
    for (const ox of [90, 602]) {
      x.lineWidth = 7;
      x.strokeStyle = band;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(ox, 92);
      for (let k = 0; k < 4; k++) x.quadraticCurveTo(ox + k * 30 + 15, k % 2 ? 108 : 64, ox + (k + 1) * 30, 86);
      x.stroke();
      x.fillStyle = '#2a1608';
      x.fillText('marea', ox + 140, 86);
    }
    tex.needsUpdate = true;
  };
  return { tex, paint };
}

// Vaso o pote: perfil girado, con borde enrollado, fondo e interior más oscuro
function paperCup({ rBottom, rTop, height, lip }, tex) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push(new THREE.Vector2(rBottom + (rTop - rBottom) * t, height * t));
  }
  const outer = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.72, sheen: 0.3, sheenColor: 0xffffff }));
  const inner = new THREE.Mesh(new THREE.LatheGeometry(pts.map((v) => new THREE.Vector2(v.x - 0.025, v.y)), 72), new THREE.MeshStandardMaterial({ color: 0xe9dcc7, roughness: 0.85, side: THREE.BackSide }));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rTop, lip, 12, 72).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xfbf3e6, roughness: 0.6 }));
  rim.position.y = height;
  const base = new THREE.Mesh(new THREE.CircleGeometry(rBottom, 48).rotateX(Math.PI / 2), inner.material);
  base.position.y = 0.01;
  const g = new THREE.Group();
  g.add(outer, inner, rim, base);
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return g;
}

// Cucharita de madera clavada en el pote
function spoon() {
  const wood = new THREE.MeshPhysicalMaterial({ color: 0xd9b07a, roughness: 0.55, sheen: 0.4 });
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 1.1, 4, 12).scale(1, 1, 0.35), wood);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 12).scale(1, 1.25, 0.3), wood);
  head.position.y = -0.7;
  const g = new THREE.Group();
  g.add(handle, head);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/**
 * Arma los tres formatos. `scan` es el resultado de splitScan, `scale` lleva el escaneo a unidades
 * de escena, `floor` es la altura del piso y `mats` los materiales del helado (scene.js).
 * Cada formato: { group, parts: [{ obj, from }], tops: [mesh], drip: boolean }.
 * `parts` es el orden en que se arma en la sección "Armalo"; `from` es de dónde entra (-1 abajo, 1 arriba).
 */
export function buildFormats({ scan, scale, floor, mats, capMat }) {
  const lift = floor - scan.bottom * scale + 0.1; // apoya el barquillo en el piso
  const scanGroup = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  };

  // Cucurucho: el escaneo cortado en tres
  const cono = new THREE.Group();
  const coneParts = [
    [scan.cone, [cap(CUT_R[0] * 0.92, CONE_TOP, true, capMat)]],
    [scan.low, [cap(CUT_R[0] * 0.92, CONE_TOP, false, capMat), cap(CUT_R[1] * 0.92, NECK, true, capMat)]],
    [scan.top, [cap(CUT_R[1] * 0.92, NECK, false, capMat)]],
  ].map(([geo, caps], i) => {
    const piece = new THREE.Group();
    piece.add(scanGroup(geo, mats.cone), ...caps);
    piece.scale.setScalar(scale);
    piece.position.set(-scan.cx * scale, lift, -scan.cz * scale);
    piece.userData.home = piece.position.clone();
    cono.add(piece);
    return { obj: piece, from: i ? 1 : -1 };
  });

  // Bocha suelta (la de arriba del escaneo), apoyada por su base en y = 0 del grupo
  const scoop = (s) => {
    const m = scanGroup(scan.top, mats.scoop);
    m.position.y = -NECK;
    const g = new THREE.Group();
    g.add(m);
    g.scale.setScalar(scale * s);
    return g;
  };
  const place = (obj, x, y, z, ry = 0) => {
    obj.position.set(x, y, z);
    obj.rotation.y = ry;
    obj.userData.home = obj.position.clone();
    return obj;
  };

  // Vasito: vaso de papel con tres bochas, dos abajo y una arriba
  const cupTex = paperTexture();
  const vasito = new THREE.Group();
  const cup = place(paperCup({ rBottom: 0.82, rTop: 1.12, height: 2.05, lip: 0.05 }, cupTex.tex), 0, floor + 0.02, 0);
  const cupTop = floor + 2.0;
  const vScoops = [
    place(scoop(0.74), -0.46, cupTop - 0.38, 0.12, 0.6),
    place(scoop(0.74), 0.48, cupTop - 0.42, -0.1, 2.1),
    place(scoop(0.8), 0.02, cupTop + 0.34, 0.06, 4.0),
  ];
  vasito.add(cup, ...vScoops);

  // Cuarto kilo: pote ancho, helado en montañitas y una cucharita
  const potTex = paperTexture();
  const pote = new THREE.Group();
  const pot = place(paperCup({ rBottom: 1.22, rTop: 1.48, height: 1.55, lip: 0.06 }, potTex.tex), 0, floor + 0.02, 0);
  const potTop = floor + 1.5;
  const mounds = [
    place(scoop(0.95), -0.38, potTop - 0.55, -0.15, 0.3),
    place(scoop(0.82), 0.55, potTop - 0.55, 0.25, 1.9),
    place(scoop(0.7), 0.1, potTop - 0.3, -0.55, 3.6),
  ];
  mounds.forEach((m) => m.scale.y *= 0.72);
  const sp = place(spoon(), 0.85, potTop + 0.25, -0.35);
  sp.rotation.set(0.35, 0.4, -0.55);
  pote.add(pot, ...mounds, sp);

  const meshesOf = (objs) => objs.map((o) => o.children.find((c) => c.isMesh) ?? o);
  return {
    paintPaper(band) { cupTex.paint(band); potTex.paint(band); },
    paper: [cupTex.tex, potTex.tex],
    list: [
      { group: cono, parts: coneParts, tops: meshesOf([coneParts[2].obj]), drip: true },
      { group: vasito, parts: [{ obj: cup, from: -1 }, ...vScoops.map((obj) => ({ obj, from: 1 }))], tops: meshesOf(vScoops), drip: false },
      { group: pote, parts: [{ obj: pot, from: -1 }, ...mounds.map((obj) => ({ obj, from: 1 })), { obj: sp, from: 1 }], tops: meshesOf(mounds), drip: false },
    ],
  };
}

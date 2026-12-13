import * as THREE from 'three';
import gsap from 'gsap';

// Ingredientes flotantes: [x e y como fracción del encuadre, profundidad z]
export const FLOAT_POS = [[-0.82, 0.55, -1], [0.78, 0.68, -1.6], [0.84, -0.08, 0.5], [-0.86, -0.3, 0.7], [0.6, -0.7, 1.2], [-0.6, -0.74, -0.6], [-0.42, 0.86, -2.4], [0.44, 0.88, -2.8], [0.9, 0.32, -3], [-0.9, 0.14, -2.8]];

// Geometrías y materiales compartidos entre todos los ingredientes: se crean y compilan una vez y no se descartan
// (descartar el último material de un shader lo borra y la próxima vez se recompila: un tirón de hasta 1 s en Windows)
const shared = new Map();
const keep = (key, make) => shared.get(key) ?? shared.set(key, make()).get(key);
const phys = (key, color, opts) => keep('mat:' + key, () => new THREE.MeshPhysicalMaterial({ color, ...opts }));
const mesh = (geo, mat) => new THREE.Mesh(geo, mat);

// Materiales pensados para la luz del HDRI: chocolate y fruta con clearcoat, hoja con sheen
const FLOAT_MAKERS = {
  choco: () => {
    const g = new THREE.Group(), m = phys('choco', 0x3b1f14, { roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    const b = mesh(keep('choco.a', () => new THREE.BoxGeometry(0.34, 0.22, 0.34)), m);
    const b2 = mesh(keep('choco.b', () => new THREE.BoxGeometry(0.16, 0.06, 0.16)), m);
    b2.position.set(-0.07, 0.13, -0.07);
    g.add(b, b2);
    return g;
  },
  frutilla: () => {
    const g = new THREE.Group();
    const b = mesh(keep('frutilla', () => new THREE.SphereGeometry(0.22, 32, 24)), phys('frutilla', 0xd42a40, { roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.4, sheenColor: 0xff8a96 }));
    b.scale.set(1, 1.25, 1);
    const l = mesh(keep('cabito', () => new THREE.ConeGeometry(0.17, 0.1, 6)), phys('cabito', 0x2f8a3e, { roughness: 0.6, sheen: 0.6, sheenColor: 0x9be07f }));
    l.position.y = 0.28;
    l.rotation.x = Math.PI;
    g.add(b, l);
    return g;
  },
  limon: () => {
    const g = new THREE.Group();
    const a = mesh(keep('limon.a', () => new THREE.CylinderGeometry(0.32, 0.32, 0.07, 48)), phys('limon.a', 0xeec62a, { roughness: 0.5, clearcoat: 0.5 }));
    const b = mesh(keep('limon.b', () => new THREE.CylinderGeometry(0.27, 0.27, 0.075, 48)), phys('limon.b', 0xfff0a3, { roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.5 }));
    g.add(a, b);
    g.rotation.x = 1.2;
    return g;
  },
  hoja: () => {
    const m = mesh(keep('hoja', () => new THREE.SphereGeometry(0.3, 24, 14)), phys('hoja', 0x35a05e, { roughness: 0.45, clearcoat: 0.4, sheen: 0.8, sheenColor: 0xb6f0a0 }));
    m.scale.set(1, 0.42, 0.07);
    return m;
  },
  gota: () => {
    const m = mesh(keep('gota', () => new THREE.SphereGeometry(0.17, 32, 24)), phys('gota', 0xb8661f, { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }));
    m.scale.set(1, 1.15, 1);
    return m;
  },
  maracuya: () => {
    const g = new THREE.Group();
    const a = mesh(keep('maracuya.a', () => new THREE.SphereGeometry(0.28, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2)), phys('maracuya.a', 0x5b2a5e, { roughness: 0.45, clearcoat: 0.3, side: THREE.DoubleSide }));
    const b = mesh(keep('maracuya.b', () => new THREE.CircleGeometry(0.27, 40)), phys('maracuya.b', 0xf2b632, { roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }));
    b.rotation.x = -Math.PI / 2;
    b.position.y = 0.002;
    g.add(a, b);
    g.rotation.x = 2.4;
    return g;
  },
};


const BG_Z = -1.5; // más atrás que esto: capa que se desenfoca (post.js)
export const BG_LAYER = 1;

/** Crea los ingredientes de un sabor; los del fondo van a la capa desenfocada. */
export function makeFloaters(f) {
  return FLOAT_POS.map((at, i) => {
    const o = FLOAT_MAKERS[f.ing[i % 2]]();
    o.userData = { at, p: i * 1.7, r: 0.004 + (i % 3) * 0.002, y: 0 };
    o.rotation.set(i * 0.7, i * 1.3, i * 0.4); // sin sombra: en el piso parecían manchas sueltas
    if (at[2] < BG_Z) o.traverse((m) => m.layers.set(BG_LAYER));
    return o;
  });
}

/** Ubica cada ingrediente según el encuadre: x, y son fracciones de la pantalla a su profundidad. */
export function placeFloaters(objs, cam) {
  const tf = Math.tan(cam.fov * Math.PI / 360) / cam.zoom;
  objs.forEach((o) => {
    const [xf, yf, z] = o.userData.at, d = cam.position.z - z;
    o.userData.y = yf * d * tf * 0.85;
    o.position.set(xf * d * tf * cam.aspect * 0.88, o.userData.y, z);
  });
}

// Dirección desde el centro del helado hacia el ingrediente, en pantalla
const outward = (o) => new THREE.Vector2(o.position.x, o.position.y + 0.1).normalize();

/** Los ingredientes viejos salen disparados hacia afuera y se quitan (sus materiales quedan para el próximo). */
export function flyOut(objs, parent) {
  objs.forEach((o, i) => {
    const d = outward(o), dist = 7 + (i % 3);
    gsap.killTweensOf([o.position, o.scale, o.userData]); // si todavía estaba entrando, la entrada no le gana a la salida
    parent.attach(o);
    gsap.timeline({ onComplete: () => parent.remove(o) })
      .to(o.position, { x: o.position.x + d.x * dist, y: o.position.y + d.y * dist, z: o.position.z + 2, duration: 0.55, ease: 'power2.in' }, 0)
      .to(o.rotation, { x: '+=4', y: '+=3', duration: 0.55, ease: 'power1.in' }, 0)
      .to(o.scale, { x: 0.3, y: 0.3, z: 0.3, duration: 0.55, ease: 'power1.in' }, 0);
  });
}

/** Los nuevos entran volando hasta su lugar; el vaivén del loop se suma sobre userData.y. */
export function flyIn(objs) {
  objs.forEach((o, i) => {
    const d = outward(o), dist = 6 + (i % 3), delay = 0.05 + i * 0.03;
    gsap.from(o.position, { x: o.position.x + d.x * dist, z: o.position.z + 3, duration: 0.85, delay, ease: 'power3.out' });
    gsap.from(o.userData, { y: o.userData.y + d.y * dist, duration: 0.85, delay, ease: 'power3.out' });
    gsap.from(o.scale, { x: 0, y: 0, z: 0, duration: 0.6, delay, ease: 'back.out(1.8)' });
  });
}

/** Aparición simple (primer cuadro en vivo, después del poster). */
export function popIn(objs) {
  objs.forEach((o, i) => gsap.from(o.scale, { x: 0, y: 0, z: 0, duration: 0.7, delay: 0.15 + i * 0.035, ease: 'back.out(2)' }));
}

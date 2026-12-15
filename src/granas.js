import * as THREE from 'three';
import gsap from 'gsap';

// Granas de colores: un InstancedMesh que cae sobre las bochas de arriba del formato.
// Con física (compu): gravedad y rebote contra la superficie hasta quedar pegadas.
// Sin física (celu y la sección "Armalo"): la misma caída con un tween de rebote, que se puede rebobinar.

const COLORS = ['#ff5d8f', '#ffd23f', '#3bceac', '#5aa9e6', '#fff7ee', '#ff8c42', '#b388eb'];
const GRAVITY = -16;
const BOUNCE = 0.36; // energía que conserva cada rebote
const DROP_H = [2.2, 3.4]; // altura de largada sobre su lugar
const LEAVE_Y = -4.5; // hasta dónde caen al sacarlas
const STEP = 1 / 120; // paso fijo de la física: el rebote es igual a cualquier frecuencia de pantalla
const MAX_STEPS = 8; // si un cuadro se atrasa mucho, no se intenta recuperar todo (espiral de la muerte)

const up = new THREE.Vector3(0, 1, 0);
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3();

/**
 * Lugares de apoyo sobre las bochas: vértices que miran hacia arriba, pasados al espacio de `space`.
 * shortcut: muestrea vértices y no la superficie; con 20 000 vértices por bocha alcanza y sobra.
 */
export function sampleSpots(meshes, space, count) {
  space.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(space.matrixWorld).invert();
  const cands = [];
  for (const mesh of meshes) {
    const toSpace = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    const nMat = new THREE.Matrix3().getNormalMatrix(toSpace);
    const p = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal, idx = mesh.geometry.index.array;
    for (let t = 0; t < idx.length; t += 3 * 7) { // un vértice de cada 7 triángulos
      const i = idx[t];
      const nv = new THREE.Vector3().fromBufferAttribute(n, i).applyMatrix3(nMat).normalize();
      if (nv.y < 0.45) continue;
      cands.push({ p: new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(toSpace), n: nv });
    }
  }
  const rnd = mulberry(7);
  return Array.from({ length: count }, () => {
    const s = cands[Math.floor(rnd() * cands.length)];
    const spin = new THREE.Quaternion().setFromAxisAngle(up, rnd() * Math.PI * 2);
    const lie = new THREE.Quaternion().setFromUnitVectors(up, s.n).multiply(spin).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    return { p: s.p.clone().addScaledVector(s.n, 0.012), q: lie, h: DROP_H[0] + rnd() * (DROP_H[1] - DROP_H[0]), delay: rnd() * 0.55, dx: (rnd() - 0.5) * 0.3, dz: (rnd() - 0.5) * 0.3, tumble: rnd() * 6 };
  });
}

// Azar con semilla: las granas caen siempre en los mismos lugares (el scroll las puede rebobinar igual)
function mulberry(a) {
  return () => {
    a |= 0; a = a + 0x6d2b79f5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/**
 * @param {{count: number, physics: boolean}} opts
 */
export function createGranas({ count, physics }) {
  const geo = new THREE.CapsuleGeometry(0.02, 0.06, 2, 8);
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.frustumCulled = false; // caen desde fuera de la caja de la malla base
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) mesh.setColorAt(i, c.set(COLORS[i % COLORS.length]));
  mesh.count = 0;

  let spots = [];
  // estado de cada grana: posición relativa a su lugar (y = altura sobre él), velocidad, giro, escala
  const st = Array.from({ length: count }, () => ({ y: 0, vy: 0, ox: 0, oz: 0, rot: 0, s: 1, done: true }));
  let mode = 'off'; // off | sim | tween | on
  let user = false, story = null, tl = null, acc = 0; // story: null = manda el cliente; número = manda "Armalo"

  const write = () => {
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i], g = st[i];
      tmpQ.copy(sp.q);
      if (g.rot) tmpQ.multiply(new THREE.Quaternion().setFromAxisAngle(up, g.rot));
      tmpS.setScalar(g.s);
      tmpM.compose(new THREE.Vector3(sp.p.x + g.ox, sp.p.y + g.y, sp.p.z + g.oz), tmpQ, tmpS);
      mesh.setMatrixAt(i, tmpM);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  const rest = (s = 1) => { st.forEach((g) => Object.assign(g, { y: 0, vy: 0, ox: 0, oz: 0, rot: 0, s, done: true })); };

  // Caída como tween (rebobinable): de su altura al lugar con rebote, girando
  function fallTimeline() {
    const t = gsap.timeline({ paused: true, onUpdate: write });
    spots.forEach((sp, i) => {
      const g = st[i];
      // invisibles hasta que les toca caer: así no quedan granas flotando a mitad de la sección
      t.fromTo(g, { y: sp.h, ox: sp.dx, oz: sp.dz, rot: sp.tumble, s: 0 }, { y: 0, ox: 0, oz: 0, rot: 0, duration: 0.9, ease: 'bounce.out' }, sp.delay)
        .to(g, { s: 1, duration: 0.08 }, sp.delay);
    });
    return t;
  }

  function show(animate) {
    kill();
    mesh.count = spots.length;
    if (!animate) { rest(); write(); mode = 'on'; return; }
    if (physics) {
      spots.forEach((sp, i) => Object.assign(st[i], { y: sp.h, vy: 0, ox: sp.dx, oz: sp.dz, rot: sp.tumble, s: 0, done: false, wait: sp.delay }));
      mode = 'sim';
      write();
      return;
    }
    tl = fallTimeline();
    mode = 'tween';
    tl.eventCallback('onComplete', () => { mode = 'on'; }).play(0);
  }
  function hide(animate) {
    kill();
    if (!animate) { mesh.count = 0; mode = 'off'; return; }
    mode = 'tween';
    tl = gsap.timeline({ onUpdate: write, onComplete: () => { mesh.count = 0; mode = 'off'; } });
    st.forEach((g, i) => tl.to(g, { y: LEAVE_Y - (spots[i]?.p.y ?? 0), ox: `+=${(spots[i]?.dx ?? 0) * 3}`, rot: '+=4', s: 0.4, duration: 0.7, ease: 'power2.in' }, (i % 20) * 0.012));
  }
  function kill() { tl?.kill(); tl = null; }

  return {
    mesh,
    /** Nuevos lugares (cambio de formato). Las granas quedan donde estén: el llamador decide si caen. */
    setSpots(next) { kill(); spots = next.slice(0, count); rest(); mesh.count = 0; mode = 'off'; user = false; },
    /** El cliente marca o desmarca "Granas de colores" (fuera de "Armalo" se ve; adentro se guarda para la vuelta). */
    setUser(on, animate) {
      if (on === user) return;
      user = on;
      if (story !== null) return;
      if (on) show(animate);
      else hide(animate);
    },
    /**
     * "Armalo": null = fuera de la sección (vuelven las granas del cliente); 0 a 1 = las de muestra, de ninguna a todas apoyadas.
     * Mientras dura, las del cliente no se ven: viven en el formato y quedarían flotando con el helado desarmado.
     */
    setStory(p) {
      const was = story;
      story = p;
      if (p === null) {
        if (was !== null) { kill(); if (user) show(false); else { mesh.count = 0; mode = 'off'; } }
        return;
      }
      if (p <= 0) { if (mode !== 'off') { kill(); mesh.count = 0; mode = 'off'; } return; }
      if (!tl || mode !== 'story') { kill(); tl = fallTimeline(); mode = 'story'; mesh.count = spots.length; }
      tl.progress(Math.min(1, p));
    },
    /** Física con paso fijo (solo en modo sim). Devuelve true si algo se movió; quieta, se duerme. */
    step(frameDt) {
      if (mode !== 'sim') return mode === 'tween'; // la caída de muestra de "Armalo" avisa por setStory
      acc = Math.min(acc + frameDt, STEP * MAX_STEPS);
      for (; acc >= STEP; acc -= STEP) integrate(STEP);
      write();
      // termina cuando todas apoyaron (no cuando un cuadro no dio un paso: a 120 Hz o más pasa en el primero)
      if (st.every((g, i) => i >= spots.length || g.done)) { mode = 'on'; acc = 0; }
      return true;
    },
  };

  // Un paso de gravedad y rebote contra la superficie para cada grana que todavía cae
  function integrate(dt) {
    for (let i = 0; i < spots.length; i++) {
      const g = st[i];
      if (g.done) continue;
      if (g.wait > 0) { g.wait -= dt; continue; }
      g.s = 1;
      g.vy += GRAVITY * dt;
      g.y += g.vy * dt;
      g.rot *= 0.985; // por paso de 1/120 s (0,97 por cuadro a 60)
      if (g.y <= 0) {
        g.y = 0;
        g.ox *= 0.45; // cada rebote la acerca a su lugar: parece que rueda sobre la bocha
        g.oz *= 0.45;
        g.vy = -g.vy * BOUNCE;
        if (g.vy < 0.6) Object.assign(g, { vy: 0, ox: 0, oz: 0, rot: 0, done: true });
      }
    }
  }
}

import * as THREE from 'three';
import gsap from 'gsap';

// Borde de la bocha de abajo, en coordenadas del grupo del helado (modelo de 4,9 de alto)
const RIM_Y = -0.12;
const RIM_R = 0.95;
const EVERY = [6, 10]; // segundos entre gotas

/**
 * Cada tanto una gota se estira desde la bocha, cae y se aplasta en el piso.
 * `color` da el color de afuera del helado en ese momento (sabor, baño o salsa).
 * @param {{parent: THREE.Object3D, color: () => THREE.Color, floorY: number}} opts
 */
export function createDrip({ parent, color, floorY }) {
  // Una sola gota que se reusa: un material nuevo por gota recompilaba su shader cada vez (tirón cada 6-10 s)
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15, sheen: 0.5 }));
  drop.castShadow = true;
  let tl = null, timer = null, running = false;

  const clear = () => {
    tl?.kill();
    parent.remove(drop);
  };
  const schedule = () => {
    timer = gsap.delayedCall(gsap.utils.random(...EVERY), spawn);
  };
  function spawn() {
    clear();
    const a = gsap.utils.random(-0.8, 0.8); // del lado que mira a la cámara
    drop.material.color.copy(color());
    drop.position.set(Math.sin(a) * RIM_R, RIM_Y, Math.cos(a) * RIM_R);
    drop.scale.setScalar(0);
    parent.add(drop);
    const p = drop.position, s = drop.scale;
    tl = gsap.timeline({ onComplete: () => { clear(); if (running) schedule(); } })
      .to(s, { x: 1, y: 1, z: 1, duration: 0.6, ease: 'power1.out' })
      .to(s, { y: 1.9, x: 0.85, z: 0.85, duration: 1.3, ease: 'sine.in' })
      .to(p, { y: RIM_Y - 0.14, duration: 1.3, ease: 'sine.in' }, '<')
      .to(p, { y: floorY + 0.03, duration: 0.55, ease: 'power2.in' })
      .to(s, { y: 1.3, x: 0.9, z: 0.9, duration: 0.55 }, '<')
      .to(s, { x: 2.3, y: 0.22, z: 2.3, duration: 0.12, ease: 'power2.out' })
      .to(s, { x: 0, y: 0, z: 0, duration: 0.5, delay: 0.5, ease: 'power1.in' });
  }

  return {
    mesh: drop, // para compilar su shader antes (scene.js)
    start() { if (running) return; running = true; schedule(); },
    stop() { running = false; timer?.kill(); clear(); },
  };
}

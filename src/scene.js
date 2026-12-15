import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import gsap from 'gsap';
import { narrowZoom, clipPath } from './framing.js';
import { BG_LAYER, makeFloaters, placeFloaters, flyIn, flyOut, popIn } from './floaters.js';
import { createPost } from './post.js';
import { createDrip } from './drip.js';
import { projectUV, iceCreamMaterial, createLayerState, SCAN_CUT } from './icecream.js';
import { splitScan, buildFormats, SCAN_LAYERS } from './models.js';
import { createGranas, sampleSpots } from './granas.js';

const BASE = import.meta.env.BASE_URL;
const FLOOR = -2.75;
const SCAN_H = 4.9; // alto del cucurucho en la escena
const MAX_PR = [1.5, 1]; // compu, celu: el canvas cubre más que el helado; más resolución no se nota y cuesta fps
const SLOW_MS = 1000 / 45; // promedio de cuadro desde el que se baja la calidad
const POUR = 1.1; // segundos que tarda en volcarse el baño o la salsa

// Sombra de contacto difusa: un degradé radial bajo el helado
function contactShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,.4)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = FLOOR + 0.01;
  return m;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200));
const cancelIdle = (id) => (window.cancelIdleCallback ? cancelIdleCallback(id) : clearTimeout(id));
const easeIn = gsap.parseEase('power3.out'), easeDrop = gsap.parseEase('bounce.out');

/**
 * Escena 3D en un canvas fijo que dibuja el helado sobre el rectángulo que diga `api.track`
 * (el escenario del hero, la sección "Armalo" o la tarjeta de la carta). Devuelve null sin WebGL.
 * @param {{canvas: HTMLCanvasElement, stage: HTMLElement, hero: HTMLElement, motion: boolean, flavors: object[]}} opts
 */
export function createScene({ canvas, stage, hero, motion, flavors }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return null;
  }
  // Celu: sin post-procesado ni física, para sostener 60 fps
  const small = matchMedia('(max-width: 900px)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PR[small ? 1 : 0]));
  renderer.toneMapping = THREE.NeutralToneMapping; // respeta los colores de los sabores
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // se recalcula a pedido (loop de abajo)

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  cam.position.set(0, 0.6, 10);
  cam.lookAt(0, -0.1, 0);

  // Luz principal alineada con la ventana del HDRI; el resto de la luz viene del entorno
  const key = new THREE.DirectionalLight(0xfff1e0, 1.6);
  key.position.set(3, 8, 5);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 22 });
  key.shadow.mapSize.setScalar(small ? 512 : 1024); // sombra difusa (radius 8): más resolución no se ve
  key.shadow.radius = 8;
  key.shadow.normalBias = 0.03;
  key.shadow.bias = -0.0005;
  key.layers.enable(BG_LAYER);
  scene.add(key);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR;
  floor.receiveShadow = true;
  scene.add(floor);

  // ice: pose e inclinación; spin: giro del usuario; flo: ingredientes; gone: los que se van volando
  const ice = new THREE.Group(), spin = new THREE.Group(), flo = new THREE.Group(), gone = new THREE.Group();
  ice.add(spin, contactShadow());
  ice.rotation.x = 0.12;
  scene.add(ice, flo, gone);
  const tint = { value: new THREE.Color() };
  const layers = createLayerState();
  let post = small ? null : createPost(renderer, scene, cam);
  const granas = createGranas({ count: small ? 70 : 140, physics: !small && motion });
  const drip = createDrip({ parent: ice, floorY: FLOOR, color: () => (layers.uSauce.value > 0.5 ? layers.uDulce.value : layers.uCoat.value > 0.5 ? layers.uChoco.value : tint.value) });

  // Estado del pedido en el 3D y de la sección "Armalo"
  let formats = null, fmt = 0, swapping = null, flavor = null;
  let dirty = true; // algo cambió y hay que redibujar (con movimiento reducido no se dibuja de más)
  const user = { coat: { v: 0 }, sauce: { v: 0 }, granas: false };
  const story = { a: 1, show: 0, presence: 0 };
  const api = { ready: false, setFlavor, spin360, setFormat, setExtras, setStory, snapshot, track, setCanvasSize, rect: () => last, loaded: null };

  // El papel del vaso y del pote lleva la franja del sabor; se sube ya, no la primera vez que se ve (trabaría)
  // Con el cucurucho a la vista el papel no se ve: se repinta cuando el navegador está libre, no en el cuadro del cambio
  let paperFor = null, paperJob = 0;
  function paintPaper(now = fmt !== 0) {
    if (!formats || !flavor || paperFor === flavor.c) return;
    cancelIdle(paperJob);
    const run = () => {
      paperFor = flavor.c;
      formats.paintPaper(flavor.c);
      formats.paper.forEach((t) => renderer.initTexture(t));
      dirty = true;
    };
    if (now) run();
    else paperJob = idle(run);
  }

  // --- Encuadre: el canvas sigue al rectángulo y la cámara se corre para que el helado quede igual
  let getRect = () => stage.getBoundingClientRect(), getClip = null, last = null, cw = 0, ch = 0, frameKey = '', lastClip = '';
  function track(fn, clip = null) { getRect = fn; getClip = clip; }
  function setCanvasSize(w, h) {
    w = Math.round(w);
    h = Math.round(h);
    if (w === cw && h === ch) return;
    cw = w;
    ch = h;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    renderer.setSize(w, h, false);
    post?.setSize(canvas.width, canvas.height);
    frameKey = '';
  }
  // Devuelve false si el rectángulo está fuera de pantalla (no hace falta dibujar). Escribe estilos solo si cambian.
  let shownCanvas = null, lastMove = '';
  function frame() {
    const r = getRect();
    const onScreen = Boolean(r && r.width && r.height && r.bottom > -40 && r.top < innerHeight + 40);
    last = r;
    if (onScreen !== shownCanvas) { shownCanvas = onScreen; canvas.style.visibility = onScreen ? 'visible' : 'hidden'; }
    if (!onScreen) return false;
    const x = Math.round(r.left + r.width / 2 - cw / 2), y = Math.round(r.top + r.height / 2 - ch / 2);
    const move = `translate3d(${x}px,${y}px,0)`;
    if (move !== lastMove) { lastMove = move; canvas.style.transform = move; }
    const clip = getClip ? clipPath(getClip(), x, y) : '';
    if (clip !== lastClip) { lastClip = clip; canvas.style.clipPath = clip; }
    const k = `${r.width.toFixed(1)}|${r.height.toFixed(1)}|${(r.left - x).toFixed(1)}|${(r.top - y).toFixed(1)}`;
    if (k !== frameKey) {
      frameKey = k;
      cam.zoom = narrowZoom(r.width, r.height); // zoom y no distancia: así el poster escalado coincide exacto
      cam.setViewOffset(r.width, r.height, x - r.left, y - r.top, cw, ch);
      placeFloaters(flo.children, cam);
      dirty = true;
    }
    return true;
  }

  // --- Sabor: el color de la bocha se funde y los ingredientes viejos salen volando mientras entran los nuevos
  function setFlavor(f) {
    const live = api.ready && motion;
    const color = new THREE.Color(f.s);
    gsap.killTweensOf(tint.value);
    if (live) gsap.to(tint.value, { r: color.r, g: color.g, b: color.b, duration: 0.5, ease: 'power1.inOut' });
    else tint.value.copy(color);
    flavor = f;
    dirty = true;
    paintPaper();
    const old = flo.children.slice();
    if (live) flyOut(old, gone);
    else flo.remove(...old);
    const fresh = makeFloaters(f);
    flo.add(...fresh);
    placeFloaters(fresh, cam);
    if (live) flyIn(fresh);
  }
  // Giro de 360° con rebote al cambiar de sabor (sobre el grupo de pose, no pelea con el arrastre)
  function spin360(dir) {
    drip.stop();
    return gsap.timeline({ onComplete: () => { ice.rotation.y = 0; syncDrip(); } })
      .fromTo(ice.rotation, { y: 0 }, { y: dir * Math.PI * 2, duration: 1.1, ease: 'back.out(1.4)' })
      .fromTo(ice.scale, { x: 1, y: 1, z: 1 }, { x: 0.92, y: 1.06, z: 0.92, duration: 0.18, ease: 'power2.out', yoyo: true, repeat: 1 }, 0);
  }
  // La gota solo en el cucurucho, en el hero o la carta, y con animación
  const syncDrip = () => (motion && formats?.list[fmt].drip && story.presence < 0.01 && !swapping ? drip.start() : drip.stop());

  // --- Formato: el actual se hunde y el nuevo cae con rebote; las granas y las capas pasan al nuevo
  function setFormat(i, animate) {
    dirty = true;
    if (!formats || !api.ready || i === fmt) { fmt = i; return; } // durante la carga lo aplica warmUp al final
    if (i !== 0) paintPaper(true); // por si el repintado en espera todavía no corrió
    const from = formats.list[fmt].group, to = formats.list[i];
    fmt = i;
    swapping?.progress(1);
    drip.stop();
    moveGranas(to);
    if (!animate) { from.visible = false; to.group.visible = true; applyStory(); granas.setUser(user.granas, false); syncDrip(); swapping = null; return; }
    const pour = { coat: user.coat.v, sauce: user.sauce.v };
    to.group.visible = true;
    applyStory();
    // el formato viejo se oculta apenas se hunde (si se cambia rápido no queda chiquito abajo)
    const hideFrom = () => { from.visible = false; from.scale.setScalar(1); from.position.y = 0; };
    swapping = gsap.timeline({ onComplete: () => { hideFrom(); swapping = null; syncDrip(); } })
      .to(from.scale, { x: 0.4, y: 0.4, z: 0.4, duration: 0.35, ease: 'back.in(1.6)' }, 0)
      .to(from.position, { y: -1.4, duration: 0.35, ease: 'power2.in' }, 0)
      .add(hideFrom, 0.35)
      .fromTo(to.group.position, { y: 5 }, { y: 0, duration: 0.85, ease: 'bounce.out' }, 0.2)
      .fromTo(to.group.scale, { x: 0.85, y: 1.15, z: 0.85 }, { x: 1, y: 1, z: 1, duration: 0.6, ease: 'elastic.out(1, 0.5)' }, 0.6)
      // el baño y la salsa se vuelven a volcar sobre el formato nuevo
      .fromTo(user.coat, { v: 0 }, { v: pour.coat, duration: POUR, ease: 'power2.inOut' }, 0.75)
      .fromTo(user.sauce, { v: 0 }, { v: pour.sauce, duration: POUR, ease: 'power2.inOut' }, 0.95)
      .add(() => { if (user.granas) granas.setUser(true, true); }, 0.8);
  }
  // Las granas viven en el grupo del formato: giran con él. Quedan sin mostrar: el llamador decide si caen.
  function moveGranas(target) {
    target.group.add(granas.mesh);
    granas.setSpots(target.spots);
    granas.setStory(storyGranas());
  }

  // --- Extras: baño y salsa se vuelcan desde la punta; al sacarlos se retiran hacia arriba
  function setExtras({ coat, sauce, granas: g }, animate) {
    const go = (obj, on) => {
      gsap.killTweensOf(obj);
      if (animate) gsap.to(obj, { v: on ? 1 : 0, duration: on ? POUR : 0.7, ease: on ? 'power2.inOut' : 'power2.in' });
      else obj.v = on ? 1 : 0;
    };
    go(user.coat, coat);
    go(user.sauce, sauce);
    user.granas = g;
    if (formats) granas.setUser(g, animate);
    dirty = true;
  }

  // --- Sección "Armalo": a = 1 armado, 0 desarmado; show = toppings de muestra; presence = qué tanto estamos ahí
  function setStory(s) {
    if (s.a === story.a && s.show === story.show && s.presence === story.presence) return;
    Object.assign(story, s);
    dirty = true;
    applyStory();
    granas.setStory(storyGranas());
    // los ingredientes se achican hacia el centro: se van a mitad de camino, así no llegan como puntitos al arco
    const floS = clamp01(1 - story.presence * 2);
    flo.scale.setScalar(floS);
    flo.visible = floS > 0.001;
    syncDrip();
  }
  // Los toppings de muestra son solo de "Armalo": al irse a la carta la salsa se retira y las granas desaparecen.
  // null en el hero y la carta: ahí se ven las granas que eligió el cliente
  const storyGranas = () => (story.presence < 0.001 ? null : story.presence > 0.5 ? story.show : 0);
  // Cada pieza entra en su tramo: la base sube desde abajo, las bochas caen con rebote
  function applyStory(at = fmt) {
    if (!formats) return;
    // tramos solapados; el último termina justo en a = 1
    const parts = formats.list[at].parts, n = parts.length, span = 0.85 / n, win = 1 - (n - 1) * span;
    parts.forEach(({ obj, from }, j) => {
      const e = clamp01((story.a - j * span) / win);
      const home = obj.userData.home;
      obj.position.y = home.y + (from < 0 ? -7 * (1 - easeIn(e)) : 8 * (1 - easeDrop(e)));
      if (from < 0) obj.rotation.y = (1 - e) * 1.8;
      obj.visible = e > 0.001;
    });
  }

  // Pose del primer cuadro en vivo: los posters se capturan así para que el fundido no salte
  function restPose() {
    spin.rotation.y = 0;
    ice.rotation.set(0.12, 0, 0);
    ice.position.set(0, 0, 0);
    vel = 0; // un arrastre durante la carga no debe arrancar girando
  }
  // Captura el helado sin ingredientes flotantes, a w×h px (solo la usa el generador de posters)
  function snapshot(f, w, h) {
    const pr = renderer.getPixelRatio(), was = { ...story };
    setStory({ a: 1, show: 0, presence: 0 }); // armado como en la portada, aunque la página haya cargado scrolleada en "Armalo"
    tint.value.set(f.s);
    flo.visible = gone.visible = false;
    drip.stop();
    restPose();
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    cam.clearViewOffset();
    cam.aspect = w / h;
    cam.zoom = 1;
    cam.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, cam);
    const url = canvas.toDataURL('image/webp', 0.9); // sincrónico: el buffer se borra al cambiar de tamaño
    flo.visible = gone.visible = true;
    setStory(was);
    syncDrip();
    renderer.setPixelRatio(pr);
    renderer.setSize(cw, ch, false);
    frameKey = '';
    return fetch(url).then((r) => r.blob());
  }

  // Arrastrar gira el helado con inercia
  let vel = 0, drag = null;
  stage.addEventListener('pointerdown', (e) => { drag = e.clientX; vel = 0; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => {
    if (drag === null) return;
    vel = (e.clientX - drag) * 0.012;
    drag = e.clientX;
    spin.rotation.y += vel;
  });
  const up = () => { drag = null; };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);

  // El helado se inclina hacia el mouse
  let tx = 0, tz = 0;
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !motion) return;
    const r = stage.getBoundingClientRect();
    tx = ((e.clientY - r.top) / r.height - 0.5) * 0.4;
    tz = -((e.clientX - r.left) / r.width - 0.5) * 0.3;
  });
  hero.addEventListener('pointerleave', () => { tx = tz = 0; });

  // Si los cuadros tardan de más (compu o celu lentos) baja la calidad de a un paso: post-procesado, resolución, sombra
  const quality = (() => {
    let n = 0, sum = 0, level = 0;
    const steps = [
      () => { post = null; },
      () => { renderer.setPixelRatio(1); renderer.setSize(cw, ch, false); },
      () => { key.shadow.mapSize.setScalar(256); key.shadow.map?.dispose(); key.shadow.map = null; },
    ];
    return {
      get level() { return level; },
      sample(dtMs) {
        if (!motion || level >= steps.length || dtMs > 100) return; // pestaña de fondo o tirón aislado: no cuenta
        if (++n < 120) { sum += dtMs; return; }
        if (sum / n > SLOW_MS) { steps[level++](); dirty = true; }
        n = sum = 0;
      },
    };
  })();
  api.quality = quality;

  // Un cuadro por tick de GSAP: llega después de Lenis y ScrollTrigger, así el helado no se atrasa al scroll.
  // Con animación todo se mueve siempre (vaivén, ingredientes); con movimiento reducido se dibuja solo si algo cambió.
  let t0 = null, shadowAt = 0;
  const ease = (k, dt) => 1 - (1 - k) ** (dt * 60); // suavizados por tiempo: iguales a 60, 120 o 144 Hz
  gsap.ticker.add((time, dtMs) => {
    if (!api.ready || document.hidden) return;
    if (!frame()) return;
    const now = time * 1000, dt = Math.min(dtMs, 100) / 1000;
    t0 ??= now; // el vaivén arranca en cero al estar listo, igual que la pose del poster
    const t = now - t0;
    const before = spin.rotation.y + ice.rotation.x + ice.rotation.z;
    if (drag === null) {
      spin.rotation.y += vel * dt * 60;
      vel *= (0.94) ** (dt * 60);
      const target = motion ? Math.sin(t / 1600) * 0.45 : 0;
      if (Math.abs(vel) < 0.01) spin.rotation.y += (target - spin.rotation.y) * ease(0.03, dt);
    }
    ice.rotation.x += (0.12 + tx - ice.rotation.x) * ease(0.08, dt);
    ice.rotation.z += (tz - ice.rotation.z) * ease(0.08, dt);
    ice.position.y = motion ? Math.sin(t / 700) * 0.08 : 0;
    if (motion) flo.children.forEach((o) => {
      const u = o.userData;
      o.position.y = u.y + Math.sin(t / 900 + u.p) * 0.16;
      o.rotation.x += u.r * dt * 60;
      o.rotation.y += u.r * 0.7 * dt * 60;
    });
    const coat = user.coat.v, sauce = Math.max(user.sauce.v, clamp01((story.show - 0.25) / 0.75) * story.presence);
    if (coat !== layers.uCoat.value || sauce !== layers.uSauce.value) dirty = true;
    layers.uCoat.value = coat;
    layers.uSauce.value = sauce;
    if (granas.step(dt)) dirty = true;
    const moved = Math.abs(spin.rotation.y + ice.rotation.x + ice.rotation.z - before) > 1e-5 || drag !== null;
    if (!motion && !dirty && !moved && !swapping) return;
    // la sombra es suave y lenta: a 30 por segundo no se nota, salvo que algo cambie de golpe
    if (dirty || swapping || !motion || now - shadowAt > 33) { renderer.shadowMap.needsUpdate = true; shadowAt = now; }
    dirty = false;
    if (post) post.render();
    else renderer.render(scene, cam);
    quality.sample(dtMs);
  });

  // Precalentado con el pipeline real (canvas todavía invisible): compilar no alcanza, porque en Windows (ANGLE/D3D)
  // cada shader termina de compilarse la primera vez que se dibuja en cada destino (capa desenfocada, MSAA, sombra).
  // Por eso se dibuja cada formato con los ingredientes de cada sabor, la gota y las granas, todo dentro del encuadre.
  async function warmUp() {
    granas.mesh.count = granas.mesh.instanceMatrix.count;
    ice.add(drip.mesh);
    drip.mesh.position.set(0, -0.12, 0.95);
    drip.mesh.scale.setScalar(1);
    frame();
    const sets = flavors.map((f) => makeFloaters(f));
    const warm = new THREE.Group();
    sets.forEach((set) => { warm.add(...set); placeFloaters(set, cam); });
    // sin recorte por encuadre: aunque el canvas todavía no tenga su tamaño, cada objeto se dibuja de verdad
    warm.traverse((o) => { o.frustumCulled = false; });
    scene.add(warm);
    formats.list.forEach((f) => { f.group.visible = true; });
    await renderer.compileAsync(scene, cam); // en paralelo donde se puede (KHR_parallel_shader_compile)
    const draw = () => { renderer.shadowMap.needsUpdate = true; if (post) post.render(); else renderer.render(scene, cam); };
    for (let i = 0; i < formats.list.length; i++) {
      formats.list.forEach((f, j) => { f.group.visible = j === i; });
      moveGranas(formats.list[i]);
      granas.mesh.count = granas.mesh.instanceMatrix.count;
      applyStory(i);
      for (const set of sets) {
        warm.children.forEach((o) => { o.visible = set.includes(o); });
        draw();
        await new Promise((r) => setTimeout(r)); // un dibujo por tarea: la intro sigue fluida mientras tanto
      }
    }
    scene.remove(warm);
    ice.remove(drip.mesh);
    paintPaper(); // por si cambiaron el formato durante la carga
    formats.list.forEach((f, i) => { f.group.visible = i === fmt; });
    moveGranas(formats.list[fmt]);
    granas.setUser(user.granas, false);
    if (!user.granas) granas.mesh.count = 0;
    applyStory();
    draw();
  }

  // Modelo de Tripo + HDRI de Poly Haven; hasta que carguen se ve el poster (main.js)
  api.loaded = Promise.all([
    new HDRLoader().loadAsync(BASE + 'hdri/studio_512.hdr'), // el 1k reducido a la mitad: los reflejos se ven iguales (RoomEnvironment no: lava el helado)
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(BASE + 'cone.glb'), // gltfpack -cc -vpf: posiciones en float, como las lee splitScan
    new THREE.TextureLoader().loadAsync(BASE + 'tex.webp'),
  ]).then(async ([env, gltf, tex]) => {
    env.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = env;
    scene.environmentIntensity = 0.85;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    let geo = null;
    gltf.scene.traverse((o) => { if (o.isMesh && !geo) geo = o.geometry; });
    projectUV(geo);
    const scan = splitScan(geo), scale = SCAN_H / scan.height, top = scan.bottom + scan.height;
    const zone = (z) => ({ ...z, y1: top, cut: scan.bottom + scan.height * SCAN_CUT, band: scan.height * 0.015 });
    const mats = { cone: iceCreamMaterial(tex, tint, layers, zone(SCAN_LAYERS.cone)), scoop: iceCreamMaterial(tex, tint, layers, zone(SCAN_LAYERS.scoop)) };
    const capMat = new THREE.MeshPhysicalMaterial({ roughness: 0.5, sheen: 0.7, sheenColor: 0xffffff });
    capMat.color = tint.value; // la misma Color: las tapas siguen el fundido del sabor
    formats = buildFormats({ scan, scale, floor: FLOOR, mats, capMat });
    paintPaper();
    document.fonts?.ready.then(() => { paperFor = null; paintPaper(); }); // la marca del vaso usa DM Serif Display
    formats.list.forEach((f) => spin.add(f.group));
    spin.updateMatrixWorld(true);
    // lugares de las granas, medidos una vez con todo armado (en el cambio de formato trabaría un cuadro)
    formats.list.forEach((f) => { f.spots = sampleSpots(f.tops, f.group, granas.mesh.instanceMatrix.count); });
    moveGranas(formats.list[fmt]);
    if (user.coat.v || user.sauce.v || user.granas) setExtras({ coat: user.coat.v > 0, sauce: user.sauce.v > 0, granas: user.granas }, false);
    restPose();
    await warmUp();
    api.ready = true;
    if (motion) popIn(flo.children);
    syncDrip();
  });

  return api;
}

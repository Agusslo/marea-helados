import gsap from 'gsap';

// Cursor propio (solo con mouse y con animación): un punto que sigue al mouse.
// Sobre el helado se agranda con "Girá" ("Soltá" mientras arrastrás); los botones principales son magnéticos.
// Sobre el panel, el carrito, formularios y la barra del celu vuelve el cursor del sistema.

const FINE = '(hover: hover) and (pointer: fine)';
const MAGNET = 0.35; // cuánto se corre el botón hacia el mouse
const NATIVE = '.panel, #cart, .ov, .mbar, form, input, select, textarea, [contenteditable]';

export function setupCursor({ spinArea, magnets, motion }) {
  if (!motion || !matchMedia(FINE).matches) return;
  const root = document.documentElement;
  const el = document.createElement('div');
  el.className = 'cur';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i><span>Girá</span></i>';
  document.body.append(el);
  root.classList.add('has-cur');
  const label = el.querySelector('span');
  const x = gsap.quickTo(el, 'x', { duration: 0.18, ease: 'power3' }), y = gsap.quickTo(el, 'y', { duration: 0.18, ease: 'power3' });
  let shown = false;

  const hide = () => { shown = false; el.classList.remove('on', 'drag'); };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (shown) { x(e.clientX); y(e.clientY); }
    else { x(e.clientX, e.clientX); y(e.clientY, e.clientY); shown = true; } // al volver aparece donde está el mouse, sin cruzar la pantalla
    const t = e.target instanceof Element ? e.target : null;
    const native = Boolean(t?.closest(NATIVE));
    root.classList.toggle('cur-native', native);
    el.classList.toggle('on', !native);
    el.classList.toggle('link', !native && Boolean(t?.closest('a,button,label,[role=button]')) && !t?.closest('.stage'));
  }, { passive: true });
  // fuera de la ventana o sin foco (alt-tab): se oculta; vuelve con el próximo movimiento
  document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) hide(); });
  addEventListener('blur', hide);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });

  spinArea.addEventListener('pointerenter', () => el.classList.add('spin'));
  spinArea.addEventListener('pointerleave', () => el.classList.remove('spin', 'drag'));
  spinArea.addEventListener('pointerdown', () => { el.classList.add('drag'); label.textContent = 'Soltá'; });
  addEventListener('pointerup', () => { el.classList.remove('drag'); label.textContent = 'Girá'; });

  for (const m of magnets) {
    const mx = gsap.quickTo(m, 'x', { duration: 0.4, ease: 'power3' }), my = gsap.quickTo(m, 'y', { duration: 0.4, ease: 'power3' });
    let cx = 0, cy = 0, inside = false; // centro en reposo, medido al entrar y no en cada movimiento
    m.addEventListener('pointerenter', () => {
      const r = m.getBoundingClientRect();
      cx = r.left + r.width / 2 - gsap.getProperty(m, 'x'); // descuenta el corrimiento si todavía vuelve
      cy = r.top + r.height / 2 - gsap.getProperty(m, 'y');
      inside = true;
    });
    m.addEventListener('pointermove', (e) => {
      if (!inside) return;
      mx((e.clientX - cx) * MAGNET);
      my((e.clientY - cy) * MAGNET);
    });
    m.addEventListener('pointerleave', () => {
      inside = false;
      gsap.to(m, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)', overwrite: 'auto' });
    });
  }
}

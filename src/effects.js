import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(SplitText, ScrollTrigger, DrawSVGPlugin);

const INTRO_KEY = 'marea:intro-visto';
const visibleRect = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.top < innerHeight ? r : null;
};

export const paintHero = (hero, color) => hero.style.setProperty('--paint', color);

/** El color nuevo entra en un círculo que se expande desde el centro del helado. */
export function wash(hero, from, color) {
  const h = visibleRect(hero), s = from.getBoundingClientRect();
  if (!h) { paintHero(hero, color); return gsap.timeline(); } // hero fuera de pantalla (carta): sin círculo
  const layer = hero.querySelector('.wash'), inner = layer.firstElementChild;
  const x = s.left + s.width / 2 - h.left, y = s.top + s.height / 2 - h.top;
  const r = Math.ceil(Math.hypot(Math.max(x, h.width - x), Math.max(y, h.height - y)));
  layer.style.setProperty('--paint', color);
  // círculo de 2r centrado en el helado; adentro, el degradé del hero alineado con el hero
  gsap.set(layer, { left: x - r, top: y - r, width: 2 * r, height: 2 * r, visibility: 'visible', scale: 0.01, transformOrigin: '50% 50%' });
  gsap.set(inner, { left: r - x, top: r - y, width: h.width, height: h.height, scale: 100, transformOrigin: `${x}px ${y}px` });
  const k = { s: 0.01 }; // quickSetter no acepta el atajo scale: se usa set
  return gsap.timeline({ onComplete: () => { paintHero(hero, color); gsap.set(layer, { visibility: 'hidden' }); } })
    .to(k, {
      s: 1, duration: 0.85, ease: 'power2.inOut',
      onUpdate: () => { gsap.set(layer, { scale: k.s }); gsap.set(inner, { scale: 1 / k.s }); },
    });
}

/** Título partido en letras para el reveal; el lector de pantalla sigue leyendo la palabra entera. */
export function createTitle(el, motion) {
  let split = null;
  return {
    set(text) {
      split?.revert();
      el.textContent = text;
      split = motion ? SplitText.create(el, { type: 'words,chars', aria: 'auto' }) : null;
    },
    reveal() {
      if (!split) return gsap.timeline();
      gsap.set(el, { opacity: 1, y: 0 });
      return gsap.from(split.chars, { yPercent: 70, rotateX: -80, opacity: 0, transformOrigin: '50% 100%', stagger: 0.028, duration: 0.55, ease: 'back.out(1.7)' });
    },
  };
}

/** Un mini helado (poster del sabor) vuela en arco hasta el botón del pedido; después el contador hace pop. */
export function flyToCart({ fromEls, to, badge, src }) {
  const from = fromEls.map(visibleRect).find(Boolean), target = to.getBoundingClientRect();
  const pop = () => {
    gsap.fromTo(badge, { scale: 1.8 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    gsap.fromTo(to, { scale: 1.08 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
  };
  if (!from) { pop(); return Promise.resolve(); }
  const h = Math.min(from.height * 0.55, 170), w = h * 0.8;
  const img = Object.assign(new Image(), { src, alt: '', className: 'fly' });
  Object.assign(img.style, { width: w + 'px', height: h + 'px', left: from.left + from.width / 2 - w / 2 + 'px', top: from.top + from.height / 2 - h / 2 + 'px' });
  document.body.append(img);
  const dx = target.left + target.width / 2 - (from.left + from.width / 2);
  const dy = target.top + target.height / 2 - (from.top + from.height / 2);
  return new Promise((done) => {
    gsap.timeline({ onComplete: () => { img.remove(); pop(); done(); } })
      .to(img, { x: dx, duration: 0.75, ease: 'power1.inOut' }, 0)
      .to(img, { y: dy, duration: 0.75, ease: 'back.in(1.6)' }, 0) // x e y con distinta curva: arco
      .to(img, { scale: 0.16, rotation: 25, duration: 0.75, ease: 'power2.in' }, 0)
      .to(img, { opacity: 0, duration: 0.12 }, 0.63);
  });
}

/**
 * Intro corta (1,2 s como máximo), solo en la primera visita y solo si el JS llegó a tiempo:
 * si la página ya se pintó hace rato, animarla haría desaparecer y volver lo que ya se ve.
 */
export function intro({ logoPath, rise, motion }) {
  let seen = true;
  try { seen = localStorage.getItem(INTRO_KEY) === '1'; localStorage.setItem(INTRO_KEY, '1'); } catch { /* sin storage: sin intro */ }
  if (!motion || seen || performance.now() > 1200) return Promise.resolve(false);
  const tl = gsap.timeline()
    .from(logoPath, { drawSVG: '0%', duration: 0.7, ease: 'power2.inOut' }, 0);
  if (rise) tl.from(rise, { yPercent: 22, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.15);
  return tl.then(() => true);
}

/**
 * Footer debajo de la página: al llegar al final la página se corre como un telón,
 * la ola de la marca se dibuja y el texto sube un poco.
 */
export function revealFooter({ page, foot, motion }) {
  if (!motion) return;
  // el footer es sticky: se mide desde el final de la página, no desde su propia posición
  const st = { trigger: page, start: 'bottom bottom', end: () => `+=${foot.offsetHeight}`, scrub: 0.6 };
  gsap.from(foot.querySelectorAll(':scope > *'), { yPercent: 40, opacity: 0.2, stagger: 0.05, ease: 'none', scrollTrigger: st });
  gsap.from(foot.querySelector('.foot-mark path'), { drawSVG: 0, duration: 1.4, ease: 'power2.inOut', scrollTrigger: { trigger: page, start: 'bottom 85%', toggleActions: 'play none none reverse' } });
}

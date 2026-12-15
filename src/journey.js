import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Recorrido del helado con el scroll, en tres lugares de la página:
// hero (escenario) → "Armalo" (fijo mientras se arma) → carta (tarjeta al costado o franja en el celu).
// Al bajar del hero se desarma; en "Armalo" se arma con el scroll y llueven los toppings.

const PIN_LEN = 2.2; // pantallas de scroll que dura "Armalo"
const BUILD_END = 0.7; // tramo del pin en que se arma; después caen los toppings
const travel = gsap.parseEase('power2.inOut');

const lerp = (a, b, t) => a + (b - a) * t;
const lerpRect = (a, b, t) => {
  const left = lerp(a.left, b.left, t), top = lerp(a.top, b.top, t), width = lerp(a.width, b.width, t), height = lerp(a.height, b.height, t);
  return { left, top, width, height, right: left + width, bottom: top + height };
};
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * Los textos de "Armalo" avanzan con o sin 3D; el helado se suma con `attach` cuando carga.
 * @param {{slots: {hero: Element, story: Element, dock: Element}, steps: Element[], motion: boolean}} opts
 */
export function setupJourney({ slots, steps, motion }) {
  const p = { toStory: 0, pin: 0, toDock: 0 };
  // el armado se suaviza como un scrub de 0,6 s; los viajes no: el helado tiene que seguir pegado a su lugar
  const pinTo = gsap.quickTo(p, 'pin', { duration: 0.6, ease: 'power3', onUpdate: () => apply() });
  let three = null;
  let step = -1, picked = 0;

  const showStep = (i) => {
    if (i === step) return;
    step = i;
    steps.forEach((el, k) => el.classList.toggle('on', k === i));
  };

  // Lugar actual del helado; con movimiento reducido salta al lugar que más se ve, sin viajar
  const rect = () => {
    const h = slots.hero.getBoundingClientRect(), s = slots.story.getBoundingClientRect(), d = slots.dock.getBoundingClientRect();
    if (!motion) {
      const rs = [h, s, d];
      picked = rs.reduce((best, r, i) => (visible(r) > visible(rs[best]) ? i : best), 0);
      return rs[picked];
    }
    if (p.toStory < 1) return lerpRect(h, s, travel(p.toStory));
    if (p.toDock > 0) return lerpRect(s, d, travel(p.toDock));
    return s;
  };
  const visible = (r) => Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));

  const apply = () => {
    if (!motion) {
      rect();
      const inStory = picked === 1;
      three?.setStory({ a: 1, show: inStory ? 1 : 0, presence: inStory ? 1 : 0 });
      showStep(-1);
      return;
    }
    const a = p.toStory < 1 ? 1 - p.toStory : clamp01(p.pin / BUILD_END);
    const show = clamp01((p.pin - BUILD_END) / (1 - BUILD_END)); // toppings recién en el paso 3, con el helado ya armado
    const presence = p.toDock > 0 ? 1 - p.toDock : p.toStory;
    three?.setStory({ a, show, presence });
    showStep(p.toStory < 1 ? -1 : p.pin < BUILD_END * 0.42 ? 0 : p.pin < BUILD_END ? 1 : 2);
  };

  // El canvas cubre el lugar más grande con margen para los ingredientes que vuelan
  const size = () => {
    if (!three) return;
    const rs = [slots.hero, slots.story, slots.dock].map((el) => el.getBoundingClientRect());
    three.setCanvasSize(Math.min(innerWidth, Math.max(...rs.map((r) => r.width)) * 1.6), Math.min(innerHeight, Math.max(...rs.map((r) => r.height)) * 1.35));
  };
  ScrollTrigger.addEventListener('refresh', size);

  // Lugares donde se puede ver el helado (hero entero, arco, tarjeta), con sus bordes redondeados. Los textos del hero
  // y el panel "Armalo a tu gusto" quedan dentro del hero: como el recorte es par-impar, ahí el helado no se dibuja
  // (en el celu pasa por encima de ellos al bajar a "Armalo")
  const hero = slots.hero.closest('header');
  const frames = [hero, slots.story, slots.dock, hero.querySelector('.copy'), hero.querySelector('.panel')];
  let radii = [];
  const readRadii = () => {
    radii = frames.map((el) => { const cs = getComputedStyle(el); return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(parseFloat); });
  };
  ScrollTrigger.addEventListener('refresh', readRadii);
  const clip = () => frames.map((el, i) => ({ r: el.getBoundingClientRect(), rad: radii[i] }));

  const attach = (t) => {
    three = t;
    readRadii();
    t.track(rect, clip);
    size();
    apply();
  };

  if (!motion) {
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: apply });
    return { attach };
  }
  const section = slots.story.closest('section');
  // desde que asoma "Armalo" (en el celu el hero es largo); clamp: en desktop el hero es más corto que la pantalla
  ScrollTrigger.create({ trigger: section, start: 'clamp(top bottom)', end: 'top top', onUpdate: (st) => { p.toStory = st.progress; apply(); } });
  const pin = ScrollTrigger.create({ trigger: section, start: 'top top', end: `+=${PIN_LEN * 100}%`, pin: true, onUpdate: (st) => pinTo(st.progress) });
  // A la carta: sale del arco al terminar "Armalo" y llega justo cuando la tarjeta asoma abajo (nunca se la ve vacía).
  // En el medio pasa por fuera de los recortes: no tapa la marquesina.
  ScrollTrigger.create({ start: () => pin.end, endTrigger: slots.dock.parentElement, end: 'top bottom', onUpdate: (st) => { p.toDock = st.progress; apply(); } });
  apply();
  return { attach };
}

import gsap from 'gsap';
import config from './config.js';
import { FLAVORS as F, FORMATS, EXTRAS, MODELS, ING_SVG, ING_SVG_POS } from './flavors.js';
import { posterUrl } from './framing.js';
import { esc, money, COLOR_KEYS, wordHtml, tagsHtml, counterText, faviconSvg, menuHtml } from './render.js';
import { openStatus, openLabel } from './hours.js';
import { loadSheet, norm } from './sheet.js';
import { orderText, whatsappUrl } from './order.js';
import { wash, paintHero, createTitle, flyToCart, intro, revealFooter } from './effects.js';
import { setupJourney } from './journey.js';
import { setupSmooth } from './smooth.js';
import { setupCursor } from './cursor.js';
import { setupMarquee } from './marquee.js';
import { setupSound } from './sound.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
// ?motion fuerza las animaciones para probarlas aunque el sistema pida movimiento reducido
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches && !new URLSearchParams(location.search).has('motion');
const anim = !reduced;
const root = document.documentElement;
const hero = $('#hero'), stage = $('#stage');
const canvas = $('#gl'), poster = $('#poster'), posterWrap = $('#posterWrap');
const title = createTitle($('#name'), anim);
root.classList.toggle('calm', !anim); // movimiento reducido: textos de "Armalo" quietos y completos
const lenis = setupSmooth(anim);
const sound = setupSound($('#snd'), { motion: anim });
// El helado viaja del hero a "Armalo" y a la carta (un solo canvas fijo).
// Va antes que el marquee y el footer: ScrollTrigger mide en orden y el pin de "Armalo" corre todo lo de abajo
const journey = setupJourney({ slots: { hero: stage, story: $('#armaStage'), dock: $('#dock') }, steps: [...$$('.step')], motion: anim });
$$('.marquee').forEach((el) => setupMarquee(el, anim));
setupCursor({ spinArea: stage, magnets: $$('#add, #bagBtn, #prev, #next, #toForm, #wa'), motion: anim });
revealFooter({ page: $('.page'), foot: $('#foot'), motion: anim });
let cur = 0, qty = 1, tl = null, three = null, flat = false;
const cart = [];
const is3d = () => Boolean(three?.ready);

// Sin WebGL (o si falla la carga del 3D) se usa el cucurucho SVG
function useFlatFallback(err) {
  if (err) console.error('Sin 3D, uso el cucurucho SVG', err);
  if (flat) return;
  flat = true;
  three = null;
  stage.classList.add('no3d');
  root.classList.add('no3d');
  if (anim) {
    gsap.to('#coneWrap', { y: -12, duration: 2.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    gsap.from('#cone', { scale: 0.6, opacity: 0, duration: 0.8, ease: 'back.out(1.6)' });
  }
}

// La intro (solo primera visita) hace subir el poster; el 3D espera a que termine para no saltar
const introDone = intro({ logoPath: '.logo path', rise: poster.complete && poster.naturalWidth ? posterWrap : null, motion: anim });
// Un círculo del mismo color (no se ve): la primera vez que se dibuja, el GPU compila lo que necesita para pintarlo
// (sin esto, el primer cambio de sabor se traba ~200 ms en Windows). Así ya está listo para el primer cambio. Queda en `tl`: si cambian de sabor antes, go() lo cierra.
if (anim) introDone.then(() => { if (!tl) tl = wash(hero, stage, F[cur].c); });
// El canvas aparece sobre el poster (misma pose y encuadre) y recién después se va el poster
async function reveal3d() {
  await introDone;
  if (tl) tl.progress(1);
  const done = () => {
    posterWrap.hidden = true;
    root.classList.add('has3d');
    F.forEach((_, i) => { new Image().src = posterUrl(i); }); // para el vuelo al carrito
  };
  if (!anim) { gsap.set(canvas, { opacity: 1 }); done(); return; }
  gsap.timeline({ onComplete: done })
    .to(canvas, { opacity: 1, duration: 0.5, ease: 'power1.inOut' })
    .to(posterWrap, { opacity: 0, duration: 0.25 }, '-=0.2');
}

const hasWebGL2 = (() => {
  try { return Boolean(document.createElement('canvas').getContext('webgl2')); } catch { return false; }
})();
// El 3D (three + modelo + HDRI) se pide después del primer pintado: antes se ve el poster, que ya viene en el HTML
const load3d = () => import('./scene.js').then(({ createScene }) => {
  three = createScene({ canvas, stage, hero, motion: anim, flavors: F });
  if (!three) return useFlatFallback(new Error('WebGL no disponible'));
  three.setFlavor(F[cur]);
  three.setFormat(model(unit().f), false);
  three.setExtras(extras(), false);
  journey.attach(three);
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('posters')) import('./posters-dev.js').then((m) => m.makePosters(three, F));
  return three.loaded.then(reveal3d);
}).catch(useFlatFallback);
if (!hasWebGL2) useFlatFallback();
else requestAnimationFrame(() => setTimeout(load3d)); // el setTimeout cae después de que el cuadro se pintó

function unit() {
  const f = +$('[name=fmt]:checked').value;
  const ex = [...$$('[name=ext]:checked')].map((e) => +e.value);
  return { f, ex, p: F[cur].price + FORMATS[f].precio + ex.reduce((a, i) => a + EXTRAS[i].precio, 0) };
}
// Cada formato se dibuja con uno de los modelos 3D; cada extra puede tener un efecto en el 3D (config.js)
const model = (f) => MODELS.indexOf(FORMATS[f].modelo);
const extras = () => {
  const on = new Set([...$$('[name=ext]:checked')].map((e) => EXTRAS[+e.value].efecto));
  return { coat: on.has('baño'), granas: on.has('granas'), sauce: on.has('salsa') };
};
function upPrice() {
  $('#q').value = qty;
  $('#add').textContent = 'Agregar ' + money(unit().p * qty);
}

// La pestaña toma el color del sabor: el mismo favicon.svg (sale de config.js) con los colores del sabor
const favicon = $('link[rel=icon][type="image/svg+xml"]'), themeColor = $('meta[name=theme-color]');
function paintFavicon(f) {
  themeColor.content = f.c;
  favicon.href = 'data:image/svg+xml,' + encodeURIComponent(faviconSvg(f.c, f.ik));
}

// El marcado del primer sabor viene pre-renderizado en index.html; esto actualiza al cambiar
function setContent(i) {
  const f = F[i];
  cur = i;
  for (const k of COLOR_KEYS) root.style.setProperty('--' + k, f[k]);
  const word = $('#word');
  word.style.setProperty('--len', f.word.length);
  word.innerHTML = wordHtml(f);
  title.set(f.name);
  $('#desc').textContent = f.desc;
  $('#tags').innerHTML = tagsHtml(f);
  $('#price').textContent = money(f.price);
  three?.setFlavor(f);
  if (poster.getAttribute('src') !== posterUrl(i)) poster.src = posterUrl(i);
  if (flat) setFlatParts(f);
  $('#count').textContent = counterText(i);
  $('#bar').style.width = (i + 1) / F.length * 100 + '%';
  $$('.th, #menu button').forEach((b) => b.setAttribute('aria-current', +b.dataset.i === i));
  $('#live').textContent = f.name + ', desde ' + money(f.price);
  upPrice();
  $('#mName').textContent = f.name;
  paintFavicon(f);
}
// Ingredientes SVG: solo para el cucurucho de respaldo
function setFlatParts(f) {
  $('#top').innerHTML = [[128, 96, 0], [166, 90, 1], [147, 74, 0]].map(([x, y, k]) => `<g transform="translate(${x - 14},${y - 14}) scale(.7)">${ING_SVG[f.ing[k]]}</g>`).join('');
  gsap.killTweensOf('#parts svg');
  $('#parts').innerHTML = ING_SVG_POS.map(([l, t, s, b], n) => `<span class="${b ? 'bl' : ''}" style="left:${l}%;top:${t}%;width:${s}px;height:${s}px"><svg viewBox="0 0 40 40">${ING_SVG[f.ing[n % 2]]}</svg></span>`).join('');
  if (anim) $$('#parts svg').forEach((el) => gsap.to(el, { y: 'random(-16,16)', rotation: 'random(-25,25)', duration: 'random(2,3.6)', yoyo: true, repeat: -1, ease: 'sine.inOut' }));
}

// Cambio de sabor: círculo de color desde el helado, giro de 360° (o deslizamiento sin 3D) y texto letra por letra
function go(n, dir) {
  n = (n + F.length) % F.length;
  if (n === cur) return;
  dir = dir || (n > cur ? 1 : -1);
  sound.swoosh();
  if (!anim) { setContent(n); paintHero(hero, F[n].c); return; }
  if (tl) tl.progress(1);
  const live = is3d(), flatEl = flat ? '#cone' : posterWrap;
  tl = gsap.timeline();
  tl.add(wash(hero, stage, F[n].c), 0);
  if (live) tl.add(three.spin360(dir), 0);
  else tl.to(flatEl, { x: -dir * 140, rotation: -dir * 14, opacity: 0, duration: 0.3, ease: 'power2.in' }, 0);
  tl.to('.txt', { opacity: 0, y: -12, duration: 0.2 }, 0)
    .to('#word span', { yPercent: -110, opacity: 0, stagger: 0.02, duration: 0.25 }, 0)
    .to('#parts span', { scale: 0, duration: 0.2 }, 0)
    .add(() => setContent(n), 0.25)
    .add(() => title.reveal(), 0.3);
  if (!live) tl.fromTo(flatEl, { x: dir * 140, rotation: dir * 14, opacity: 0 }, { x: 0, rotation: 0, opacity: 1, duration: 0.65, ease: 'back.out(1.6)' }, 0.3);
  tl.fromTo('#word span', { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.04, duration: 0.5, ease: 'power3.out' }, 0.3)
    .fromTo('.txt:not(#name)', { opacity: 0, y: 16 }, { opacity: 1, y: 0, stagger: 0.06, duration: 0.4 }, 0.4)
    .fromTo('#parts span', { scale: 0 }, { scale: 1, stagger: 0.04, duration: 0.5, ease: 'back.out(2)' }, 0.3);
}

$('#prev').onclick = () => go(cur - 1, -1);
$('#next').onclick = () => go(cur + 1, 1);
$('#thumbs').onclick = (e) => { const b = e.target.closest('.th'); if (b) go(+b.dataset.i); };
// La carta: pasar el mouse (con una pausa corta para no disparar al cruzar) o tocar cambia el helado
let hoverTimer = null;
$('#menu').addEventListener('pointerover', (e) => {
  const b = e.target.closest('button');
  if (!b || e.pointerType !== 'mouse') return;
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => go(+b.dataset.i), 120);
});
$('#menu').addEventListener('pointerleave', () => clearTimeout(hoverTimer));
$('#menu').onclick = (e) => { const b = e.target.closest('button'); if (b) go(+b.dataset.i); };
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input,textarea') || !$('#cart').hidden) return;
  if (e.key === 'ArrowRight') go(cur + 1, 1);
  if (e.key === 'ArrowLeft') go(cur - 1, -1);
});

// Sin 3D listo: deslizar cambia de sabor (con 3D, arrastrar lo gira)
let x0 = null;
stage.addEventListener('pointerdown', (e) => { x0 = is3d() ? null : e.clientX; });
stage.addEventListener('pointerup', (e) => {
  if (x0 === null) return;
  const d = e.clientX - x0;
  x0 = null;
  if (Math.abs(d) > 50) d < 0 ? go(cur + 1, 1) : go(cur - 1, -1);
});
stage.addEventListener('pointercancel', () => { x0 = null; });

$('#cfg').addEventListener('change', (e) => {
  upPrice();
  if (e.target.name === 'fmt') { three?.setFormat(model(+e.target.value), anim); sound.crunch(); }
  if (e.target.name === 'ext') { three?.setExtras(extras(), anim); if (e.target.checked) (EXTRAS[+e.target.value].efecto === 'granas' ? sound.sprinkle : sound.pop)(); }
});
$('#minus').onclick = () => { qty = Math.max(1, qty - 1); upPrice(); };
$('#plus').onclick = () => { qty = Math.min(20, qty + 1); upPrice(); };
$('#cfg').addEventListener('submit', (e) => {
  e.preventDefault();
  const u = unit();
  cart.push({ n: F[cur].name, f: FORMATS[u.f].nombre, ex: u.ex.map((i) => EXTRAS[i].nombre), q: qty, p: u.p });
  qty = 1;
  upPrice();
  sound.pop();
  if (!anim) { renderCart(); return; }
  const mobileBar = getComputedStyle($('.mbar')).display !== 'none';
  const from = [is3d() ? stage : posterWrap, e.submitter || $('#mAdd')];
  // el contador se actualiza cuando el helado llega
  flyToCart({ fromEls: from, to: mobileBar ? $('#mCart') : $('#bagBtn'), badge: mobileBar ? $('#mN') : $('#bagN'), src: posterUrl(cur) }).then(renderCart);
});

function renderCart() {
  $('#bagN').textContent = $('#mN').textContent = cart.reduce((a, c) => a + c.q, 0);
  const tot = cart.reduce((a, c) => a + c.p * c.q, 0);
  $('#items').innerHTML = cart.length
    ? cart.map((c, i) => `<li><span>${c.q}× ${esc(c.n)} · ${money(c.p * c.q)}</span><small>${esc(c.f)}${c.ex.length ? ' · ' + esc(c.ex.join(', ')) : ''}</small><button class="rm" type="button" data-i="${i}">Quitar</button></li>`).join('')
    : '<li class="empty">Todavía no agregaste nada.</li>';
  $('#total').textContent = $('#total2').textContent = money(tot);
  $('#toForm').disabled = !cart.length;
  if (!cart.length) showStep(false, false);
}

// Paso final del pedido: nombre, entrega, horario y pago van en el mensaje de WhatsApp
const order = $('#order');
function showStep(form, focus = true) {
  $('#list').hidden = form;
  order.hidden = !form;
  if (focus) (form ? order.elements.nombre : $('#toForm')).focus();
}
const syncPlace = () => { $('#ubicacion').hidden = !config.pedido.delivery || order.elements.entrega.value !== config.pedido.delivery; };
syncPlace();
order.addEventListener('change', syncPlace);
$('#toForm').onclick = () => showStep(true);
$('#back').onclick = () => showStep(false);
order.addEventListener('submit', (e) => {
  e.preventDefault();
  if (cart.length) window.open(whatsappUrl(orderText(cart, Object.fromEntries(new FormData(order)))), '_blank', 'noopener');
});
$('#items').onclick = (e) => { const b = e.target.closest('.rm'); if (b) { cart.splice(+b.dataset.i, 1); renderCart(); } };
function openCart(open) {
  renderCart(); // por si un vuelo al carrito no terminó todavía
  if (open) showStep(false, false);
  $('#cart').hidden = $('#ov').hidden = !open;
  if (open) lenis?.stop(); else lenis?.start(); // la página no se mueve detrás del pedido
  (open ? $('#close') : $('#bagBtn')).focus();
}
$('#bagBtn').onclick = $('#mCart').onclick = () => openCart(true);
$('#mAdd').onclick = () => $('#cfg').requestSubmit();
$('#close').onclick = $('#ov').onclick = () => openCart(false);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#cart').hidden) openCart(false); });

// Cartel "Abierto ahora / Cerrado · abre…" con los horarios de config.js, en la hora del local
function paintOpen() {
  const st = openStatus(config.apertura, new Date(), config.zonaHoraria), text = openLabel(st);
  $$('.open').forEach((el) => {
    el.hidden = !text;
    el.classList.toggle('is-open', Boolean(st?.abierto));
    el.lastElementChild.textContent = text;
  });
}
paintOpen();
setInterval(paintOpen, 60_000);

// Precios y descripciones de la planilla (si hay): pisan los de config.js en los sabores con el mismo nombre
if (config.cartaCsv) {
  loadSheet(config.cartaCsv).then((rows) => {
    for (const f of F) {
      const r = rows.get(norm(f.name));
      if (r?.precio) f.price = r.precio;
      if (r?.descripcion) f.desc = r.descripcion;
    }
    $('#menu').innerHTML = menuHtml(cur);
    $('#desc').textContent = F[cur].desc;
    $('#price').textContent = money(F[cur].price);
    upPrice();
  }).catch((err) => console.warn('No se pudo leer la planilla de sabores: quedan los de config.js.', err));
}

renderCart();
title.set(F[cur].name);
// Animación de entrada solo si el JS llegó a tiempo (si no, haría desaparecer lo ya pintado)
if (anim && performance.now() < 1200) {
  gsap.from('#word span', { yPercent: 110, opacity: 0, stagger: 0.05, duration: 0.7, ease: 'power3.out' });
  title.reveal().delay(0.2);
}

import { createMusic } from './music.js';

// Sonido generado en el navegador (sin archivos): música de fondo y efectos suaves (pop, crujido, swoosh, granas).
// Apagado al cargar: arranca solo cuando se toca el botón (los navegadores no dejan sonar antes de un clic).

let ctx = null, music = null, sfx = null, on = false;

const audio = () => {
  if (!ctx) {
    ctx = new AudioContext();
    music = createMusic(ctx);
    sfx = ctx.createGain();
    sfx.gain.value = 0.6;
    sfx.connect(ctx.destination);
  }
  return ctx;
};

/**
 * Conecta el botón de sonido: un interruptor (aria-pressed, con nombre fijo) que prende y apaga la música con fundido.
 * Las 2 ondas del parlante laten con la música mientras suena; quietas con movimiento reducido.
 */
export function setupSound(button, { motion }) {
  const waves = [...button.querySelectorAll('.w')];
  const sync = () => button.setAttribute('aria-pressed', String(on));
  sync();

  // graves y medios del análisis → opacidad de cada onda: [desde, hasta (bins de ~190 Hz), nivel bajo, nivel alto]
  // (niveles medidos con el loop sonando: cada onda recorre todo su rango)
  const BANDS = [[1, 4, 120, 200], [4, 10, 55, 115]];
  let raf = 0, data = null;
  const dance = () => {
    data ??= new Uint8Array(music.analyser.frequencyBinCount);
    music.analyser.getByteFrequencyData(data);
    BANDS.forEach(([a, b, lo, hi], i) => {
      let sum = 0;
      for (let k = a; k <= b; k++) sum += data[k];
      const v = Math.min(1, Math.max(0, (sum / (b - a + 1) - lo) / (hi - lo)));
      waves[i].style.opacity = (0.35 + v * 0.65).toFixed(3);
    });
    raf = requestAnimationFrame(dance);
  };
  const stopDance = () => { cancelAnimationFrame(raf); raf = 0; waves.forEach((w) => { w.style.opacity = ''; }); };

  button.addEventListener('click', () => {
    on = !on;
    sync();
    if (on) {
      audio().resume();
      music.start();
      if (motion && !raf) dance();
    } else {
      music.stop();
      stopDance();
    }
  });
  return {
    pop: () => on && pop(),
    crunch: () => on && crunch(),
    swoosh: () => on && swoosh(),
    sprinkle: () => on && sprinkle(),
  };
}

const burst = (len, fill) => {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = fill(i / d.length);
  return buf;
};

// Burbuja: un seno que cae de tono rápido
function pop() {
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(720, t);
  o.frequency.exponentialRampToValueAtTime(160, t + 0.12);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  o.connect(g).connect(sfx);
  o.start(t);
  o.stop(t + 0.2);
}

// Barquillo: ráfagas cortas de ruido filtrado, a destiempo
function crunch() {
  const t = ctx.currentTime, buf = burst(0.05, (p) => (Math.random() * 2 - 1) * (1 - p) ** 2);
  for (let k = 0; k < 6; k++) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), at = t + k * 0.035 + Math.random() * 0.02;
    s.buffer = buf;
    s.playbackRate.value = 0.7 + Math.random() * 0.8;
    f.type = 'bandpass';
    f.frequency.value = 1800 + Math.random() * 2400;
    f.Q.value = 1.4;
    g.gain.value = 0.5 * (1 - k / 7);
    s.connect(f).connect(g).connect(sfx);
    s.start(at);
  }
}

// Swoosh del cambio de sabor: aire filtrado que barre de grave a agudo y se va
function swoosh() {
  const t = ctx.currentTime, len = 0.55;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = burst(len, () => Math.random() * 2 - 1);
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(350, t);
  f.frequency.exponentialRampToValueAtTime(2600, t + len * 0.55);
  f.frequency.exponentialRampToValueAtTime(900, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.22, t + len * 0.45);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(sfx);
  s.start(t);
}

// Granas cayendo: golpecitos agudos y cortos, más seguidos al principio, como una lluvia que rebota
function sprinkle() {
  const t = ctx.currentTime;
  for (let k = 0; k < 18; k++) {
    const at = t + 0.12 + (k / 18) ** 1.6 * 0.9 + Math.random() * 0.03;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = 2600 + Math.random() * 2200;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.05 * (1 - k / 22), at + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
    o.connect(g).connect(sfx);
    o.start(at);
    o.stop(at + 0.05);
  }
}

// Música de fondo generada en el navegador con Web Audio: un loop lo-fi/bossa de playa compuesto para el sitio
// (sin archivos ni licencias de terceros). Acordes de piano eléctrico, bajo bossa, percusión suave y el mar de fondo.

const BPM = 84;
const STEP = 60 / BPM / 4; // semicorchea
const STEPS = 16; // por compás
const SWING = 0.1; // las semicorcheas de contratiempo se atrasan un poco
const VOLUME = 0.25, HIDDEN_VOLUME = 0.07;

// Fmaj7 – Em7 – Dm9 – G9sus (notas MIDI): baja por grados y vuelve sola al principio
const BARS = [
  { bass: 41, chord: [57, 60, 64] },
  { bass: 40, chord: [55, 59, 62] },
  { bass: 38, chord: [53, 57, 60, 64] },
  { bass: 43, chord: [53, 57, 60, 62] },
];
// Bossa: [paso, semitonos sobre la fundamental, duración en pasos]
const BASS = [[0, 0, 5], [6, 7, 2], [8, 7, 5], [14, 0, 2]];
const COMP = [0, 6, 10]; // acordes del piano
const RIM = [3, 6, 10, 13]; // clave de bossa en el aro
const KICK = [0, 8];

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Crea el loop sobre un AudioContext. `analyser` (antes del volumen) alimenta las barritas del botón. */
export function createMusic(ctx) {
  const out = ctx.createGain(); // volumen general: fundidos y pestaña oculta
  out.gain.value = 0;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.7;
  const warm = ctx.createBiquadFilter(); // lo-fi: sin agudos filosos
  warm.type = 'lowpass';
  warm.frequency.value = 5200;
  warm.connect(analyser).connect(out).connect(ctx.destination);

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  // envolvente simple: sube en `a` y se apaga exponencial hasta `end`
  const env = (g, t, peak, a, end) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
  };
  const tone = (type, f, t, peak, a, len, dest = warm) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    env(g, t, peak, a, t + len);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + len + 0.05);
  };
  const hiss = (t, len, peak, type, freq, q = 1) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    env(g, t, peak, 0.004, t + len);
    s.connect(f).connect(g).connect(warm);
    s.start(t, Math.random() * 1.5, len + 0.05);
  };

  // piano eléctrico: seno + armónico suave, cada nota apenas desfasada como un rasgueo
  const keys = (notes, t, len) => notes.forEach((n, i) => {
    const at = t + i * 0.012, v = 0.05 + Math.random() * 0.012;
    tone('sine', hz(n), at, v, 0.01, len);
    tone('triangle', hz(n + 12), at, v * 0.18, 0.01, len * 0.6);
  });
  const kick = (t) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    env(g, t, 0.32, 0.005, t + 0.3);
    o.connect(g).connect(warm);
    o.start(t);
    o.stop(t + 0.35);
  };

  function schedule(step, t) {
    const bar = BARS[Math.floor(step / STEPS) % BARS.length], s = step % STEPS;
    if (COMP.includes(s)) keys(bar.chord, t, s === 0 ? STEP * 7 : STEP * 3.5);
    for (const [at, semi, len] of BASS) if (at === s) tone('triangle', hz(bar.bass + semi), t, 0.2, 0.01, STEP * len);
    if (KICK.includes(s)) kick(t);
    if (RIM.includes(s)) hiss(t, 0.05, 0.09, 'bandpass', 1900, 6);
    if (s % 2 === 0) hiss(t, 0.06, s % 4 === 2 ? 0.05 : 0.03, 'highpass', 4200); // shaker
  }

  // el mar: ruido grave que sube y baja como olas lentas
  let sea = null;
  function startSea() {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    s.buffer = noise;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 520;
    g.gain.value = 0.05;
    lfo.frequency.value = 1 / 7;
    depth.gain.value = 0.04;
    lfo.connect(depth).connect(g.gain);
    s.connect(f).connect(g).connect(warm);
    s.start();
    lfo.start();
    sea = [s, lfo];
  }

  // Programador con anticipación (el reloj de audio es exacto; los timers no). Con la pestaña oculta los timers
  // se espacian: se programa más adelante para que no haya huecos.
  let timer = 0, next = 0, step = 0, stopAt = 0;
  const tick = () => {
    const ahead = document.hidden ? 1.5 : 0.25;
    while (next < ctx.currentTime + ahead) {
      schedule(step, next + (step % 2 ? STEP * SWING : 0));
      next += STEP;
      step = (step + 1) % (STEPS * BARS.length);
    }
  };
  const fade = (to, secs) => {
    const t = ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(to, t + secs);
  };
  const playing = () => timer !== 0;

  document.addEventListener('visibilitychange', () => {
    if (playing() && !stopAt) fade(document.hidden ? HIDDEN_VOLUME : VOLUME, 0.6);
  });

  return {
    analyser,
    playing,
    /** Arranca (o retoma si se estaba apagando) con fundido de entrada de 1,5 s. */
    start() {
      clearTimeout(stopAt);
      stopAt = 0;
      if (!playing()) {
        next = ctx.currentTime + 0.08;
        step = 0;
        startSea();
        tick();
        timer = setInterval(tick, 50);
      }
      fade(document.hidden ? HIDDEN_VOLUME : VOLUME, 1.5);
    },
    /** Fundido de salida y después deja de programar notas. */
    stop() {
      if (!playing() || stopAt) return;
      fade(0, 1);
      stopAt = setTimeout(() => {
        clearInterval(timer);
        timer = stopAt = 0;
        sea?.forEach((n) => n.stop());
        sea = null;
      }, 1100);
    },
  };
}

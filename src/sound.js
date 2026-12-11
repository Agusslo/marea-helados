// Sonidos generados en el navegador (sin archivos): pop al agregar y crocante al cambiar de formato.
// Apagados por defecto; el botón recuerda la elección. El audio arranca recién con un clic del usuario.

const KEY = 'marea:sonido';
let ctx = null, on = false;

const audio = () => (ctx ??= new AudioContext());

/** Conecta el botón de sonido (aria-pressed) y devuelve los sonidos. */
export function setupSound(button) {
  try { on = localStorage.getItem(KEY) === '1'; } catch { on = false; }
  const sync = () => {
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', on ? 'Sonido activado' : 'Sonido desactivado');
  };
  sync();
  button.addEventListener('click', () => {
    on = !on;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* sin storage: vale para esta visita */ }
    sync();
    if (on) { audio().resume(); pop(); }
  });
  return { pop: () => on && pop(), crunch: () => on && crunch() };
}

// Burbuja: un seno que cae de tono rápido
function pop() {
  const a = audio(), t = a.currentTime, o = a.createOscillator(), g = a.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(720, t);
  o.frequency.exponentialRampToValueAtTime(160, t + 0.12);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + 0.2);
}

// Barquillo: ráfagas cortas de ruido filtrado, a destiempo
function crunch() {
  const a = audio(), t = a.currentTime;
  const buf = a.createBuffer(1, a.sampleRate * 0.05, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  for (let k = 0; k < 6; k++) {
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), at = t + k * 0.035 + Math.random() * 0.02;
    s.buffer = buf;
    s.playbackRate.value = 0.7 + Math.random() * 0.8;
    f.type = 'bandpass';
    f.frequency.value = 1800 + Math.random() * 2400;
    f.Q.value = 1.4;
    g.gain.value = 0.5 * (1 - k / 7);
    s.connect(f).connect(g).connect(a.destination);
    s.start(at);
  }
}

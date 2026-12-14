import { ING_SVG, MODELS, EFFECTS } from './flavors.js';

// Revisa config.js antes de levantar o construir el sitio (vite.config.js): devuelve la lista de problemas en castellano
const HEX = /^#[0-9a-f]{6}$/i;
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isPrice = (v) => Number.isFinite(v) && v >= 0;
const isUrl = (v) => /^https?:\/\/\S+$/.test(v);

export function checkConfig(c) {
  const errs = [];
  const need = (ok, msg) => { if (!ok) errs.push(msg); };
  const colors = (obj, keys, where) => keys.forEach((k) => need(HEX.test(obj?.[k] ?? ''), `${where}.${k} tiene que ser un color tipo #a1b2c3`));

  need(typeof c.demo === 'boolean', 'demo tiene que ser true o false');
  need(isText(c.nombre), 'falta nombre');
  need(isText(c.descripcion), 'falta descripcion');
  need(c.url === '' || (isUrl(c.url) && c.url.endsWith('/')), 'url tiene que ser una dirección completa terminada en / (o \'\')');
  need(isText(c.logo?.texto), 'falta logo.texto');
  need(!c.logo?.icono || /^<svg[\s>][\s\S]*viewBox=/.test(c.logo.icono), 'logo.icono tiene que ser un <svg> con viewBox (o \'\')');
  colors(c.colores, ['fondo', 'texto', 'fondoOscuro', 'textoOscuro'], 'colores');
  need(isText(c.moneda?.simbolo) && isText(c.moneda?.idioma), 'moneda necesita simbolo e idioma');
  need(c.whatsapp === '' || /^\d{8,15}$/.test(c.whatsapp), 'whatsapp: solo números con código de país, sin + ni espacios (ej. 5491123456789), o \'\'');
  need(isText(c.saludoWhatsapp), 'falta saludoWhatsapp');
  need(typeof c.direccion === 'string', 'direccion tiene que ser un texto (puede ser \'\')');
  need(Array.isArray(c.redes) && c.redes.every((r) => isText(r.nombre) && isUrl(r.url)), 'redes: cada una con nombre y url completa (https://…)');
  need(Array.isArray(c.horarios) && c.horarios.every((h) => Array.isArray(h) && h.length === 2 && h.every(isText)), 'horarios: cada uno [\'cuándo\', \'horario\']');

  const t = c.textos ?? {};
  need(Array.isArray(t.marquesina) && t.marquesina.length > 0 && t.marquesina.every(isText), 'textos.marquesina: lista de frases');
  need(Array.isArray(t.armalo) && t.armalo.length === 3 && t.armalo.every((p) => p.length === 2 && p.every(isText)), 'textos.armalo: tienen que ser 3 pasos [\'título\', \'texto\']');
  need(isText(t.carta?.titulo) && isText(t.carta?.bajada), 'textos.carta necesita titulo y bajada');
  need(isText(t.local?.titulo) && Array.isArray(t.local?.parrafos) && t.local.parrafos.every(isText), 'textos.local necesita titulo y parrafos');
  need(isText(t.pie), 'falta textos.pie');

  need(Array.isArray(c.sabores) && c.sabores.length > 0 && c.sabores.length <= 12, 'sabores: entre 1 y 12');
  (c.sabores ?? []).forEach((f, i) => {
    const w = `sabores[${i}]${f?.nombre ? ` (${f.nombre})` : ''}`;
    need(isText(f.nombre) && isText(f.descripcion), `${w}: falta nombre o descripcion`);
    need(isPrice(f.precio), `${w}: precio tiene que ser un número`);
    colors(f.colores, ['fondo', 'helado', 'sombra', 'texto'], `${w}.colores`);
    need(Array.isArray(f.ingredientes) && f.ingredientes.length === 2 && f.ingredientes.every((k) => k in ING_SVG), `${w}: ingredientes tienen que ser 2 de: ${Object.keys(ING_SVG).join(', ')}`);
  });
  need(Array.isArray(c.formatos) && c.formatos.length > 0, 'formatos: al menos uno');
  (c.formatos ?? []).forEach((f, i) => need(isText(f.nombre) && isPrice(f.precio) && MODELS.includes(f.modelo), `formatos[${i}]: nombre, precio y modelo (${MODELS.join(', ')})`));
  need(Array.isArray(c.extras), 'extras tiene que ser una lista (puede ser [])');
  (c.extras ?? []).forEach((x, i) => need(isText(x.nombre) && isPrice(x.precio) && (x.efecto === '' || EFFECTS.includes(x.efecto)), `extras[${i}]: nombre, precio y efecto (${EFFECTS.join(', ')} o '')`));
  return errs;
}

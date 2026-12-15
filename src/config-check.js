import { ING_SVG, MODELS, EFFECTS } from './flavors.js';
import { DAY_KEYS } from './hours.js';

// Revisa config.js antes de levantar o construir el sitio (vite.config.js): devuelve la lista de problemas en castellano
const HEX = /^#[0-9a-f]{6}$/i;
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isPrice = (v) => Number.isFinite(v) && v >= 0;
const isUrl = (v) => /^https?:\/\/\S+$/.test(v);
const isTime = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v ?? '');
const isZone = (tz) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return isText(tz); } catch { return false; } };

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
  need(Array.isArray(c.apertura), 'apertura tiene que ser una lista (puede ser [])');
  (c.apertura ?? []).forEach((r, i) => {
    need(r.dias === 'todos' || (Array.isArray(r.dias) && r.dias.length > 0 && r.dias.every((d) => DAY_KEYS.includes(d))), `apertura[${i}].dias: 'todos' o lista de ${DAY_KEYS.join(', ')}`);
    need(isTime(r.abre) && isTime(r.cierra), `apertura[${i}]: abre y cierra en formato 'HH:MM' (ej. '11:00')`);
    need(r.meses === undefined || (Array.isArray(r.meses) && r.meses.length > 0 && r.meses.every((m) => Number.isInteger(m) && m >= 1 && m <= 12)), `apertura[${i}].meses: números del 1 al 12`);
  });
  need(isZone(c.zonaHoraria), 'zonaHoraria: una zona como \'America/Argentina/Buenos_Aires\'');
  const pe = c.pedido ?? {};
  need(typeof pe.retiro === 'string' && typeof pe.delivery === 'string' && (isText(pe.retiro) || isText(pe.delivery)), 'pedido: retiro y delivery son textos, y al menos uno no vacío');
  need(typeof pe.ubicacion === 'string', 'pedido.ubicacion tiene que ser un texto');
  need(Array.isArray(pe.pagos) && pe.pagos.length > 0 && pe.pagos.every(isText), 'pedido.pagos: lista de formas de pago');
  need(c.cartaCsv === '' || /^https:\/\/\S+$/.test(c.cartaCsv ?? ''), 'cartaCsv: la dirección https:// de la planilla publicada como CSV, o \'\'');
  need(/^[a-z0-9-]*$/.test(c.analytics?.goatcounter ?? '-'), 'analytics.goatcounter: el código del sitio (letras, números y guiones) o \'\'');
  need(/^([a-f0-9]{32})?$/i.test(c.analytics?.cloudflare ?? '-'), 'analytics.cloudflare: el token de 32 caracteres o \'\'');

  const t = c.textos ?? {};
  need(Array.isArray(t.marquesina) && t.marquesina.length > 0 && t.marquesina.every(isText), 'textos.marquesina: lista de frases');
  need(Array.isArray(t.armalo) && t.armalo.length === 3 && t.armalo.every((p) => p.length === 2 && p.every(isText)), 'textos.armalo: tienen que ser 3 pasos [\'título\', \'texto\']');
  need(['titulo', 'bajada', 'mouse', 'tactil'].every((k) => isText(t.carta?.[k])), 'textos.carta necesita titulo, bajada, mouse y tactil');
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

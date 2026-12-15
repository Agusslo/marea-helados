import config from './config.js';
import { money } from './render.js';

/**
 * Texto del pedido para WhatsApp: los helados, el total y los datos del paso final.
 * @param {{n: string, f: string, ex: string[], q: number, p: number}[]} cart
 * @param {{nombre?: string, entrega?: string, ubicacion?: string, hora?: string, pago?: string}} d lo que completó el cliente
 */
export function orderText(cart, d) {
  const total = cart.reduce((a, c) => a + c.p * c.q, 0);
  const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const lines = [
    config.saludoWhatsapp,
    ...cart.map((c) => `- ${c.q}x ${c.n} (${c.f}${c.ex.length ? ', ' + c.ex.join(', ') : ''})`),
    'Total: ' + money(total),
    '',
    'Nombre: ' + clean(d.nombre),
    'Entrega: ' + clean(d.entrega),
  ];
  if (d.entrega === config.pedido.delivery && clean(d.ubicacion)) lines.push('Ubicación: ' + clean(d.ubicacion));
  lines.push('Horario: ' + (clean(d.hora) || 'lo antes posible'), 'Pago: ' + clean(d.pago));
  return lines.join('\n');
}

export const whatsappUrl = (text) => `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(text)}`;

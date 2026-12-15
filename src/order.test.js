// node src/order.test.js — el mensaje de WhatsApp lleva el pedido y los datos del paso final
import assert from 'node:assert/strict';
import config from './config.js';
import { orderText } from './order.js';

const cart = [{ n: 'Dulce de leche', f: 'Cucurucho · 2 bochas', ex: ['Baño de chocolate'], q: 2, p: 5300 }];
const text = orderText(cart, { nombre: '  Agus\n', entrega: config.pedido.delivery, ubicacion: 'Bajada 12', hora: '', pago: 'Efectivo' });
assert.equal(text, `${config.saludoWhatsapp}
- 2x Dulce de leche (Cucurucho · 2 bochas, Baño de chocolate)
Total: $10.600

Nombre: Agus
Entrega: ${config.pedido.delivery}
Ubicación: Bajada 12
Horario: lo antes posible
Pago: Efectivo`);
// con retiro no va la ubicación aunque haya quedado escrita
assert.doesNotMatch(orderText(cart, { nombre: 'A', entrega: config.pedido.retiro, ubicacion: 'Bajada 12', hora: '17:30', pago: 'Transferencia' }), /Ubicación/);
console.log('order ok');

// node src/config-check.test.js — la config de Marea pasa y una rota avisa cada problema
import assert from 'node:assert/strict';
import config from './config.js';
import { checkConfig } from './config-check.js';

assert.deepEqual(checkConfig(config), []);

const broken = {
  ...config,
  demo: 'si',
  whatsapp: '+54 9 11 5555-0000',
  sabores: [{ ...config.sabores[0], colores: { ...config.sabores[0].colores, fondo: 'marron' }, ingredientes: ['dragon', 'hoja'] }],
  formatos: [{ nombre: 'Balde', precio: 100, modelo: 'balde' }],
  apertura: [{ dias: ['lunes'], abre: '9', cierra: '25:00', meses: [13] }],
  zonaHoraria: 'Mar del Plata',
  pedido: { ...config.pedido, retiro: '', delivery: '', pagos: [] },
  cartaCsv: 'docs.google.com/hoja',
  analytics: { goatcounter: 'https://marea.goatcounter.com', cloudflare: '123' },
};
const errs = checkConfig(broken).join('\n');
for (const bit of ['demo', 'whatsapp', 'colores.fondo', 'ingredientes', 'formatos[0]', 'apertura[0].dias', 'apertura[0]: abre', 'apertura[0].meses', 'zonaHoraria', 'pedido: retiro', 'pedido.pagos', 'cartaCsv', 'analytics.goatcounter', 'analytics.cloudflare']) assert.match(errs, new RegExp(bit.replace(/[[\].]/g, '\\$&')));
console.log('config-check ok');

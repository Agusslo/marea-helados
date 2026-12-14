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
};
const errs = checkConfig(broken).join('\n');
for (const bit of ['demo', 'whatsapp', 'colores.fondo', 'ingredientes', 'formatos[0]']) assert.match(errs, new RegExp(bit.replace(/[[\].]/g, '\\$&')));
console.log('config-check ok');

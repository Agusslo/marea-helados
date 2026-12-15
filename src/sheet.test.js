// node src/sheet.test.js — lectura de la planilla de sabores y precios
import assert from 'node:assert/strict';
import { parseCsv, readSheet } from './sheet.js';

assert.deepEqual(parseCsv('a,b\r\n"x, ""y""",2\r\n"línea\nnueva",3'), [['a', 'b'], ['x, "y"', '2'], ['línea\nnueva', '3']]);
const rows = readSheet('Precio,Sabor,Descripción\r\n$ 4.900,Dulce de Leche ,"Con nueces, nuevo"\r\n,Limón al agua,\r\n5200,Menta granizada,\r\n');
assert.deepEqual(rows.get('dulce de leche'), { precio: 4900, descripcion: 'Con nueces, nuevo' });
assert.deepEqual(rows.get('limon al agua'), { precio: null, descripcion: '' }); // sin precio: queda el de config.js
assert.equal(rows.get('menta granizada').precio, 5200);
assert.throws(() => readSheet('nombre,valor\nx,1'), /sabor/);
console.log('sheet ok');

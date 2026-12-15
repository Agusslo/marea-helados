// Sabores y precios desde una Google Sheet publicada como CSV (config.cartaCsv). Ver README.

/** CSV a filas (comillas, comas y saltos de línea dentro de las comillas, \r\n de Google). */
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

/** Para comparar nombres sin importar mayúsculas, tildes ni espacios de más. */
export const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Columnas `sabor` y `precio` (obligatorias) y `descripcion` (opcional), en cualquier orden.
 * @returns {Map<string, {precio: number|null, descripcion: string}>} por nombre normalizado
 */
export function readSheet(text) {
  const [head = [], ...rows] = parseCsv(text);
  const col = (name) => head.findIndex((h) => norm(h) === name);
  const iName = col('sabor'), iPrice = col('precio'), iDesc = col('descripcion');
  if (iName < 0 || iPrice < 0) throw new Error('la planilla necesita las columnas "sabor" y "precio"');
  const out = new Map();
  for (const r of rows) {
    const name = norm(r[iName] ?? '');
    if (!name) continue;
    const price = Number(String(r[iPrice] ?? '').replace(/\D/g, '')); // "$ 4.500" → 4500
    out.set(name, { precio: price > 0 ? price : null, descripcion: iDesc < 0 ? '' : (r[iDesc] ?? '').trim() });
  }
  return out;
}

export async function loadSheet(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`la planilla respondió ${res.status}`);
  return readSheet(await res.text());
}

// Bitácora de entradas de leads (sitio web, planilla de Meta, integraciones) en el Blob privado.
// Cada envío se guarda ANTES de procesarlo en crm/entradas/pendiente/<id>.json. Si el CRM lo guarda bien,
// pasa a crm/entradas/ok/<fecha>/<id>.json; si los datos no sirven, a crm/entradas/rechazado/<fecha>/<id>.json.
// Lo que quede en «pendiente» (la base estaba ocupada, Vercel cortó la función, etc.) se reintenta en el cron
// diario y en cada lead nuevo. Así ningún lead se pierde aunque los registros de Vercel duren solo 1 hora.
import { put, del, list, get } from '@vercel/blob';
import fs from 'node:fs/promises';
import path from 'node:path';
import { rid } from './_lib.js';

const LOCAL = process.env.CRM_LOCAL_DB; // desarrollo: carpeta junto al archivo local
const P = 'crm/entradas/';
const ruta = (estado, e) => estado === 'pendiente' ? `${P}pendiente/${e.id}.json` : `${P}${estado}/${e.t.slice(0, 10)}/${e.id}.json`;
const dirLocal = () => path.join(path.dirname(LOCAL), 'entradas');

async function escribir(p, e) {
  if (LOCAL) { const f = path.join(dirLocal(), p.slice(P.length)); await fs.mkdir(path.dirname(f), { recursive: true }); return fs.writeFile(f, JSON.stringify(e)); }
  return put(p, JSON.stringify(e), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
}
async function borrar(p) {
  if (LOCAL) return fs.rm(path.join(dirLocal(), p.slice(P.length)), { force: true });
  return del(p);
}

// Guarda la entrada tal como llegó. Nunca lanza error: si el Blob falla, el lead igual se intenta guardar.
export async function abrir({ fuente, datos, req }) {
  const h = req.headers || {};
  const e = {
    id: new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14) + '-' + rid(4), t: new Date().toISOString(), fuente,
    origin: String(h.origin || '').slice(0, 120), referer: String(h.referer || '').slice(0, 200), ua: String(h['user-agent'] || '').slice(0, 200),
    ip_pais: h['x-vercel-ip-country'] || '', ip_ciudad: decodeURIComponent(h['x-vercel-ip-city'] || ''), datos, intentos: 0,
  };
  try { await escribir(ruta('pendiente', e), e); e.abierta = true; } catch (err) { console.error('ENTRADA_NO_GUARDADA', err.message); }
  return e;
}

// estado: 'ok' (lead guardado) o 'rechazado' (datos inválidos). Si no se pudo guardar, se deja en pendiente.
export async function cerrar(e, estado, extra = {}) {
  const fin = { ...e, ...extra, estado, cerrada: new Date().toISOString() }; delete fin.abierta;
  try { await escribir(ruta(estado, fin), fin); if (e.abierta !== false) await borrar(ruta('pendiente', e)); }
  catch (err) { console.error('ENTRADA_NO_CERRADA', e.id, err.message); }
}
export async function marcarFallo(e, error) {
  const x = { ...e, intentos: (e.intentos || 0) + 1, ultimo_error: String(error).slice(0, 300), ultimo_intento: new Date().toISOString() }; delete x.abierta;
  try { await escribir(ruta('pendiente', x), x); } catch (err) { console.error('ENTRADA_NO_MARCADA', e.id, err.message); }
}

// Entradas que siguen pendientes (más antiguas que `edadMin` minutos, para no pisar una que se está procesando).
export async function pendientes(edadMin = 2) {
  const lim = Date.now() - edadMin * 60e3, out = [];
  if (LOCAL) {
    const d = path.join(dirLocal(), 'pendiente'); let fs_ = [];
    try { fs_ = await fs.readdir(d); } catch { return []; }
    for (const f of fs_) { const e = JSON.parse(await fs.readFile(path.join(d, f), 'utf8')); if (Date.parse(e.t) < lim) out.push(e); }
    return out;
  }
  let cursor;
  do {
    const r = await list({ prefix: P + 'pendiente/', cursor, limit: 100 }); cursor = r.cursor;
    for (const b of r.blobs) {
      if (Date.parse(b.uploadedAt) > lim) continue;
      try { const g = await get(b.pathname, { access: 'private', useCache: false }); if (g?.stream) out.push(await new Response(g.stream).json()); }
      catch (err) { console.error('ENTRADA_ILEGIBLE', b.pathname, err.message); }
    }
  } while (cursor && out.length < 200);
  return out;
}
export async function contarPendientes() {
  try {
    if (LOCAL) { try { return (await fs.readdir(path.join(dirLocal(), 'pendiente'))).length; } catch { return 0; } }
    const r = await list({ prefix: P + 'pendiente/', limit: 100 }); return r.blobs.length;
  } catch { return null; }
}

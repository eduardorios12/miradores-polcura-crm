// Base de datos del CRM: un documento JSON en Vercel Blob privado (crm/db.json) con caché por ETag
// y escritura condicional (ifMatch) para que dos cambios simultáneos no se pisen.
// En desarrollo, CRM_LOCAL_DB=/ruta/db.json guarda en un archivo local.
import { put, get, head, list } from '@vercel/blob';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { ETAPAS, ETAPA_N, CANALES, newId, rid, score, clean, normTel, normMail, today } from './_lib.js';
import { PROYECTO, SITIOS, PAGO, PROMO, LISTA_PRECIOS, PLANTILLAS, PB_PLANTILLAS, CAL, MOTIVOS } from './_proyecto.js';
import { ensure as ensureMkt } from './_marketing.js';

const PATH = 'crm/db.json';
const LOCAL = process.env.CRM_LOCAL_DB;
let cache = null, etag = null;

async function readRaw() {
  if (LOCAL) { try { return { d: JSON.parse(await fs.readFile(LOCAL, 'utf8')), e: 'local' }; } catch { return null; } }
  // El ETag sale de head() (el canónico, el mismo que compara put ifMatch). El de la respuesta de get()
  // puede venir alterado por la CDN (comprimido/débil) y hacía fallar siempre la escritura condicional.
  // Se lee head antes que el contenido: si alguien escribe entremedio, el put falla y se reintenta.
  let h;
  try { h = await head(PATH); }
  catch (e) { if (/not.?found|does not exist/i.test(e.name + e.message)) return null; throw e; }
  if (cache && etag === h.etag) return { d: structuredClone(cache), e: etag };
  const r = await get(PATH, { access: 'private', useCache: false });
  if (!r || !r.stream) return null;
  const d = await new Response(r.stream).json(); cache = d; etag = h.etag;
  return { d: structuredClone(d), e: etag };
}
async function writeRaw(d, e) {
  const s = JSON.stringify(d);
  if (LOCAL) { await fs.writeFile(LOCAL, s); return 'local'; }
  const r = await put(PATH, s, { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60, ...(e ? { ifMatch: e } : {}) });
  cache = JSON.parse(s); etag = r.etag; return r.etag;
}
export async function load() {
  const r = await readRaw();
  if (r) return upgrade(r.d);
  const d = await initDb(); await writeRaw(d); return d;
}
// Transacción: fn(db) modifica db y devuelve un resultado. Si alguien escribió entremedio, reintenta.
export async function tx(fn) {
  for (let i = 0; i < 6; i++) {
    const r = await readRaw();
    const d = r ? upgrade(r.d) : await initDb();
    const out = await fn(d);
    if (out && out.__nowrite) return out.value;
    d.meta.version = (d.meta.version || 0) + 1; d.meta.escrito = new Date().toISOString();
    try { await writeRaw(d, r ? r.e : null); return out; }
    catch (e) { if (/precondition|412|etag/i.test(e.name + e.message)) { await new Promise(s => setTimeout(s, 120 + Math.random() * 300)); continue; } throw e; }
  }
  throw new Error('La base está ocupada, intenta de nuevo');
}
export const NOWRITE = value => ({ __nowrite: true, value });
export async function backup() {
  if (LOCAL) return 'local';
  const r = await readRaw(); if (!r) return 'vacía';
  await put(`crm/respaldos/${today()}.json`, JSON.stringify(r.d), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
  return 'ok';
}

// ---------- estructura inicial: sitios, pago y plantillas vienen de _proyecto.js ----------
const PB_AUTOS = [
  { id: 'pb_d0', nombre: 'Manual · Lead nuevo: día 0, día 1 y día 4 hasta lograr contacto', activa: true, trigger: 'lead_nuevo', filtro: { canal: ['web', 'meta', 'instagram', 'messenger', 'portal', 'whatsapp', 'referido', 'email', 'evento', 'otro'] }, detener: true,
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'pb_hola' }, { espera: 0, accion: 'tarea', tipo: 'llamar', txt: 'Día 0: llamar hasta lograr contacto telefónico' },
      { espera: 1, accion: 'whatsapp', plantilla: 'pb_dia1' }, { espera: 1, accion: 'tarea', tipo: 'llamar', txt: 'Día 1: segundo intento de llamada' },
      { espera: 4, accion: 'whatsapp', plantilla: 'pb_dia4' }, { espera: 4, accion: 'tarea', tipo: 'llamar', txt: 'Día 4: último intento de llamada' }] },
  { id: 'pb_contacto', nombre: 'Manual · Contactado: brochure y cotización', activa: true, trigger: 'etapa', etapa: 'contactado', filtro: {}, detener: true,
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'pb_brochure' }, { espera: 0, accion: 'tarea', tipo: 'cotizar', txt: 'Enviar cotización con el financiamiento que pidió' }, ] },
  { id: 'pb_llamada', nombre: 'Manual · Recordatorio el día antes de una llamada agendada', activa: true, trigger: 'llamada_antes', dias: 1, filtro: {},
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'pb_rec_llamada' }] },
  { id: 'pb_agendada', nombre: 'Manual · Visita agendada: confirmar lugar y hora', activa: true, trigger: 'etapa', etapa: 'visita_agendada', filtro: {}, detener: true,
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'wa_confirmar' }] },
  { id: 'pb_vis3', nombre: 'Manual · Visita: recordatorio 3 días antes', activa: true, trigger: 'visita_antes', dias: 3, filtro: {}, pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'pb_vis3' }] },
  { id: 'pb_vis1', nombre: 'Manual · Visita: pedir confirmación el día antes', activa: true, trigger: 'visita_antes', dias: 1, filtro: {}, pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'pb_vis1' }] },
  { id: 'pb_vis0', nombre: 'Manual · Visita: el mismo día, voy saliendo', activa: true, trigger: 'visita_antes', dias: 0, filtro: {},
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'pb_vis0' }, { espera: 0, accion: 'tarea', tipo: 'llamar', txt: 'Llamar 5 minutos antes de la visita' }] },
  { id: 'pb_visito', nombre: 'Manual · Después de la visita: objeciones y reserva inmediata', activa: true, trigger: 'etapa', etapa: 'visito', filtro: {}, detener: true,
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'pb_postvisita' }, { espera: 0, accion: 'tarea', tipo: 'llamar', txt: 'Ofrecer la reserva inmediata del sitio que le gustó (manejar objeciones)' },
      { espera: 1, accion: 'tarea', tipo: 'cotizar', txt: 'Enviar la cotización del sitio elegido' }, { espera: 3, accion: 'whatsapp', plantilla: 'pb_seg_reserva' }] },
  { id: 'pb_reserva', nombre: 'Manual · Reserva: comprobante, pie y promesa en el mes, y pedir referidos', activa: true, trigger: 'etapa', etapa: 'reserva', filtro: {}, detener: true,
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'pb_reserva' }, { espera: 0, accion: 'tarea', tipo: 'otro', txt: 'Enviar el comprobante de reserva' },
      { espera: 3, accion: 'whatsapp', plantilla: 'pb_referido' }, { espera: 21, accion: 'tarea', tipo: 'llamar', txt: 'La reserva vence en una semana: coordinar pie y promesa o escritura' }] },
  { id: 'pb_inactivo', nombre: 'Manual · Sin respuesta en 7 días: seguimiento suave', activa: true, trigger: 'inactividad', dias: 7, etapas: ['nuevo', 'contactado'], filtro: {},
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'wa_seguimiento' }, { espera: 0, accion: 'tarea', tipo: 'llamar', txt: 'Seguimiento: intentar llamada' }] },
];
// Seguimientos automáticos (v2). Cada mensaje se omite si ya se hizo a mano o por otra vía (ver _auto.js).
const PB_AUTOS_2 = [
  { id: 'pb_brochure_seg', nombre: 'Brochure recibido hace 2 días y sin contacto: ¿pudiste verlo?', activa: true, trigger: 'brochure_enviado', dias: 2, etapas: ['nuevo', 'contactado'], filtro: {},
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'pb_vio_info' }] },
  { id: 'pb_tras_llamada', nombre: 'Llamada registrada: gracias y brochure si no lo tiene', activa: true, trigger: 'llamada_hecha', filtro: {},
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'pb_tras_llamada' }] },
  { id: 'pb_no_vino', nombre: 'Visita no realizada: reagendar al día siguiente', activa: true, trigger: 'visita_no_realizada', dias: 1, filtro: {},
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'pb_no_vino' }, { espera: 0, accion: 'tarea', tipo: 'llamar', txt: 'No vino a la visita: llamar y reagendar' }] },
  { id: 'pb_inactivo14', nombre: 'Sin respuesta en 14 días: último intento', activa: true, trigger: 'inactividad', dias: 14, etapas: ['nuevo', 'contactado'], filtro: {},
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'pb_ultimo' }] },
  { id: 'pb_inactivo30', nombre: 'Sin respuesta en 30 días: pasa a frío', activa: true, trigger: 'inactividad', dias: 30, etapas: ['nuevo', 'contactado'], filtro: {},
    pasos: [{ espera: 0, accion: 'frio' }] },
];
const A_COT_V1 = [{ espera: 3, accion: 'whatsapp', plantilla: 'wa_seg_cotizacion' }, { espera: 6, accion: 'tarea', tipo: 'llamar', txt: 'Llamar para cerrar la cotización' }];
const A_COT_V2 = [{ espera: 2, accion: 'whatsapp', plantilla: 'wa_seg_cotizacion', si: 'sin_respuesta' }, { espera: 5, accion: 'whatsapp', plantilla: 'pb_cot_vista', si: 'cot_vista' }, { espera: 6, accion: 'tarea', tipo: 'llamar', txt: 'Llamar para cerrar la cotización' }];
// Reglas anteriores que el manual reemplaza (se desactivan, no se borran).
const PB_REEMPLAZA = ['a_nuevo', 'a_inactivo', 'a_visita', 'a_visito'];
const AUTOS = [
  { id: 'a_asignar', nombre: 'Lead nuevo: asignar vendedor por turno', activa: true, trigger: 'lead_nuevo', filtro: {}, detener: false,
    pasos: [{ espera: 0, accion: 'asignar' }] },
  { id: 'a_nuevo', nombre: 'Lead digital: brochure por WhatsApp y correo', activa: true, trigger: 'lead_nuevo', filtro: { canal: ['web', 'meta', 'instagram', 'messenger', 'portal', 'referido', 'email', 'evento', 'otro'] }, detener: false,
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'wa_bienvenida' }, { espera: 0, accion: 'email', plantilla: 'em_bienvenida' }] },
  { id: 'a_inactivo', nombre: 'Sin respuesta en 3 días: seguimiento', activa: true, trigger: 'inactividad', dias: 3, etapas: ['nuevo', 'contactado'], filtro: {},
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'wa_seguimiento' }] },
  { id: 'a_visita', nombre: 'Recordatorio de visita (día antes)', activa: true, trigger: 'visita_antes', dias: 1, filtro: {},
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'wa_recordatorio' }] },
  { id: 'a_visito', nombre: 'Después de la visita: cotizar', activa: true, trigger: 'etapa', etapa: 'visito', filtro: {}, detener: true,
    pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'wa_postvisita' }, { espera: 1, accion: 'tarea', tipo: 'cotizar', txt: 'Preparar y enviar cotización' }] },
  { id: 'a_cot', nombre: 'Cotización: seguimiento a los 2 días y a los 5 si la abrió', activa: true, trigger: 'cotizacion_enviada', filtro: {}, detener: true, pasos: A_COT_V2 },
  { id: 'a_perdido', nombre: 'Perdido: reactivar a los 60 días', activa: true, trigger: 'etapa', etapa: 'perdido', filtro: {}, detener: true,
    pasos: [{ espera: 60, accion: 'whatsapp', plantilla: 'wa_reactivar' }] },
];
async function initDb() {
  const d = upgrade({});
  // Migra los leads del CRM anterior (un archivo por lead en leads/)
  if (!LOCAL && process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const blobs = []; let cursor;
      do { const r = await list({ prefix: 'leads/', limit: 1000, cursor }); blobs.push(...r.blobs); cursor = r.hasMore ? r.cursor : null; } while (cursor);
      for (let i = 0; i < blobs.length; i += 20) {
        const chunk = await Promise.all(blobs.slice(i, i + 20).map(b => get(b.pathname, { access: 'private', useCache: false }).then(r => r && new Response(r.stream).json()).catch(() => null)));
        chunk.filter(Boolean).forEach(l => d.leads.push(fixLead({ ...l, canal: l.canal || (l.origen?.utm_source === 'manual' ? 'otro' : 'web') })));
      }
      d.meta.migrados = d.leads.length;
    } catch (e) { console.error('MIGRACION', e.message); }
  }
  return d;
}
function upgrade(d) {
  d.meta = d.meta || { creado: new Date().toISOString(), version: 0 };
  d.users = d.users || []; d.leads = d.leads || []; d.quotes = d.quotes || []; d.log = d.log || [];
  d.seq = d.seq || { cot: 0 };
  const c = d.config = d.config || {};
  c.sitios = c.sitios || structuredClone(SITIOS);
  c.pago = { ...PAGO, ...(c.pago || {}) };
  c.plantillas = c.plantillas || structuredClone(PLANTILLAS);
  PLANTILLAS.forEach(p => { if (!c.plantillas.some(x => x.id === p.id)) c.plantillas.push(structuredClone(p)); });
  c.automatizaciones = c.automatizaciones || structuredClone(AUTOS);
  if (!c.playbook_v) {
    PB_PLANTILLAS.forEach(p => { if (!c.plantillas.some(x => x.id === p.id)) c.plantillas.push(structuredClone(p)); });
    c.automatizaciones.forEach(r => { if (PB_REEMPLAZA.includes(r.id)) r.activa = false; });
    PB_AUTOS.forEach(r => { if (!c.automatizaciones.some(x => x.id === r.id)) c.automatizaciones.push(structuredClone(r)); });
    c.playbook_v = 1;
  }
  if (c.playbook_v < 2) {
    // Plantillas nuevas, y a las existentes les agrega la versión sin brochure (sin tocar el texto que hayan editado).
    [...PLANTILLAS, ...PB_PLANTILLAS].forEach(p => {
      const x = c.plantillas.find(y => y.id === p.id);
      if (!x) c.plantillas.push(structuredClone(p));
      else { if (p.sinBrochure && !x.sinBrochure) x.sinBrochure = p.sinBrochure; if (p.grupo && !x.grupo) x.grupo = p.grupo; }
    });
    PB_AUTOS_2.forEach(r => { if (!c.automatizaciones.some(x => x.id === r.id)) c.automatizaciones.push(structuredClone(r)); });
    const cot = c.automatizaciones.find(r => r.id === 'a_cot');
    if (cot && JSON.stringify(cot.pasos) === JSON.stringify(A_COT_V1)) { cot.pasos = structuredClone(A_COT_V2); cot.nombre = 'Cotización: seguimiento a los 2 días y a los 5 si la abrió'; }
    // El «¿pudiste ver la información?» a los 2 días lo hace ahora pb_brochure_seg: se quita el «gracias» del mismo día.
    const ct = c.automatizaciones.find(r => r.id === 'pb_contacto');
    if (ct) { ct.pasos = ct.pasos.filter(p => !(p.plantilla === 'pb_gracias' && +p.espera === 2)); ct.nombre = ct.nombre.replace(' + cotización y gracias tras un día libre', ' y cotización'); }
    const per = c.automatizaciones.find(r => r.id === 'a_perdido'); if (per) per.activa = true;
    c.playbook_v = 2;
  }
  // Canal Messenger (pestaña Mensajes): las reglas guardadas que ya incluían Instagram lo suman una sola vez.
  if (!c.canal_messenger) {
    c.automatizaciones.forEach(r => { const f = r.filtro?.canal; if (f?.includes('instagram') && !f.includes('messenger')) f.push('messenger'); });
    c.canal_messenger = 1;
  }
  c.campanas = c.campanas || [];
  c.asignacion = c.asignacion || { roles: ['vendedor'], ultimo: '' };
  c.autor = { nombre: PROYECTO.autor.nombre, lema: PROYECTO.autor.lema, ...(c.autor || {}) }; if (!c.autor.instagram) c.autor.instagram = PROYECTO.autor.instagram;
  c.empresa = { email: PROYECTO.email, wa: PROYECTO.whatsapp, ejecutivo: PROYECTO.ejecutivo, ...(c.empresa || {}) };
  // Cambio de WhatsApp comercial: lo guardado con un número viejo pasa al actual (una sola vez por número).
  const waViejos = (PROYECTO.whatsappAnterior || []).map(n => String(n).replace(/\D/g, '')).filter(n => n && n !== PROYECTO.whatsapp.replace(/\D/g, ''));
  if (waViejos.length && c.wa_actual !== PROYECTO.whatsapp) {
    const esViejo = t => waViejos.includes(String(t || '').replace(/\D/g, ''));
    const enTexto = t => typeof t !== 'string' ? t : waViejos.reduce((s, n) => s
      .replace(new RegExp('\\+?' + n.slice(0, 2) + '[\\s.-]?' + n.slice(2, 3) + '[\\s.-]?' + n.slice(3, 7) + '[\\s.-]?' + n.slice(7), 'g'), m => m.startsWith('+') ? PROYECTO.whatsapp : PROYECTO.whatsapp.replace(/\D/g, ''))
      .replaceAll('wa.me/' + n, 'wa.me/' + PROYECTO.whatsapp.replace(/\D/g, '')), t);
    if (esViejo(c.empresa.wa)) c.empresa.wa = PROYECTO.whatsapp;
    d.users.forEach(u => { if (esViejo(u.telefono)) u.telefono = PROYECTO.whatsapp; });
    c.plantillas.forEach(p => ['texto', 'asunto', 'sinBrochure'].forEach(k => { if (p[k]) p[k] = enTexto(p[k]); }));
    d.quotes.forEach(q => { if (q.ejecutivo && esViejo(q.ejecutivo.wa)) q.ejecutivo.wa = PROYECTO.whatsapp; });
    c.wa_actual = PROYECTO.whatsapp;
  }
  // Lista de precios nueva: actualiza una sola vez los sitios guardados. Las cotizaciones ya hechas conservan su precio.
  if (c.precios_v !== LISTA_PRECIOS.version) {
    c.sitios.forEach(s => {
      const n = SITIOS.find(x => x.id === String(s.id)); if (!n) return;
      if (LISTA_PRECIOS.sitios.includes(n.id)) s.uf = n.uf;
      if (LISTA_PRECIOS.vendidos.includes(n.id)) s.estado = 'vendido';
    });
    const miles = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
    const viejo = new RegExp('UF\\s*' + miles(LISTA_PRECIOS.desdeAnterior).replace('.', '\\.?') + '(?!\\d)', 'g');
    c.plantillas.forEach(p => ['texto', 'asunto', 'sinBrochure'].forEach(k => { if (p[k]) p[k] = p[k].replace(viejo, 'UF ' + miles(PROMO.uf)); }));
    c.precios_v = LISTA_PRECIOS.version;
  }
  c.motivos = c.motivos || [...MOTIVOS];
  ensureMkt(d);
  return d;
}
export function fixLead(l) {
  l.notas = l.notas || []; l.historial = l.historial || []; l.tareas = l.tareas || []; l.cola = l.cola || []; l.hechas = l.hechas || {}; l.env = l.env || {};
  l.etapa = ETAPAS.includes(l.etapa) ? l.etapa : 'nuevo'; l.canal = l.canal || 'web'; l.etapa_t = l.etapa_t || { [l.etapa]: l.creado };
  if (l.responsable && !l.responsable_id) l.responsable_txt = l.responsable;
  return l;
}

// ---------- usuarios, roles y permisos ----------
export const ROLES = {
  admin: { n: 'Administrador', d: 'Todo, incluidos usuarios y configuración', p: ['*'] },
  dueno: { n: 'Dueño', d: 'Todo, incluidos usuarios y configuración', p: ['*'] },
  jefatura: { n: 'Jefatura', d: 'Todo el equipo: asigna, aprueba descuentos, reportes, automatizaciones, sitios y campañas', p: ['ver_todo', 'crear', 'editar', 'asignar', 'cotizar', 'aprobar', 'reportes', 'campanas', 'automatizaciones', 'plantillas', 'sitios', 'exportar', 'importar', 'eliminar'] },
  marketing: { n: 'Marketing', d: 'Ve todos los leads, gestiona campañas, plantillas y automatizaciones, importa y mide', p: ['ver_todo', 'crear', 'reportes', 'campanas', 'automatizaciones', 'plantillas', 'exportar', 'importar'] },
  ventas: { n: 'Supervisor de ventas', d: 'Ve todo el pipeline, asigna leads, cotiza y mide al equipo', p: ['ver_todo', 'crear', 'editar', 'asignar', 'cotizar', 'reportes', 'exportar', 'importar', 'plantillas'] },
  vendedor: { n: 'Vendedor', d: 'Solo sus leads: contacta, agenda, cotiza y registra actividades', p: ['crear', 'editar', 'cotizar'] },
};
export const can = (u, p) => !!u && (ROLES[u.rol]?.p.includes('*') || ROLES[u.rol]?.p.includes(p));
export const perms = u => { const all = ['ver_todo', 'crear', 'editar', 'asignar', 'cotizar', 'aprobar', 'reportes', 'campanas', 'automatizaciones', 'plantillas', 'sitios', 'exportar', 'importar', 'eliminar', 'usuarios', 'config']; return all.filter(p => can(u, p)); };
export const canSee = (u, l) => can(u, 'ver_todo') || l.responsable_id === u.id;
export const canEdit = (u, l) => can(u, 'editar') && (can(u, 'ver_todo') || l.responsable_id === u.id);
export const pubUser = u => ({ id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, activo: u.activo !== false, telefono: u.telefono || '', creado: u.creado, ultimo: u.ultimo || '' });

export function hashPw(pw, salt = rid(16)) { return { salt, hash: crypto.scryptSync(String(pw), salt, 32).toString('hex') }; }
export function checkPw(u, pw) {
  if (!u?.hash || typeof pw !== 'string') return false;
  const a = Buffer.from(crypto.scryptSync(pw, u.salt, 32).toString('hex')), b = Buffer.from(u.hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export function checkMaster(p) {
  const want = process.env.CRM_PASSWORD || ''; if (!want || typeof p !== 'string') return false;
  const a = crypto.createHash('sha256').update(p).digest(), b = crypto.createHash('sha256').update(want).digest();
  return crypto.timingSafeEqual(a, b);
}
const SECRET = () => process.env.CRM_SECRET || process.env.CRM_PASSWORD || 'dev-secret';
const sign = v => crypto.createHmac('sha256', SECRET()).update(v).digest('hex');
export function sessionCookie(u) {
  const v = u.id + '.' + (Date.now() + 30 * 864e5) + '.' + (u.sv || 0); const s = v + '.' + sign(v);
  return `crm_ses=${s}; Path=/; HttpOnly; ${LOCAL ? '' : 'Secure; '}SameSite=Lax; Max-Age=${30 * 86400}`;
}
export const LOGOUT = `crm_ses=; Path=/; HttpOnly; ${LOCAL ? '' : 'Secure; '}SameSite=Lax; Max-Age=0`;
export function sessionUser(req, db) {
  const m = /(?:^|;\s*)crm_ses=([a-z0-9_-]+)\.(\d+)\.(\d+)\.([a-f0-9]{64})/i.exec(req.headers.cookie || '');
  if (!m || Number(m[2]) < Date.now()) return null;
  const a = Buffer.from(sign(`${m[1]}.${m[2]}.${m[3]}`)), b = Buffer.from(m[4]);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const u = db.users.find(x => x.id === m[1]);
  return u && u.activo !== false && String(u.sv || 0) === m[3] ? u : null;
}

// ---------- leads ----------
export function hist(l, tipo, txt, autor) { l.historial.push({ t: new Date().toISOString(), tipo, txt: clean(txt, 500), ...(autor ? { autor } : {}) }); }
export function setEtapa(l, e, autor) {
  if (!ETAPAS.includes(e) || l.etapa === e) return false;
  hist(l, 'etapa', `Etapa: ${ETAPA_N[l.etapa]} → ${ETAPA_N[e]}`, autor);
  l.etapa = e; l.etapa_t = l.etapa_t || {}; if (!l.etapa_t[e]) l.etapa_t[e] = new Date().toISOString();
  return true;
}
export function findDup(db, tel, mail) {
  return db.leads.find(l => (tel && l.telefono === tel) || (mail && l.email && l.email === mail));
}
// Crea un lead o, si ya existe por teléfono o email, suma el nuevo contacto a su ficha. Devuelve { lead, nuevo }.
export function upsertLead(db, d, { canal = 'otro', autor, txt } = {}) {
  const now = new Date().toISOString();
  const tel = normTel(d.telefono), mail = normMail(d.email);
  const dup = findDup(db, tel, mail);
  if (dup) {
    fixLead(dup);
    if (!dup.telefono && tel) dup.telefono = tel; if (!dup.email && mail) dup.email = mail;
    if (!dup.nombre && d.nombre) dup.nombre = clean(d.nombre, 80);
    if (!dup.rut && d.rut) dup.rut = clean(d.rut, 14); if (!dup.comuna && d.comuna) dup.comuna = clean(d.comuna, 40);
    CAL.forEach(k => { if (d[k]) dup[k] = clean(d[k], 40); });
    if (d.respuestas) dup.respuestas = { ...(dup.respuestas || {}), ...d.respuestas };
    Object.assign(dup, score(dup));
    dup.reingresos = (dup.reingresos || 0) + 1; dup.ultimo_ingreso = now;
    const canales = new Set([dup.canal, ...(dup.canales || []), canal]); dup.canales = [...canales].filter(Boolean);
    hist(dup, 'reingreso', `Volvió a contactar por ${CANALES[canal] || canal}`, autor);
    if (['perdido'].includes(dup.etapa)) setEtapa(dup, 'contactado', 'Sistema');
    if (dup.responsable_id) dup.tareas.push({ id: rid(4), tipo: 'llamar', txt: `Volvió a consultar por ${CANALES[canal] || canal}: contactar`, fecha: today(), asignado: dup.responsable_id, creado: now, auto: true });
    return { lead: dup, nuevo: false };
  }
  const l = fixLead({
    id: newId(), creado: now, etapa: 'nuevo', canal, canales: [canal],
    nombre: clean(d.nombre, 80), telefono: tel, email: mail, rut: clean(d.rut, 14), comuna: clean(d.comuna, 40),
    ...Object.fromEntries(CAL.map(k => [k, clean(d[k], 40)])),
    respuestas: d.respuestas || undefined, mensaje: clean(d.mensaje, 1000) || undefined,
    origen: d.origen || {}, campana: clean(d.campana || d.origen?.utm_campaign, 80),
    responsable_id: d.responsable_id || '', ip_pais: d.ip_pais, ip_ciudad: d.ip_ciudad, acepta: d.acepta, pagina: d.pagina,
    visita_fecha: '', visita_hora: '', sitio: '', notas: [], historial: [], tareas: [],
  });
  Object.assign(l, score(l));
  hist(l, 'creado', txt || `Ingresó por ${CANALES[canal] || canal}`, autor);
  db.leads.unshift(l);
  return { lead: l, nuevo: true };
}
export function userName(db, id) { return db.users.find(u => u.id === id)?.nombre || ''; }
// Último contacto real (no automático) con el lead.
export function lastTouch(l) {
  const h = (l.historial || []).filter(x => ['nota', 'actividad', 'whatsapp', 'whatsapp_in', 'email', 'llamada', 'etapa', 'reingreso', 'creado', 'visita'].includes(x.tipo) && !x.auto);
  return h.length ? h[h.length - 1].t : l.creado;
}

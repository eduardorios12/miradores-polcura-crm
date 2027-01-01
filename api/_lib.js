// Utilidades compartidas: calificación, etiquetas, envíos (Sheets, Chat, correo, WhatsApp) y helpers HTTP.
import crypto from 'node:crypto';
import { PROYECTO, PANTALLA, PTS, BONO, LABEL } from './_proyecto.js';

export const ETAPAS = ['nuevo', 'contactado', 'visita_agendada', 'visito', 'negociacion', 'reserva', 'vendido', 'perdido'];
export const ETAPA_N = { nuevo: 'Nuevo', contactado: 'Contactado', visita_agendada: 'Visita agendada', visito: 'Visitó', negociacion: 'Negociación', reserva: 'Reserva / promesa', vendido: 'Vendido', perdido: 'Perdido' };
export const CANALES = { web: 'Formulario web', meta: 'Formulario Meta', whatsapp: 'WhatsApp', telefono: 'Teléfono', presencial: 'Presencial', referido: 'Referido', portal: 'Portal inmobiliario', instagram: 'Instagram', messenger: 'Messenger', email: 'Correo', evento: 'Evento / feria', otro: 'Otro' };
export const BASE = () => process.env.PUBLIC_URL || PROYECTO.url;

export function newId(p = '') {
  const d = new Date(); const z = n => String(n).padStart(2, '0');
  return `${p}${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${crypto.randomBytes(4).toString('hex')}`;
}
// Brochure personal (api/brochure.js): link firmado por lead, para WhatsApp, correo y plantillas.
export const brochureKey = id => crypto.createHmac('sha256', process.env.CRM_SECRET || process.env.CRM_PASSWORD || 'crm').update('br:' + id).digest('hex').slice(0, 16);
export const brochureUrl = l => (l && l.id && l.id !== 'sin-guardar' ? `${BASE()}/api/brochure?id=${l.id}&k=${brochureKey(l.id)}` : BASE() + PROYECTO.brochure);
export const rid = (n = 6) => crypto.randomBytes(n).toString('hex');

// ---------- calificación (puntajes y etiquetas en _proyecto.js) ----------
export function score(l) {
  const s = Math.min(100, Object.keys(PTS).reduce((t, k) => t + (PTS[k][l[k]] || 0), 0) + Object.keys(BONO).reduce((t, k) => t + (BONO[k][l[k]] || 0), 0));
  return { puntaje: s, temperatura: s >= 70 ? 'caliente' : s >= 45 ? 'tibio' : 'frio' };
}
export { LABEL };
export const lbl = (k, v) => (LABEL[k] && LABEL[k][v]) || v || '';

// ---------- normalización ----------
export function normTel(v) {
  let d = String(v ?? '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('56')) d = d.slice(2);
  if (d.length === 8) d = '9' + d; // número sin el 9 inicial
  return d.length === 9 ? '+56' + d : '+' + (String(v).replace(/\D/g, ''));
}
export const normMail = v => String(v ?? '').trim().toLowerCase().slice(0, 120);
export const clean = (v, n = 200) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
export const today = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); // fecha en Chile (aprox. UTC-3)
export const addDays = (iso, n) => { const d = new Date((iso || today()) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + Number(n || 0)); return d.toISOString().slice(0, 10); };

export function resumen(l) {
  return `${l.nombre} · ${l.telefono} · ${l.email}\nCanal: ${CANALES[l.canal] || l.canal || '—'}\nUso: ${lbl('uso', l.uso)} · Plazo: ${lbl('plazo', l.plazo)}\nPago: ${lbl('pago', l.pago)} · Presupuesto: ${lbl('presupuesto', l.presupuesto)}\nVisita: ${lbl('visita', l.visita)} · Puntaje ${l.puntaje} (${l.temperatura})`;
}

// ---------- envíos (cada uno se activa solo si su variable de entorno existe) ----------
const withTimeout = (p, ms = 8000) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);
const post = (url, body, headers = {}) => withTimeout(fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }));

export const INTEG = () => {
  const e = process.env;
  return {
    almacenamiento: !!(e.BLOB_READ_WRITE_TOKEN || e.CRM_LOCAL_DB), sheets: !!e.GOOGLE_SHEETS_WEBHOOK_URL, chat: !!e.GOOGLE_CHAT_WEBHOOK_URL,
    email: !!e.RESEND_API_KEY, whatsapp: !!(e.WHATSAPP_TOKEN && e.WHATSAPP_PHONE_NUMBER_ID), meta_leads: !!e.META_PAGE_TOKEN, ingest: !!e.INGEST_KEY, mensajes: !!e.ZERNIO_API_KEY,
  };
};

export async function toSheets(l) {
  const url = process.env.GOOGLE_SHEETS_WEBHOOK_URL; if (!url) return 'off';
  await post(url, {
    id: l.id, fecha: l.creado, nombre: l.nombre, telefono: l.telefono, email: l.email,
    uso: lbl('uso', l.uso), plazo: lbl('plazo', l.plazo), pago: lbl('pago', l.pago), presupuesto: lbl('presupuesto', l.presupuesto),
    visita: lbl('visita', l.visita), puntaje: l.puntaje, temperatura: l.temperatura, etapa: l.etapa, canal: CANALES[l.canal] || l.canal,
    ...Object.fromEntries(Object.keys(PANTALLA.preguntas || {}).map(k => [k, lbl(k, l[k])])), rut: l.rut || '', comuna: l.comuna || '',
    secret: process.env.GOOGLE_SHEETS_SECRET || '',
    utm_source: l.origen?.utm_source || '', utm_campaign: l.origen?.utm_campaign || '', utm_content: l.origen?.utm_content || '',
  });
  return 'ok';
}
export async function toChat(text) {
  const url = process.env.GOOGLE_CHAT_WEBHOOK_URL; if (!url) return 'off';
  await post(url, { text }); return 'ok';
}
export function chatLead(l) {
  const ico = { caliente: '🔥', tibio: '🌤️', frio: '❄️' }[l.temperatura] || '';
  return `${ico} *Nuevo lead ${PROYECTO.corto}* (${l.temperatura}) · ${CANALES[l.canal] || l.canal}\n${resumen(l)}\nWhatsApp: https://wa.me/${String(l.telefono).replace(/\D/g, '')}\nCRM: ${BASE()}/crm#${l.id}`;
}
// Correo con Resend. `to` puede ser string o lista.
export async function sendEmail({ to, subject, text, html, replyTo }) {
  const key = process.env.RESEND_API_KEY; if (!key) return 'off';
  const r = await post('https://api.resend.com/emails', {
    from: process.env.EMAIL_FROM || `${PROYECTO.nombre} <onboarding@resend.dev>`, to: Array.isArray(to) ? to : String(to).split(','),
    subject, text, html, reply_to: replyTo || process.env.EMAIL_REPLY_TO || PROYECTO.email,
  }, { Authorization: 'Bearer ' + key });
  if (!r.ok) throw new Error('Resend: ' + (await r.text()).slice(0, 200));
  return 'ok';
}
// WhatsApp Business (Meta Cloud API): plantilla aprobada. `doc` agrega un PDF en el encabezado.
export async function sendWhatsAppTemplate(tel, { template, lang, params = [], doc }) {
  const token = process.env.WHATSAPP_TOKEN, phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID; if (!token || !phoneId) return 'off';
  const components = [];
  if (doc) components.push({ type: 'header', parameters: [{ type: 'document', document: { link: doc.link, filename: doc.filename } }] });
  if (params.length) components.push({ type: 'body', parameters: params.map(t => ({ type: 'text', text: String(t || '-') })) });
  const r = await post(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    messaging_product: 'whatsapp', to: String(tel).replace(/\D/g, ''), type: 'template',
    template: { name: template, language: { code: lang || process.env.WHATSAPP_TEMPLATE_LANG || 'es' }, components },
  }, { Authorization: 'Bearer ' + token });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('WhatsApp API: ' + JSON.stringify(j.error || j).slice(0, 300));
  return 'ok';
}
// Texto libre por WhatsApp: solo permitido dentro de las 24 h desde el último mensaje del cliente.
export async function sendWhatsAppText(tel, text) {
  const token = process.env.WHATSAPP_TOKEN, phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID; if (!token || !phoneId) return 'off';
  const r = await post(`https://graph.facebook.com/v21.0/${phoneId}/messages`, { messaging_product: 'whatsapp', to: String(tel).replace(/\D/g, ''), type: 'text', text: { body: text } }, { Authorization: 'Bearer ' + token });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('WhatsApp API: ' + JSON.stringify(j.error || j).slice(0, 300));
  return 'ok';
}
export async function sendBrochure(l) {
  return sendWhatsAppTemplate(l.telefono, {
    template: process.env.WHATSAPP_TEMPLATE || PROYECTO.plantillaWhatsApp, params: [(l.nombre || '').split(' ')[0] || 'hola'],
    doc: { link: process.env.BROCHURE_URL || (PROYECTO.brochurePdf ? BASE() + PROYECTO.brochurePdf : brochureUrl(l)), filename: `${PROYECTO.archivo}-${((l.nombre || '').split(' ')[0] || 'brochure').normalize('NFD').replace(/[^\w-]/g, '')}.pdf` },
  });
}

// ---------- HTTP ----------
export function json(res, code, body, headers = {}) {
  res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));
  res.end(JSON.stringify(body));
}
export async function body(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  if (Buffer.isBuffer(req.body)) { try { return JSON.parse(req.body.toString('utf8') || '{}'); } catch { return {}; } }
  const raw = await rawBody(req);
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
}
// Cuerpo sin procesar (para verificar firmas). No tocar req.body antes: el getter de Vercel consume el stream.
export async function rawBody(req) {
  const chunks = []; for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}
// ---------- UF del día ----------
// Fuente: API de la CMF si existe CMF_API_KEY (api.cmfchile.cl); si no, mindicador.cl (publica el valor oficial).
// Devuelve { valor, fecha: 'aaaa-mm-dd', fuente } o null si no hay red. Se guarda en memoria 3 horas.
let ufMem = null;
export async function ufHoy() {
  if (ufMem && Date.now() - ufMem.t < 3 * 36e5) return ufMem.v;
  const key = process.env.CMF_API_KEY;
  try {
    let v = null;
    if (key) {
      const r = await withTimeout(fetch(`https://api.cmfchile.cl/api-sbifv3/recursos_api/uf?apikey=${encodeURIComponent(key)}&formato=json`), 5000);
      const j = await r.json(); const u = (j.UFs || [])[0];
      if (u) v = { valor: +String(u.Valor).replace(/\./g, '').replace(',', '.'), fecha: u.Fecha, fuente: 'CMF' };
    } else {
      const r = await withTimeout(fetch('https://mindicador.cl/api/uf'), 5000);
      const j = await r.json(); const u = (j.serie || [])[0];
      if (u) v = { valor: +u.valor, fecha: String(u.fecha).slice(0, 10), fuente: 'mindicador.cl (CMF / Banco Central)' };
    }
    if (v && v.valor > 1000) { ufMem = { t: Date.now(), v }; return v; }
  } catch (e) { console.error('UF', e.message); }
  return null;
}
// Pone la UF del día en las condiciones de pago (si ufAuto). Devuelve true si cambió algo.
export function aplicarUf(db, u) {
  const P = db.config.pago; if (!u || P.ufAuto === false) return false;
  if (P.uf === u.valor && P.uf_fecha === u.fecha) return false;
  P.uf = u.valor; P.uf_fecha = u.fecha; P.uf_fuente = u.fuente; return true;
}
export const qp = (req, k) => (req.query && req.query[k]) ?? new URL(req.url, 'http://x').searchParams.get(k);

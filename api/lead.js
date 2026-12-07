// POST /api/lead: formulario de la landing (canal web).
// POST /api/lead?fuente=externo con cabecera x-api-key = INGEST_KEY: entrada genérica para Zapier, Make, portales, etc.
//   Cuerpo: { nombre, telefono, email, canal?, campana?, mensaje?, respuestas?: { pregunta: respuesta }, utm_source?, ... }
//   La planilla de Meta (docs/apps-script-meta-a-crm.js) usa esta entrada con canal 'meta'.
import crypto from 'node:crypto';
import { json, body, clean, qp, LABEL, CANALES, toSheets, toChat, chatLead, sendEmail, resumen, normTel, brochureUrl } from './_lib.js';
import { upsertLead } from './_db.js';
import { fire, runFx, applyFxLog } from './_auto.js';
import { tx, load } from './_db.js';
import { abrir, cerrar, marcarFallo, pendientes } from './_entradas.js';
import { CAL, mapearRespuestas } from './_proyecto.js';
import { pushLead } from './_push.js';

const pick = (k, v) => (LABEL[k] && Object.prototype.hasOwnProperty.call(LABEL[k], v) ? v : '');

// CORS: /api/lead es una entrada pública (no usa cookies), así que cualquier sitio puede mandar el formulario y
// leer la respuesta. El sitio .cl la lee para reintentar si el CRM no confirma que guardó el lead.
function cors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-api-key');
  res.setHeader('Access-Control-Max-Age', '86400');
}

export default async function handler(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method === 'GET' && qp(req, 'ping') === '1') return json(res, 200, { ok: true, ping: true }); // diagnóstico: el CRM responde
  if (req.method !== 'POST') return json(res, 405, { ok: false });
  const d = await body(req);
  const externo = qp(req, 'fuente') === 'externo';
  let viaPlanilla = false;
  if (externo) {
    // Vale INGEST_KEY (Vercel) o la clave de la planilla que genera el CRM (Configuración › Integraciones).
    const got = String(req.headers['x-api-key'] || qp(req, 'key') || '').trim();
    const same = (a, b) => !!a && !!b && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
    if (!same(got, String(process.env.INGEST_KEY || '').trim())) {
      const db = await load();
      if (!same(got, db.secretos?.planilla || '')) return json(res, 401, { ok: false, error: 'clave' });
      viaPlanilla = true;
    }
    if (qp(req, 'probar') === '1') return json(res, 200, { ok: true, prueba: true });
  } else if (d.empresa) return json(res, 200, { ok: true }); // trampa anti-bots

  // 1) Se guarda la entrada tal como llegó, antes de todo. 2) Se procesa. 3) Se cierra como ok o rechazada.
  // Si el guardado falla, la entrada queda pendiente y se reintenta sola; el que envía recibe 503 para reintentar también.
  const ent = await abrir({ fuente: externo ? (viaPlanilla ? 'planilla' : 'externo') : 'web', datos: { d, externo, viaPlanilla }, req });
  const r = await procesar(d, { externo, viaPlanilla, pais: ent.ip_pais, ciudad: ent.ip_ciudad });
  if (r.status === 400) await cerrar(ent, 'rechazado', { error: r.body.error });
  else if (r.guardado) await cerrar(ent, 'ok', { lead_id: r.body.id, nuevo: r.body.nuevo });
  else await marcarFallo(ent, r.error);
  // Aprovecha el viaje para reintentar entradas que hayan quedado pendientes (máx. 5, sin demorar mucho la respuesta).
  if (r.guardado) await reintentarPendientes(5).catch(e => console.error('REINTENTO', e.message));
  return json(res, r.status, r.body);
}

// Procesa un lead (del sitio o externo). Devuelve { status, body, guardado, error }. No lanza errores.
export async function procesar(d, { externo, viaPlanilla, pais = '', ciudad = '', reintento = false }) {
  const canal = externo ? (CANALES[d.canal] ? d.canal : 'otro') : 'web';
  // Respuestas en texto libre (planilla de Meta, Zapier…): las que se reconocen pasan a las claves con puntaje.
  // El formulario del sitio .cl también manda respuestas (qué busca, qué quiere recibir); máximo 6 desde la web.
  let resp = d.respuestas && typeof d.respuestas === 'object' ? Object.fromEntries(Object.entries(d.respuestas).slice(0, externo ? 20 : 6).map(([k, v]) => [clean(k, 60), clean(v, 300)]).filter(([k, v]) => k && v)) : undefined;
  if (resp) { const m = mapearRespuestas(resp); CAL.forEach(k => { if (!d[k] && m.claves[k]) d[k] = m.claves[k]; }); resp = Object.keys(m.resto).length ? m.resto : undefined; }
  const data = {
    nombre: clean(d.nombre || [d.first_name, d.last_name].filter(Boolean).join(' ') || d.full_name, 80), telefono: d.telefono || d.phone || d.phone_number, email: d.email,
    ...Object.fromEntries(CAL.map(k => [k, pick(k, d[k])])), mensaje: d.mensaje, campana: d.campana,
    respuestas: resp, rut: clean(d.rut, 14), comuna: clean(d.comuna, 40),
    acepta: !!d.acepta, pagina: clean(d.pagina, 80),
    origen: Object.fromEntries(Object.entries(d.origen || (externo ? { utm_source: d.utm_source || canal, utm_campaign: d.utm_campaign || d.campana } : {})).slice(0, 12).map(([k, v]) => [clean(k, 30), clean(v, 300)])),
    ip_pais: pais, ip_ciudad: ciudad,
  };
  // Web: basta un teléfono con 8 dígitos o más (celular, fijo o extranjero) o un email válido. El sitio .cl pide
  // nombre y teléfono de al menos 8 dígitos: el CRM no puede ser más exigente que el sitio o el lead se pierde.
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email || ''), telOk = String(data.telefono || '').replace(/\D/g, '').length >= 8;
  if (!emailOk) data.email = '';
  if (!data.nombre) data.nombre = telOk ? 'Sin nombre ' + String(data.telefono).replace(/\D/g, '').slice(-4) : (data.email || '');
  if (!data.nombre || (!telOk && !emailOk)) return { status: 400, body: { ok: false, error: externo ? 'Falta teléfono o email' : 'datos' } };

  let lead, nuevo = false, fx = [];
  try {
    const r = await tx(db => {
      fx = [];
      const r = upsertLead(db, data, { canal, txt: externo ? `Ingresó por ${CANALES[canal]} (integración)` : 'Ingresó por el formulario del sitio web' + (reintento ? ' (recuperado por reintento automático)' : '') });
      if (r.nuevo) fx = fire(db, r.lead, 'lead_nuevo');
      const ahora = new Date().toISOString();
      if (viaPlanilla) db.meta.planilla_ultimo = ahora;
      if (canal === 'web') db.meta.web_ultimo = ahora;
      return r;
    });
    lead = r.lead; nuevo = r.nuevo;
  } catch (e) {
    console.error('LEAD_NO_GUARDADO', e.message, JSON.stringify(data));
    return { status: 503, guardado: false, error: e.message, body: { ok: false, guardado: false, error: 'El CRM no pudo guardar el lead; se reintentará solo.' } };
  }

  const avisos = {};
  const tareas = [
    toSheets(lead).then(v => (avisos.sheets = v)),
    toChat(chatLead(lead)).then(v => (avisos.chat = v)),
    nuevo ? pushLead(lead).then(v => (avisos.push = v)) : Promise.resolve((avisos.push = 'no')),
    process.env.NOTIFY_EMAIL ? sendEmail({ to: process.env.NOTIFY_EMAIL, subject: `${nuevo ? 'Nuevo lead' : 'Lead que vuelve'} (${lead.temperatura}) · ${lead.nombre}`, text: resumen(lead) }).then(v => (avisos.email = v)) : Promise.resolve((avisos.email = 'off')),
  ];
  await Promise.allSettled(tareas);
  const logs = fx.length ? await runFx(fx).catch(e => { console.error('FX', e.message); return []; }) : [];
  if (logs.length) await tx(db => { applyFxLog(db, logs); return true; }).catch(() => {});
  console.log('LEAD', lead.id, canal, nuevo ? 'nuevo' : 'existente', lead.temperatura, JSON.stringify(avisos));
  return { status: 200, guardado: true, body: { ok: true, id: lead.id, guardado: true, nuevo, temperatura: lead.temperatura, brochure: brochureUrl(lead), whatsapp_enviado: logs.some(x => x.tipo === 'whatsapp') } };
}

// Reintenta las entradas pendientes (las que no se alcanzaron a guardar). Lo llama el cron diario y cada lead nuevo.
export async function reintentarPendientes(max = 50) {
  const lista = (await pendientes()).slice(0, max); let recuperados = 0, fallan = 0;
  for (const e of lista) {
    const { d, externo, viaPlanilla } = e.datos || {};
    if (!d) { await cerrar(e, 'rechazado', { error: 'sin datos' }); continue; }
    const r = await procesar(structuredClone(d), { externo, viaPlanilla, pais: e.ip_pais, ciudad: e.ip_ciudad, reintento: true });
    if (r.status === 400) await cerrar(e, 'rechazado', { error: r.body.error });
    else if (r.guardado) { await cerrar(e, 'ok', { lead_id: r.body.id, nuevo: r.body.nuevo, recuperado: true }); recuperados++; }
    else { await marcarFallo(e, r.error); fallan++; }
  }
  if (lista.length) console.log('REINTENTO', JSON.stringify({ revisadas: lista.length, recuperados, fallan }));
  return { revisadas: lista.length, recuperados, fallan };
}

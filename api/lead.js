// POST /api/lead: formulario de la landing (canal web).
// POST /api/lead?fuente=externo con cabecera x-api-key = INGEST_KEY: entrada genérica para Zapier, Make, portales, etc.
//   Cuerpo: { nombre, telefono, email, canal?, campana?, mensaje?, respuestas?: { pregunta: respuesta }, utm_source?, ... }
//   La planilla de Meta (docs/apps-script-meta-a-crm.js) usa esta entrada con canal 'meta'.
import crypto from 'node:crypto';
import { json, body, clean, qp, LABEL, CANALES, toSheets, toChat, chatLead, sendEmail, resumen, normTel, brochureUrl } from './_lib.js';
import { upsertLead } from './_db.js';
import { fire, runFx, applyFxLog } from './_auto.js';
import { tx, load } from './_db.js';
import { CAL, mapearRespuestas } from './_proyecto.js';
import { pushLead } from './_push.js';

const pick = (k, v) => (LABEL[k] && Object.prototype.hasOwnProperty.call(LABEL[k], v) ? v : '');

// Sitio en otro hosting (ej. un .cl): CORS_ORIGINS="https://www.misitio.cl,https://misitio.cl" en Vercel permite que su
// formulario mande los leads directo aquí. Sin la variable, solo se aceptan formularios del mismo dominio del CRM.
function cors(req, res) {
  const o = req.headers.origin || '', ok = (process.env.CORS_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean);
  if (o && ok.includes(o)) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); }
}

export default async function handler(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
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
    ip_pais: req.headers['x-vercel-ip-country'] || '', ip_ciudad: decodeURIComponent(req.headers['x-vercel-ip-city'] || ''),
  };
  // Web: basta un celular válido o un email válido (en el sitio .cl el correo es opcional). Un email mal escrito se descarta.
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email || ''), celOk = /^\+569\d{8}$/.test(normTel(data.telefono));
  if (!externo && !emailOk) data.email = '';
  if (data.nombre.length < 2 || (!externo && !celOk && !emailOk)) return json(res, 400, { ok: false, error: 'datos' });
  if (externo && !normTel(data.telefono) && !data.email) return json(res, 400, { ok: false, error: 'Falta teléfono o email' });

  let lead, nuevo = false, guardado = false, fx = [];
  try {
    const r = await tx(db => { fx = []; const r = upsertLead(db, data, { canal, txt: externo ? `Ingresó por ${CANALES[canal]} (integración)` : 'Ingresó por el formulario del sitio web' }); if (r.nuevo) fx = fire(db, r.lead, 'lead_nuevo'); if (viaPlanilla) db.meta.planilla_ultimo = new Date().toISOString(); return r; });
    lead = r.lead; nuevo = r.nuevo; guardado = true;
  } catch (e) { console.error('LEAD_NO_GUARDADO', e.message, JSON.stringify(data)); lead = { ...data, id: 'sin-guardar', canal, temperatura: '', puntaje: 0 }; }

  const avisos = {};
  const tareas = [
    toSheets(lead).then(v => (avisos.sheets = v)),
    toChat(chatLead(lead)).then(v => (avisos.chat = v)),
    nuevo && guardado ? pushLead(lead).then(v => (avisos.push = v)) : Promise.resolve((avisos.push = 'no')),
    process.env.NOTIFY_EMAIL ? sendEmail({ to: process.env.NOTIFY_EMAIL, subject: `${nuevo ? 'Nuevo lead' : 'Lead que vuelve'} (${lead.temperatura}) · ${lead.nombre}`, text: resumen(lead) }).then(v => (avisos.email = v)) : Promise.resolve((avisos.email = 'off')),
  ];
  await Promise.allSettled(tareas);
  const logs = fx.length ? await runFx(fx) : [];
  if (guardado && logs.length) await tx(db => { applyFxLog(db, logs); return true; }).catch(() => {});
  console.log('LEAD', lead.id, canal, nuevo ? 'nuevo' : 'existente', lead.temperatura, JSON.stringify(avisos));
  return json(res, 200, { ok: true, id: lead.id, guardado, nuevo, temperatura: lead.temperatura, brochure: guardado ? brochureUrl(lead) : '', whatsapp_enviado: logs.some(x => x.tipo === 'whatsapp') });
}

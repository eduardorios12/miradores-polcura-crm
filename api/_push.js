// Avisos push (Web Push) al celular y al computador cuando entra un cliente nuevo.
// Las llaves VAPID se crean solas la primera vez y quedan en la base (db.secretos.vapid); también se pueden fijar con
// VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY en Vercel. Cada dispositivo que activa los avisos queda en db.push con su usuario,
// y solo recibe avisos de los leads que ese usuario puede ver.
// En iPhone el push solo funciona con el CRM agregado a la pantalla de inicio (iOS 16.4 o más nuevo).
import webpush from 'web-push';
import crypto from 'node:crypto';
import { load, tx, canSee } from './_db.js';
import { CANALES, clean } from './_lib.js';
import { PROYECTO } from './_proyecto.js';

// Apple exige un contacto válido (mailto: o https:) en las llaves.
const SUBJECT = () => /^https:\/\//.test(process.env.PUBLIC_URL || '') ? process.env.PUBLIC_URL.replace(/\/+$/, '') : 'mailto:' + (process.env.NOTIFY_EMAIL || PROYECTO.email);
const TEMP = { caliente: 'caliente 🔥', tibio: 'tibio', frio: 'frío' };

export function vapidDe(db) {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return { pub: process.env.VAPID_PUBLIC_KEY, priv: process.env.VAPID_PRIVATE_KEY };
  return db.secretos?.vapid || null;
}
// Devuelve la llave pública; si no existe, la crea (dentro de una transacción para no crear dos).
export async function llavePublica(db) {
  const v = vapidDe(db); if (v) return v.pub;
  return tx(d => {
    d.secretos = d.secretos || {};
    if (!d.secretos.vapid) { const k = webpush.generateVAPIDKeys(); d.secretos.vapid = { pub: k.publicKey, priv: k.privateKey, creado: new Date().toISOString() }; }
    return d.secretos.vapid.pub;
  });
}

const subOk = s => s && typeof s.endpoint === 'string' && /^https:\/\//.test(s.endpoint) && s.endpoint.length < 1000 && s.keys && typeof s.keys.p256dh === 'string' && typeof s.keys.auth === 'string';
const subId = endpoint => crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 16);

export function guardarSub(db, me, sub, disp) {
  if (!subOk(sub)) throw new Error('Suscripción inválida');
  db.push = db.push || [];
  const id = subId(sub.endpoint), now = new Date().toISOString();
  const x = db.push.find(p => p.id === id);
  const data = { id, user_id: me.id, endpoint: sub.endpoint, keys: { p256dh: clean(sub.keys.p256dh, 200), auth: clean(sub.keys.auth, 100) }, disp: clean(disp, 60) || 'Dispositivo', ultimo: now };
  if (x) Object.assign(x, data); else db.push.push({ ...data, creado: now });
  db.push = db.push.slice(-200);
  return id;
}
export function borrarSub(db, me, endpoint) {
  const id = subId(String(endpoint || '')), n = (db.push || []).length;
  db.push = (db.push || []).filter(p => !(p.id === id && p.user_id === me.id));
  return n - db.push.length;
}
export const misDispositivos = (db, me) => (db.push || []).filter(p => p.user_id === me.id).map(p => ({ id: p.id, disp: p.disp, creado: p.creado }));

// Manda un aviso a una lista de suscripciones. Borra de la base las que el navegador ya dio de baja (404/410).
async function enviar(db, subs, payload) {
  const v = vapidDe(db); if (!v || !subs.length) return { enviados: 0, fallidos: 0 };
  const opts = { vapidDetails: { subject: SUBJECT(), publicKey: v.pub, privateKey: v.priv }, TTL: 24 * 3600, urgency: 'high' };
  const muertas = [];
  const rs = await Promise.allSettled(subs.map(s => webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(payload), opts)
    .catch(e => { if (e.statusCode === 404 || e.statusCode === 410) muertas.push(s.id); throw e; })));
  if (muertas.length) await tx(d => { d.push = (d.push || []).filter(p => !muertas.includes(p.id)); return true; }).catch(() => {});
  const fallidos = rs.filter(r => r.status === 'rejected');
  fallidos.forEach(r => console.error('PUSH', r.reason?.statusCode || '', String(r.reason?.body || r.reason?.message || '').slice(0, 200)));
  return { enviados: rs.length - fallidos.length, fallidos: fallidos.length };
}

// Texto del aviso de cliente nuevo.
export function avisoLead(lead) {
  const det = [CANALES[lead.canal] || lead.canal, TEMP[lead.temperatura]].filter(Boolean).join(' · ');
  return {
    title: 'Nuevo cliente para ' + PROYECTO.nombre,
    body: 'Atender: ' + (lead.nombre || 'cliente nuevo') + (det ? ' · ' + det : ''),
    url: '/crm#' + lead.id, tag: 'lead-' + lead.id,
  };
}

// Aviso a todos los dispositivos de los usuarios activos que pueden ver este lead. Nunca lanza error.
export async function pushLead(lead) {
  try {
    if (!lead || !lead.id || lead.id === 'sin-guardar') return 'off';
    const db = await load();
    const users = new Map(db.users.filter(u => u.activo !== false).map(u => [u.id, u]));
    const subs = (db.push || []).filter(p => users.has(p.user_id) && canSee(users.get(p.user_id), lead));
    if (!subs.length) return 'sin dispositivos';
    const r = await enviar(db, subs, avisoLead(lead));
    return r.enviados + ' enviados' + (r.fallidos ? ', ' + r.fallidos + ' con error' : '');
  } catch (e) { console.error('PUSH_LEAD', e.message); return 'error'; }
}

// Aviso de prueba a los dispositivos del usuario.
export async function pushPrueba(db, me) {
  const subs = (db.push || []).filter(p => p.user_id === me.id);
  return enviar(db, subs, { title: 'Nuevo cliente para ' + PROYECTO.nombre, body: 'Atender: así te llegará cada cliente nuevo (aviso de prueba).', url: '/crm#/inicio', tag: 'prueba' });
}

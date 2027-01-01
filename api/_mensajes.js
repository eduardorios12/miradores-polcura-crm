// Mensajes directos de Instagram y Messenger (pestaña «Mensajes»), a través de la API v2 de Zernio (ZERNIO_API_KEY).
// Las conversaciones NO se copian a la base: se leen en vivo. En la base solo queda con qué cliente está vinculada cada una
// (lead.dm) y cuáles se marcaron como atendidas (db.dm_ok).
// La cuenta de Zernio tiene también redes de otros proyectos: aquí solo se aceptan las de PROYECTO.mensajeria.
import { clean, normTel, normMail } from './_lib.js';
import { PROYECTO } from './_proyecto.js';
import { hist, fixLead } from './_db.js';

const API = () => (process.env.ZERNIO_API_URL || 'https://api.zernio.com/v2').replace(/\/+$/, '');
export const CUENTAS = PROYECTO.mensajeria?.cuentas || {};
const HORA = 36e5, DIA = 24 * HORA;
const RED = { instagram: 'Instagram', facebook: 'Messenger' };
export const cuentaDe = red => (Object.hasOwn(CUENTAS, red || '') ? CUENTAS[red] : '');
export const redN = p => RED[p] || p;
export const mensajeriaOn = () => !!process.env.ZERNIO_API_KEY && Object.keys(CUENTAS).length > 0;

export async function zernio(ruta, { method = 'GET', body, headers = {} } = {}) {
  let r;
  try {
    r = await fetch(API() + ruta, { method, headers: { Authorization: 'Bearer ' + process.env.ZERNIO_API_KEY, ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
  } catch (e) { console.error('ZERNIO', ruta.split('?')[0], e.message); throw new Error('Zernio no respondió. Intenta de nuevo en un momento.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = j.error && typeof j.error === 'object' ? j.error : j, code = String(err.code || '');
    console.error('ZERNIO', r.status, ruta.split('?')[0], code, String(err.message || j.error || '').slice(0, 200));
    throw Object.assign(new Error(r.status === 401 && !/platform|reconnect/.test(code) ? 'Zernio no aceptó la clave. Revisa ZERNIO_API_KEY en Vercel.'
      : /reconnect|disconnected|scope_missing/.test(code) ? 'La cuenta se desconectó en Zernio: hay que volver a conectarla ahí.'
      : r.status === 429 ? 'Zernio pidió esperar un momento. Intenta de nuevo en un minuto.'
      : 'Zernio respondió con un error' + (err.message ? ': ' + clean(err.message, 160) : ' (' + r.status + ')')), { status: r.status });
  }
  return j;
}

export const plano = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const AUTO = (PROYECTO.mensajeria?.respuestasAutomaticas || []).map(plano).filter(Boolean);
// `propios`: comienzo de los textos que mandaron las respuestas automáticas del CRM en esa conversación (db.dm_bot[key].txt).
export const esAutomatica = (txt, propios = []) => { const t = plano(txt); return AUTO.some(a => t.startsWith(a)) || (t.length >= 20 && propios.some(a => t.startsWith(a) || a.startsWith(t))); };
const tiempo = x => Date.parse(x) || 0;
const iso = x => (tiempo(x) ? new Date(tiempo(x)).toISOString() : '');
const web = u => (/^https:\/\//.test(u || '') ? u : '');
export const keyOk = k => /^(instagram|facebook):[\w.-]{3,80}$/.test(String(k || ''));

function mensaje(m, propios) {
  return {
    id: String(m.id || ''), mio: m.direction === 'outgoing', txt: String(m.message || '').slice(0, 4000), t: iso(m.sentAt || m.createdAt),
    auto: m.direction === 'outgoing' && esAutomatica(m.message, propios), borrado: !!m.isDeleted, historia: !!m.isStoryMention,
    adj: (m.attachments || []).slice(0, 10).map(a => ({ tipo: clean(a.type, 20) || 'archivo', url: web(a.url) })),
  };
}
// Últimos mensajes de una conversación, del más antiguo al más nuevo. Comprueba que sea de una cuenta de este proyecto.
// Con `persona`, exige además que los mensajes recibidos sean de esa persona (vendedores: solo ven las de sus clientes).
async function leer(red, conv, limit = 100, persona = '', propios = []) {
  const cuenta = CUENTAS[red]; if (!cuenta || !/^[\w.:=-]{3,300}$/.test(String(conv || ''))) throw new Error('Conversación no válida');
  const j = await zernio(`/conversations/${encodeURIComponent(conv)}/messages?limit=${limit}&sort=sent-desc&accountId=${cuenta}`);
  const ms = Array.isArray(j.data) ? j.data : [];
  if (ms.some(m => m.accountId !== cuenta)) throw new Error('Esa conversación no es de ' + PROYECTO.nombre);
  if (persona) { const de = ms.filter(m => m.direction === 'incoming'); if (!de.length || de.some(m => String(m.senderId) !== persona)) throw new Error('No se pudo comprobar que esa conversación sea de tu cliente'); }
  return ms.map(m => mensaje(m, propios)).sort((a, b) => a.t.localeCompare(b.t));
}

// ¿Quién habló último? La lista de Zernio no lo dice, así que se mira el último mensaje (y se recuerda mientras no cambie).
const ultimos = new Map();
async function ultimoDelCliente(c, propios) {
  if (esAutomatica(c.ultimo, propios)) return true; // solo contestó el saludo automático: falta una respuesta de verdad
  const k = c.key + '|' + c.t;
  if (!ultimos.has(k)) {
    const ms = await leer(c.red, c.id, 1);
    if (ultimos.size > 500) ultimos.clear();
    ultimos.set(k, ms.length ? !ms.at(-1).mio : false);
  }
  return ultimos.get(k);
}
async function enGrupos(xs, n, fn) { for (let i = 0; i < xs.length; i += n) await Promise.all(xs.slice(i, i + n).map(fn)); }

// Conversaciones de las cuentas del proyecto, la más reciente primero. Si una red falla, se muestran las demás y se avisa.
export async function listar(bot = {}) {
  const avisos = [], out = [];
  await Promise.all(Object.entries(CUENTAS).map(async ([red, cuenta]) => {
    try {
      let cursor = '';
      for (let p = 0; p < 3; p++) {
        const j = await zernio(`/conversations?accountId=${cuenta}&limit=100${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`);
        for (const c of j.data || []) {
          if (c.accountId !== cuenta || !c.participantId) continue;
          const key = red + ':' + c.participantId; if (!keyOk(key)) continue;
          out.push({ key, id: String(c.id), red, nombre: clean(c.participantName || c.participantUsername, 80) || 'Sin nombre', usuario: clean(c.participantUsername, 60), ultimo: clean(c.lastMessage, 300), t: iso(c.updatedTime), url: web(c.url) });
        }
        if ((j.meta?.failedAccounts || []).length) avisos.push(redN(red) + ': Zernio no pudo leer la cuenta. Puede que haya que reconectarla.');
        cursor = j.pagination?.hasMore ? j.pagination.nextCursor : ''; if (!cursor) break;
      }
    } catch (e) { avisos.push(redN(red) + ': ' + e.message); }
  }));
  out.sort((a, b) => b.t.localeCompare(a.t));
  await enGrupos(out.filter(c => Date.now() - tiempo(c.t) < 30 * DIA), 6, async c => {
    try { const propios = bot[c.key]?.txt; c.pendiente = await ultimoDelCliente(c, propios); c.soloAuto = esAutomatica(c.ultimo, propios); } catch { c.pendiente = false; }
  });
  return { conversaciones: out, avisos };
}

// Reglas de Meta: se responde libremente hasta 24 h después del último mensaje del cliente; hasta 7 días, solo si escribe una
// persona (etiqueta HUMAN_AGENT); después, únicamente si el cliente vuelve a escribir.
export function ventana(ms) {
  const u = ms.filter(m => !m.mio).at(-1), pasado = u ? Date.now() - tiempo(u.t) : Infinity;
  return { estado: pasado < DIA ? 'abierta' : pasado < 7 * DIA ? 'humano' : 'cerrada', ultimo_cliente: u?.t || '' };
}
// Teléfono y correo que el cliente haya escrito en el chat.
export function datosEscritos(ms) {
  let telefono = '', email = '';
  for (const m of ms.filter(x => !x.mio)) {
    const e = /[^\s@<>,;:]+@[^\s@<>,;:]+\.[a-z]{2,}/i.exec(m.txt); if (e) email = normMail(e[0]);
    const t = /(?<![\d+])(?:\+?56[\s.-]*)?9(?:[\s.-]*\d){8}(?!\d)/.exec(m.txt); if (t) telefono = normTel(t[0]);
  }
  return { telefono, email };
}
export async function hilo(red, conv, persona, propios) {
  const mensajes = await leer(red, conv, 100, persona, propios);
  return { mensajes, ventana: ventana(mensajes), escritos: datosEscritos(mensajes) };
}
export async function responder(red, conv, txt, idem, persona) {
  const v = ventana(await leer(red, conv, 100, persona));
  if (v.estado === 'cerrada') throw new Error('Pasaron más de 7 días desde su último mensaje: Meta ya no permite responder por aquí hasta que vuelva a escribir.');
  await zernio('/messages', { method: 'POST', headers: { 'Idempotency-Key': idem }, body: { conversationId: conv, accountId: CUENTAS[red], message: txt, ...(v.estado === 'humano' ? { messageTag: 'HUMAN_AGENT' } : {}) } });
}

// Para las respuestas automáticas: nunca llevan messageTag. Si Meta no acepta los botones, va solo el texto.
export const leerHilo = (red, conv, propios) => leer(red, conv, 100, '', propios);
export async function enviarAuto(red, conv, txt, botones, idem) {
  const body = { conversationId: conv, accountId: CUENTAS[red], message: txt };
  const post = (b, k) => zernio('/messages', { method: 'POST', headers: { 'Idempotency-Key': k }, body: b });
  if (!botones.length) return post(body, idem);
  try { return await post({ ...body, quickReplies: botones.map(b => ({ title: b, payload: 'crm_' + plano(b).replace(/ /g, '_') })) }, idem); }
  catch (e) { if (![400, 422].includes(e.status)) throw e; return post(body, idem + '-t'); }
}

// ---------- vínculo con la ficha del cliente ----------
export const dmLead = (db, key) => db.leads.find(l => (l.dm || []).some(x => x.key === key));
export const dmVincular = (db, lead, c, autor) => {
  db.leads.forEach(l => { if (l.dm) l.dm = l.dm.filter(x => x.key !== c.key); });
  const red = c.key.split(':')[0];
  fixLead(lead); lead.dm = (lead.dm || []).concat({ key: c.key, red, nombre: clean(c.nombre, 80), usuario: clean(c.usuario, 60) });
  hist(lead, 'cambio', `Conversación de ${redN(red)} vinculada${c.usuario ? ': @' + clean(c.usuario, 60) : ''}`, autor);
};

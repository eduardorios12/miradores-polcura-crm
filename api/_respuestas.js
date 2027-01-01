// Respuestas automáticas de Instagram y Messenger: qué se contesta solo, cuándo y con qué texto.
// Zernio avisa cada mensaje nuevo a /api/hook?a=dm (webhook v2 firmado). Los textos se editan en la pestaña «Mensajes».
// Nunca usa HUMAN_AGENT (esa etiqueta es solo para respuestas escritas por una persona) y calla cuando ya hay alguien atendiendo.
import crypto from 'node:crypto';
import { clean, today } from './_lib.js';
import { PROYECTO } from './_proyecto.js';
import { tx, NOWRITE, upsertLead, hist, fixLead } from './_db.js';
import { fire, runFx, applyFxLog } from './_auto.js';
import { pushLead } from './_push.js';
import { zernio, leerHilo, enviarAuto, cuentaDe, redN, keyOk, plano, datosEscritos, dmLead, dmVincular, CUENTAS } from './_mensajes.js';

const DIA = 864e5, TOPE_DIA = 6;

// ---------- mensajes (texto inicial; lo que se edite en el CRM queda en db.config.dm_auto) ----------
// re: palabras que lo activan, sobre el texto sin tildes ni signos. botones: respuestas rápidas que se ofrecen debajo.
const B = { cotizar: 'Cotizar', precios: 'Precios', pago: 'Formas de pago', ubicacion: 'Ubicación', visita: 'Agendar visita', persona: 'Hablar por WhatsApp' };
export const TEMAS = [
  { id: 'bienvenida', n: 'Bienvenida', cuando: 'Primer mensaje: «hola», «info»', botones: ['cotizar', 'precios', 'ubicacion', 'visita', 'persona'], re: /^(hola|holi|buenas|buenos|buen dia|hey|alo|saludos)\b/,
    txt: '¡Hola! Te damos la bienvenida a Miradores de Polcura.\n\nSon sitios de 5.000 m² con vista al mar y rol propio, en un condominio privado entre Matanzas y Puertecillo.\n\nEsta es una respuesta automática para no hacerte esperar. ¿Qué te gustaría saber? Elige una opción o escríbenos tu pregunta, y una persona del equipo sigue contigo.' },
  { id: 'saludo', n: 'Saludo corto', cuando: 'Va antes de la respuesta cuando el primer mensaje ya trae una pregunta',
    txt: '¡Hola! Gracias por escribir a Miradores de Polcura.' },
  { id: 'cotizar', n: '¿Quieres cotizar?', cuando: 'Pide una cotización', botones: ['precios', 'pago', 'visita'], re: /\b(cotiz\w*|presupuesto|simula\w*)\b/,
    txt: 'Con gusto te preparamos una cotización, sin compromiso.\n\nCuéntanos:\n• Tu nombre\n• Tu WhatsApp\n• Si prefieres pagar al contado, con crédito hipotecario o con crédito directo\n\nCon eso, una persona del equipo te la envía con el sitio que mejor te calce.' },
  { id: 'precios', n: 'Precios', cuando: 'Pregunta cuánto cuesta', botones: ['cotizar', 'pago', 'visita'], re: /\b(precios?|valor(es)?|cuanto (sale|salen|cuesta|cuestan|vale|valen|es|son|esta|estan|seria)|costos?|cuesta|vale[n]?|desde cuanto|que precio|uf)\b/,
    txt: 'Los sitios de 5.000 m² parten desde UF {desde_uf} (aprox. {desde_pesos}). El valor cambia según la ubicación y la vista de cada sitio.\n\n¿Quieres que te coticemos uno? Déjanos tu nombre y tu WhatsApp, y te enviamos el detalle.' },
  { id: 'pago', n: 'Formas de pago', cuando: 'Pregunta por crédito, pie, cuotas o reserva', botones: ['cotizar', 'visita', 'persona'], re: /\b(formas? de pago|financia\w*|credito|hipotecario|cuotas?|el pie|de pie|pie|reserva\w*|contado|facilidades)\b/,
    txt: 'Puedes pagar de tres formas:\n• Al contado\n• Con pie y crédito hipotecario, según la evaluación de tu banco\n• Con crédito directo: 20% de pie y el saldo hasta en 48 cuotas en UF\n\nUn sitio se reserva con $200.000. Si nos dejas tu WhatsApp, te enviamos una simulación para tu caso.' },
  { id: 'ubicacion', n: 'Ubicación', cuando: 'Pregunta dónde queda o cómo llegar', botones: ['visita', 'precios', 'cotizar'], re: /\b(ubicacion|ubicad[oa]s?|donde( (queda\w*|estan?|es|son|se|esta|puedo))?$|donde (queda\w*|estan?|es|son|se ubica\w*|se encuentra\w*)|direccion|mapa|como (llego|llegar|se llega)|queda|quedan|a cuanto|distancia|lejos|que (sector|parte|comuna|region|zona))\b/,
    txt: 'Estamos en el sector La Polcura, comuna de Navidad, Región de O\'Higgins: a 15 minutos de Matanzas, a 10 minutos de Puertecillo y a unas 2 horas y media de Santiago.\n\nCuando coordinamos tu visita te enviamos la ubicación exacta. ¿Te gustaría venir a conocer?' },
  { id: 'visita', n: 'Agendar visita', cuando: 'Quiere visitar o conocer', botones: ['ubicacion', 'precios', 'persona'], re: /\b(visita\w*|conocer(?! (mas|cual|que|(el |los |sus )?(valor|precio|detalle|costo)))(lo|la|los)?|agenda\w*|ir a ver\w*|verl[oa]s?|recorrer\w*|terreno este|fin de semana)\b/,
    txt: '¡Qué bueno! La mejor forma de conocer el lugar es recorriéndolo, ojalá al atardecer.\n\nDinos qué día te acomoda y déjanos tu nombre y tu WhatsApp. Una persona del equipo te confirma la hora y te envía la ubicación. Puedes venir con quien quieras.' },
  { id: 'agua', n: 'Agua, luz y urbanización', cuando: 'Pregunta por agua, luz o servicios', botones: ['precios', 'visita', 'persona'], re: /\b(agua|luz|electricidad|electric[oa]|urbaniza\w*|servicios|factibilidad|alcantarillado|fosa|internet|caminos?)\b/,
    txt: 'Cada sitio tiene su propia conexión de agua, y la urbanización es subterránea para cuidar la vista y el entorno.\n\nSi quieres el detalle técnico del sitio que te interesa, déjanos tu WhatsApp y el equipo te lo envía.' },
  { id: 'construir', n: 'Construcción y documentos', cuando: 'Pregunta por construir, el reglamento o los papeles', botones: ['visita', 'cotizar', 'persona'], re: /\b(constru\w*|edificar|casa prefabricada|tiny|reglamento|rol( propio)?|escritura\w*|papeles|documenta\w*|legal(es)?|sag|subdivi\w*|gastos comunes)\b/,
    txt: 'Cada sitio tiene 5.000 m² y rol propio, dentro de un condominio con reglamento.\n\nAntes de tu visita te podemos enviar la ficha del sitio, con su plano, topografía y antecedentes legales, y el reglamento. ¿A qué WhatsApp te escribimos?' },
  { id: 'info', n: 'Más información', cuando: 'Pide información, fotos o el brochure', botones: ['cotizar', 'precios', 'ubicacion', 'visita', 'persona'], re: /\b(info|informacion|informacion(es)?|informes?|detalles?|mas datos|brochure|folleto|catalogo|fotos?|planos?|interesad[oa]|me interesa|disponib\w*|quedan sitios|parcelas?|sitios?|terrenos?)\b/,
    txt: 'Aquí tienes el brochure con fotos y los datos principales del proyecto:\n{brochure}\n\nEn resumen: sitios de 5.000 m² con vista al mar, rol propio, conexión de agua y urbanización subterránea, desde UF {desde_uf} (aprox. {desde_pesos}).\n\n¿Lo buscas para vivir, para los fines de semana o como inversión? Así te orientamos mejor.' },
  { id: 'persona', n: 'Hablar por WhatsApp', cuando: 'Pide hablar con una persona o deja un «llámenme»', re: /\b(hablar|persona|asesor\w*|ejecutiv[oa]|vendedor\w*|llam[ae]\w*|contact\w*|whatsapp|wsp|wasap|telefono|numero|robot|bot)\b/,
    txt: '¡Claro! Escríbenos por WhatsApp aquí y te atiende una persona del equipo:\n{link_whatsapp}\n\nSi prefieres que te contactemos, déjanos tu nombre y tu número.' },
  { id: 'derivar', n: 'Invitación a WhatsApp', cuando: 'Va al final de cada respuesta, con el enlace que abre el chat',
    txt: '¿Quieres hablar por WhatsApp? Escríbenos aquí: {link_whatsapp}' },
  { id: 'datos', n: 'Gracias por tus datos', cuando: 'El cliente escribió su teléfono o correo',
    txt: '¡Gracias! Recibimos tus datos y una persona del equipo te va a contactar.\n\nMientras tanto, cuéntanos si quieres una cotización o prefieres venir a conocer el lugar.' },
  { id: 'otro', n: 'No entendí la pregunta', cuando: 'Escribió algo que no calza con ningún tema',
    txt: 'Gracias por tu mensaje. Una persona del equipo lo va a leer y te responde por aquí.' },
];
const T = Object.fromEntries(TEMAS.map(t => [t.id, t]));
// De lo más específico a lo más general. Si un mensaje toca dos temas, se contestan los dos.
const ORDEN = ['persona', 'visita', 'cotizar', 'pago', 'precios', 'agua', 'ubicacion', 'construir', 'info'];
// Cierres, rechazos y reclamos: los lee una persona, no se contestan solos.
const CIERRE = /^((muchas |mil )?gracias( (igual|a ti|por (la|su|tu) \w+))?|ok(ey|a)?|vale|ya|dale|listo|perfecto|genial|super|bueno|si|no|chao|adios|saludos|excelente|de acuerdo|entendido)( (muchas |mil )?gracias| ok)?$/;
const CALLA = /\b(no me interesa|no gracias|no me escrib\w*|no molest\w*|dejen? de|estafa\w*|reclamo\w*|denunci\w*|demanda\w*|sernac|fraude)\b/;

export function conf(db) {
  const c = db.config.dm_auto || {};
  return { activo: !!c.activo, crear: c.crear !== false, msgs: Object.fromEntries(TEMAS.map(t => [t.id, { on: c.msgs?.[t.id]?.on !== false, txt: c.msgs?.[t.id]?.txt || t.txt }])) };
}
export const limpiarMsgs = (v, prev = {}) => Object.fromEntries(TEMAS.map(t => {
  const x = v?.[t.id] || prev[t.id] || {}, txt = String(x.txt || '').replace(/\r/g, '').trim().slice(0, 900);
  return [t.id, { on: x.on !== false, ...(txt && txt !== t.txt ? { txt } : {}) }]; // solo se guarda lo que cambió
}));
export const variables = (db, base) => {
  const uf = PROYECTO.mensajeria.desdeUf, mm = uf * (+db.config.pago.uf || 0) / 1e6;
  const wa = db.config.empresa?.wa || PROYECTO.whatsapp;
  return { desde_uf: uf.toLocaleString('es-CL'), desde_pesos: `$${Math.round(mm)} millones`, whatsapp: wa, link_whatsapp: `https://wa.me/${wa.replace(/\D/g, '')}`, brochure: base + PROYECTO.brochure };
};
const llenar = (t, v) => t.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));

// Decide la respuesta sin enviar nada (la usa también el simulador).
// prev: { temas: {id: fecha}, conocido: ya habló con una persona o ya recibió la bienvenida }
export function decidir(txt, c, vars, prev = {}) {
  const t = plano(txt), dio = datosEscritos([{ mio: false, txt: String(txt || '') }]), hayDatos = !!(dio.telefono || dio.email);
  const nada = motivo => ({ temas: [], texto: '', botones: [], motivo });
  if (!t) return nada('No trae texto: lo revisa una persona');
  if (CALLA.test(t)) return nada('Rechazo o reclamo: lo revisa una persona');
  if (!hayDatos && CIERRE.test(t)) return nada('Es un cierre («gracias», «ok»): no hace falta contestar');
  const ya = id => prev.temas?.[id] && Date.now() - Date.parse(prev.temas[id]) < DIA, sirve = id => c.msgs[id].on && !ya(id);
  const tocados = ORDEN.filter(id => T[id].re.test(t));
  // «info» y «persona» son generales: si hay algo más concreto, gana eso. Con el teléfono ya escrito, sobra pedir los datos otra vez.
  let ids = tocados.filter(id => !(id === 'info' && tocados.length > 1) && !(id === 'persona' && (tocados.length > 1 || hayDatos)) && !(hayDatos && ['cotizar', 'visita'].includes(id)));
  if (ids.length > 1 && ids.includes('cotizar')) ids = ids.filter(id => id !== 'precios' || /\bprecios?\b/.test(t));
  if (ids.includes('pago') && !/\b(precios?|valor(es)?)\b/.test(t)) ids = ids.filter(id => id !== 'precios');
  const pedidos = ids.length;
  ids = ids.filter(sirve).slice(0, 2);
  if (hayDatos && sirve('datos')) ids = ['datos', ...ids].slice(0, 2);
  if (!ids.length) {
    if (pedidos || hayDatos) return nada('Ya recibió esa respuesta hoy, o está apagada: sigue una persona');
    if (!prev.conocido && sirve('bienvenida')) ids = ['bienvenida'];
    else if (T.bienvenida.re.test(t) && t.split(' ').length < 4) return nada('Solo saluda y ya lo conocemos: sigue una persona');
    else if (sirve('otro')) ids = ['otro'];
    else return nada('Ya se le avisó que responde una persona');
  }
  const conSaludo = !prev.conocido && ids[0] !== 'bienvenida' && c.msgs.saludo.on;
  const conLink = c.msgs.derivar.on && !ids.some(id => id === 'datos' || c.msgs[id].txt.includes('{link_whatsapp}'));
  const partes = [...(conSaludo ? ['saludo'] : []), ...ids, ...(conLink ? ['derivar'] : [])].map(id => llenar(c.msgs[id].txt, vars));
  while (partes.join('\n\n').length > 1000 && partes.length > 2) partes.splice(-2, 1);
  const botones = [...new Set(ids.flatMap(id => T[id].botones || []))].filter(b => !ids.includes(b) && c.msgs[b].on && !ya(b)).slice(0, 5).map(b => B[b]);
  return { temas: ids, texto: partes.join('\n\n').slice(0, 1000), botones, motivo: '', datos: hayDatos ? dio : null };
}

// ---------- webhook de Zernio ----------
// El secreto de la firma se deriva del secreto del CRM: no hay que guardarlo y se puede comprobar antes de leer la base.
const SEC = () => process.env.CRM_SECRET || process.env.CRM_PASSWORD || '';
const llave = () => crypto.createHmac('sha256', SEC()).update('zernio-dm').digest();
export function firmaOk(h, raw) {
  const id = String(h['webhook-id'] || ''), ts = String(h['webhook-timestamp'] || ''), sig = String(h['webhook-signature'] || '');
  if (!SEC() || !id || !/^\d+$/.test(ts) || Math.abs(Date.now() / 1000 - +ts) > 300) return false;
  const want = Buffer.from(crypto.createHmac('sha256', llave()).update(`${id}.${ts}.${raw}`).digest('base64'));
  return sig.split(' ').some(s => { const g = Buffer.from(s.replace(/^v1,/, '')); return s.startsWith('v1,') && g.length === want.length && crypto.timingSafeEqual(g, want); });
}
// Registra (o reactiva) el webhook solo para las cuentas de este proyecto y comprueba que llegue de verdad.
export async function conectar(webhookId, base) {
  if (!SEC()) throw new Error('Falta CRM_SECRET en Vercel');
  const datos = { url: base + '/api/hook?a=dm', events: ['message.received'], secret: 'whsec_' + llave().toString('base64'), accountIds: Object.values(CUENTAS), isActive: true };
  const idem = () => ({ 'Idempotency-Key': crypto.randomUUID() });
  let id = webhookId;
  if (id) { try { await zernio('/webhooks/' + encodeURIComponent(id), { method: 'PATCH', body: datos, headers: idem() }); } catch (e) { if (e.status !== 404) throw e; id = ''; } }
  if (!id) id = (await zernio('/webhooks', { method: 'POST', body: { name: 'CRM ' + PROYECTO.corto + ': respuestas', ...datos }, headers: idem() })).id;
  const p = await zernio(`/webhooks/${encodeURIComponent(id)}/tests`, { method: 'POST', body: { event: 'message.received' }, headers: idem() }).catch(e => ({ delivered: false, errorMessage: e.message }));
  if (!p.delivered) { await desconectar(id); return { id, error: 'Zernio no pudo llegar al CRM' + (p.errorMessage ? ': ' + clean(p.errorMessage, 140) : '') }; }
  return { id };
}
export const desconectar = id => (id ? zernio('/webhooks/' + encodeURIComponent(id), { method: 'PATCH', body: { isActive: false }, headers: { 'Idempotency-Key': crypto.randomUUID() } }).catch(e => console.error('DM_OFF', e.message)) : null);

// Un mensaje recibido. Devuelve el motivo por el que se contestó o no (queda en la respuesta del webhook).
export async function recibir(ev) {
  const o = ev?.data?.object || {}, red = o.platform, pid = String(ev?.data?.sender?.id || o.senderId || ''), key = red + ':' + pid, conv = String(o.conversationId || '');
  if (ev.test) return 'prueba';
  if (ev.type !== 'message.received' || o.direction !== 'incoming' || !cuentaDe(red) || o.accountId !== cuentaDe(red) || !keyOk(key)) return 'no corresponde';
  const t = Date.parse(o.sentAt || o.createdAt || ev.createdAt) || 0; if (Date.now() - t > 30 * 6e4) return 'antiguo';
  const db0 = await tx(db => NOWRITE(db));
  if (!conf(db0).activo) return 'apagado';
  const textosPropios = db0.dm_bot?.[key]?.txt || [];
  const ms = await leerHilo(red, conv, textosPropios);
  const txt = typeof o.message === 'string' ? o.message : ms.filter(m => !m.mio).at(-1)?.txt || '';
  if (/^\[attachment\]$/i.test(txt.trim())) return 'sin texto';
  const humanos = ms.filter(m => m.mio && !m.auto && !m.borrado);
  if (humanos.some(m => Date.now() - Date.parse(m.t) < DIA)) return 'ya atiende una persona';
  const nombre = clean(ev.data.sender?.name || o.senderName || ev.data.sender?.username, 80), usuario = clean(ev.data.sender?.username, 60);
  let fx = [], nuevoLead = null;
  // Se reserva el aviso ANTES de enviar: aunque Zernio lo repita, al cliente le llega como máximo una vez.
  const r = await tx(db => {
    fx = []; nuevoLead = null;
    const c = conf(db); if (!c.activo) return NOWRITE({ motivo: 'apagado' });
    db.dm_bot = db.dm_bot || {};
    for (const k of Object.keys(db.dm_bot)) if (Date.now() - Date.parse(db.dm_bot[k].t) > 60 * DIA) delete db.dm_bot[k];
    const b = db.dm_bot[key] || { t: '', temas: {}, ev: [], txt: [], dia: '', n: 0 };
    if (b.ev.includes(ev.id)) return NOWRITE({ motivo: 'repetido' });
    let l = dmLead(db, key);
    if (l && !['nuevo', 'contactado'].includes(l.etapa)) return NOWRITE({ motivo: 'cliente avanzado: lo atiende su vendedor' });
    if (b.dia !== today()) { b.dia = today(); b.n = 0; }
    const d = decidir(txt, c, variables(db, db.config.dm_auto.base), { temas: b.temas, conocido: humanos.length > 0 || !!b.temas.bienvenida || !!b.temas.saludo });
    if (!d.texto && o.storyReply) d.motivo = 'respuesta a una historia';
    if (o.storyReply && ['otro', 'bienvenida'].includes(d.temas[0])) return NOWRITE({ motivo: 'respuesta a una historia' });
    // El cliente dejó su teléfono o correo: se crea su ficha. Si ya existe alguien con ese dato, el CRM sugiere unirla y decide una persona.
    const dio = datosEscritos([{ mio: false, txt }]);
    if (c.crear && (dio.telefono || dio.email)) {
      if (l) { fixLead(l); if (!l.telefono && dio.telefono) l.telefono = dio.telefono; if (!l.email && dio.email) l.email = dio.email; }
      else if (!db.leads.some(x => (dio.telefono && x.telefono === dio.telefono) || (dio.email && x.email === dio.email))) {
        const canal = red === 'facebook' ? 'messenger' : 'instagram';
        l = upsertLead(db, { nombre: nombre || usuario || redN(red), ...dio, mensaje: txt, origen: { utm_source: canal } }, { canal, txt: `Dejó sus datos por ${redN(red)}` }).lead;
        dmVincular(db, l, { key, nombre, usuario }, 'Respuesta automática');
        fx = fire(db, l, 'lead_nuevo'); nuevoLead = structuredClone(l);
      }
    }
    const ahora = new Date().toISOString(); b.t = ahora; b.ev = b.ev.concat(ev.id).slice(-20);
    const enviar = !!d.texto && b.n < TOPE_DIA;
    if (enviar) {
      b.n++; d.temas.forEach(x => { b.temas[x] = ahora; }); b.temas.saludo = b.temas.saludo || ahora; b.txt = b.txt.concat(plano(d.texto).slice(0, 160)).slice(-12);
      if (l) { fixLead(l); hist(l, 'cambio', `Respuesta automática por ${redN(red)}: ${d.temas.map(x => T[x].n).join(' y ')}`, 'Sistema'); }
    }
    db.dm_bot[key] = b;
    return { ...d, enviar, motivo: d.motivo || (enviar ? '' : 'tope diario') };
  });
  if (r.enviar) {
    try { await enviarAuto(red, conv, r.texto, r.botones, 'dm-' + String(ev.id).replace(/[^\w-]/g, '').slice(0, 80)); }
    catch (e) { console.error('DM_AUTO', e.message); r.motivo = 'no se pudo enviar'; }
  }
  if (nuevoLead) await pushLead(nuevoLead);
  if (fx.length) { const logs = await runFx(fx); if (logs.length) await tx(db => { applyFxLog(db, logs); return true; }); }
  return r.motivo || 'contestado: ' + r.temas.join(', ');
}

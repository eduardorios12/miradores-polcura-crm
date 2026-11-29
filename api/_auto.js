// Motor de automatizaciones: reglas (disparador + filtro + pasos con espera en días).
// Los pasos sin espera se ejecutan al instante; los demás quedan en la cola del lead y los procesa tick()
// (cron diario de Vercel y cada vez que alguien abre el CRM, como máximo cada 20 min).
import { rid, today, addDays, BASE, brochureUrl, CANALES, sendEmail, sendWhatsAppTemplate, toChat } from './_lib.js';
import { hist, lastTouch, setEtapa, userName, ROLES } from './_db.js';
import { reprogramar } from './_coach.js';
import { PROYECTO } from './_proyecto.js';

const MAPS = PROYECTO.mapa;
export const TRIGGERS = {
  lead_nuevo: 'Entra un lead nuevo', etapa: 'Cambia a una etapa', inactividad: 'Días sin actividad', visita_antes: 'Días antes de la visita', llamada_antes: 'Días antes de una llamada agendada', cotizacion_enviada: 'Se envía una cotización',
  brochure_enviado: 'Días después de recibir el brochure', llamada_hecha: 'Se registra una llamada en que conversaron', visita_no_realizada: 'Días después de una visita que no se realizó',
};
// Condición de un paso ("solo si"): se revisa al momento de ejecutarlo.
export const CONDICIONES = { sin_respuesta: 'Solo si no ha habido contacto desde que se programó', cot_vista: 'Solo si el cliente abrió la cotización', cot_no_vista: 'Solo si el cliente no ha abierto la cotización' };
export const ACCIONES = { asignar: 'Asignar vendedor (por turno)', whatsapp: 'WhatsApp con plantilla', email: 'Correo con plantilla', tarea: 'Crear tarea', notificar: 'Avisar al equipo', etapa: 'Mover de etapa', frio: 'Marcar como frío' };

const fLarga = iso => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Santiago' }) : '';
export function vars(db, l, extra = {}) {
  const v = db.users.find(u => u.id === l.responsable_id);
  const q = extra.quote || db.quotes.filter(x => x.lead_id === l.id && x.estado !== 'anulada').at(-1);
  return {
    nombre: (l.nombre || '').split(' ')[0], nombre_completo: l.nombre || '', vendedor: v?.nombre || db.config.empresa.ejecutivo || 'el equipo',
    vendedor_tel: v?.telefono || db.config.empresa.wa, sitio: q?.sitio_id || l.sitio || '', hora_llamada: extra.llamada?.hora ? 'a las ' + extra.llamada.hora : '', fecha_llamada: fLarga(extra.llamada?.fecha), fecha_visita: fLarga(l.visita_fecha), hora_visita: l.visita_hora || '',
    brochure: brochureUrl(l), mapa: MAPS, link_cotizacion: q ? `${BASE()}/cotizacion?n=${q.id}&k=${q.token}` : '',
  };
}
export const render = (txt, v) => String(txt || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => v[k] ?? '');

function matches(rule, l) {
  const f = rule.filtro || {};
  if (f.canal && f.canal.length && !f.canal.includes(l.canal)) return false;
  if (f.temperatura && f.temperatura.length && !f.temperatura.includes(l.temperatura)) return false;
  return true;
}
const autos = db => (db.config.automatizaciones || []).filter(r => r.activa);

// ---------- lo que ya se hizo: no repetir ----------
// Contacto real con el cliente (no automático): llamadas, actividades, mensajes que él escribe, visitas.
const CONTACTO = ['actividad', 'whatsapp_in', 'llamada', 'visita', 'reingreso'];
const huboContacto = (l, desde) => (l.historial || []).some(x => !x.auto && x.t > desde && CONTACTO.includes(x.tipo));
export const llevaBrochure = p => /\{\{\s*brochure\s*\}\}/.test(p?.texto || '');
// Fecha (ISO) en que el lead recibió el brochure por cualquier vía: WhatsApp (API, tarea o a mano), correo,
// o una actividad o nota del vendedor que lo menciona. null si nunca.
export function brochureFecha(db, l) {
  const pb = db.config.plantillas.filter(llevaBrochure), ids = new Set(pb.map(p => p.id)), nombres = pb.map(p => p.nombre.toLowerCase());
  const h = (l.historial || []).find(x => ['whatsapp', 'email', 'actividad', 'nota'].includes(x.tipo) && (x.bro || ids.has(x.plant) || /brochure/i.test(x.txt || '') || (x.tipo === 'whatsapp' && nombres.some(n => (x.txt || '').toLowerCase().includes(n)))));
  return h ? h.t : null;
}
const brochurePendiente = l => (l.tareas || []).some(t => !t.hecha && t.bro);
export const yaTieneBrochure = (db, l) => !!brochureFecha(db, l) || brochurePendiente(l);
// ¿Ya se mandó (o quedó como tarea) este mensaje? clave = plantilla@contexto (fecha de visita, cotización, llamada…).
function yaEnviado(l, k, plant) {
  const t = today(), env = l.env || {};
  if (env[k]) return true;
  if (plant.grupo && Object.values(env).some(e => e.g === plant.grupo && e.d === t)) return true;
  // enviado a mano desde la ficha o como tarea hecha: una vez por lead (o por día si depende del contexto)
  return (l.historial || []).some(x => x.plant === plant.id && (!k.includes('@') || String(x.t).slice(0, 10) >= addDays(t, -1)));
}
const marcar = (l, k, plant) => { l.env = l.env || {}; l.env[k] = { d: today(), ...(plant.grupo ? { g: plant.grupo } : {}) }; };
function claveDe(r, l, ctx) {
  if (ctx.k) return ctx.k;
  if (['visita_antes', 'visita_no_realizada'].includes(r.trigger) || (r.trigger === 'etapa' && r.etapa === 'visita_agendada')) return l.visita_fecha || '';
  if (r.trigger === 'cotizacion_enviada') return ctx.ref || '';
  if (r.trigger === 'llamada_antes') return ctx.llamada?.id || '';
  if (r.trigger === 'inactividad') return ctx.lt || '';
  if (r.trigger === 'llamada_hecha') return today();
  return '';
}
function cumple(db, l, p, ctx) {
  if (!p.si) return true;
  const q = ctx.ref ? db.quotes.find(x => x.id === ctx.ref) : null;
  if (p.si === 'sin_respuesta') return !huboContacto(l, ctx.desde || '');
  if (p.si === 'cot_vista') return !!q && (q.estado === 'vista' || (q.vistas || []).length > 0);
  if (p.si === 'cot_no_vista') return !!q && q.estado === 'enviada' && !(q.vistas || []).length;
  return true;
}

// Dispara las reglas de un evento. Devuelve efectos externos (envíos) para ejecutar después de guardar.
export function fire(db, l, trigger, ctx = {}) {
  const fx = [];
  for (const r of autos(db)) {
    if (r.trigger !== trigger || !matches(r, l)) continue;
    if (trigger === 'etapa' && r.etapa !== l.etapa) continue;
    (r.pasos || []).forEach((p, i) => {
      if (!(+p.espera > 0)) fx.push(...exec(db, l, r, p, { desde: new Date().toISOString(), ...ctx }));
      else l.cola.push({ id: rid(4), r: r.id, i, cuando: addDays(today(), +p.espera), etapa: l.etapa, ref: ctx.ref || '', k: ctx.k || '', t: new Date().toISOString() });
    });
  }
  return fx;
}
function exec(db, l, r, p, ctx = {}) {
  const fx = [], now = new Date().toISOString();
  const quote = ctx.ref ? db.quotes.find(q => q.id === ctx.ref) : null;
  const v = vars(db, l, { quote, llamada: ctx.llamada });
  const tag = { auto: true, regla: r.nombre };
  const plant = db.config.plantillas.find(x => x.id === p.plantilla);
  if (!cumple(db, l, p, ctx)) return fx;
  const ctxk = claveDe(r, l, ctx), k = (p.plantilla || '') + (ctxk ? '@' + ctxk : '');
  // Mensaje con brochure a quien ya lo tiene: va la versión sin brochure, o no va.
  let texto = plant?.texto || '', bro = llevaBrochure(plant);
  if (plant && bro && yaTieneBrochure(db, l)) {
    bro = false; texto = plant.sinBrochure || '';
    if (!texto && !yaEnviado(l, k, plant)) { marcar(l, k, plant); hist(l, 'auto', `${r.nombre}: no se envió «${plant.nombre}» porque ya recibió el brochure`); }
  }
  switch (p.accion) {
    case 'asignar': {
      if (l.responsable_id) break;
      const roles = db.config.asignacion?.roles?.length ? db.config.asignacion.roles : ['vendedor'];
      const cand = db.users.filter(u => u.activo !== false && roles.includes(u.rol));
      if (!cand.length) { hist(l, 'auto', `${r.nombre}: no hay ${roles.map(x => ROLES[x]?.n || x).join('/')} activos para asignar`); break; }
      const k = cand.findIndex(u => u.id === db.config.asignacion.ultimo);
      const u = cand[(k + 1) % cand.length];
      l.responsable_id = u.id; l.asignado_t = now; db.config.asignacion.ultimo = u.id;
      l.tareas.forEach(t => { if (!t.asignado) t.asignado = u.id; });
      hist(l, 'auto', `Asignado a ${u.nombre} (por turno)`);
      if (u.email) fx.push({ kind: 'email', lead: l.id, to: u.email, subject: `Nuevo lead asignado: ${l.nombre}`, text: `Hola ${u.nombre}, se te asignó ${l.nombre} (${l.telefono}, ${CANALES[l.canal] || l.canal}, ${l.temperatura}).\n${BASE()}/crm#${l.id}`, silent: true });
      break;
    }
    case 'whatsapp': {
      if (!plant || !l.telefono || !texto || yaEnviado(l, k, plant)) break;
      marcar(l, k, plant);
      const msg = render(texto, v);
      // La plantilla de Meta lleva su propio texto: solo se usa si el mensaje va completo.
      if (plant.meta && process.env.WHATSAPP_TOKEN && texto === plant.texto) fx.push({ kind: 'wa', lead: l.id, tel: l.telefono, template: plant.meta, params: [v.nombre], label: plant.nombre, plant: plant.id, bro });
      else l.tareas.push({ id: rid(4), tipo: 'whatsapp', txt: `WhatsApp: ${plant.nombre}`, mensaje: msg, fecha: today(), asignado: l.responsable_id || '', creado: now, plant: plant.id, ...(bro ? { bro: true } : {}), ...tag });
      break;
    }
    case 'email': {
      if (!plant || !l.email || !texto || yaEnviado(l, k, plant)) break;
      if (process.env.RESEND_API_KEY) { marcar(l, k, plant); fx.push({ kind: 'email', lead: l.id, to: l.email, subject: render(plant.asunto, v), text: render(texto, v), label: plant.nombre, plant: plant.id, bro, replyTo: db.users.find(u => u.id === l.responsable_id)?.email }); }
      break;
    }
    case 'tarea': {
      const txt = render(p.txt || 'Seguimiento', v);
      // No repetir: la misma tarea pendiente, o cotizar a quien ya tiene una cotización enviada.
      if (l.tareas.some(t => !t.hecha && t.txt === txt)) break;
      if (p.tipo === 'cotizar' && db.quotes.some(q => q.lead_id === l.id && ['enviada', 'vista', 'aceptada'].includes(q.estado))) break;
      l.tareas.push({ id: rid(4), tipo: p.tipo || 'otro', txt, fecha: today(), asignado: l.responsable_id || '', creado: now, ...tag });
      break;
    }
    case 'notificar':
      fx.push({ kind: 'chat', lead: l.id, text: `🔔 ${r.nombre}: ${l.nombre} (${l.telefono}) · ${userName(db, l.responsable_id) || 'sin asignar'}\n${BASE()}/crm#${l.id}` });
      break;
    case 'etapa':
      if (p.etapa) setEtapa(l, p.etapa, 'Automatización');
      break;
    case 'frio':
      if (l.temperatura !== 'frio') { l.temperatura = 'frio'; hist(l, 'auto', `${r.nombre}: pasa a frío`); }
      break;
  }
  return fx;
}

// Procesa colas, inactividad, recordatorios y vencimientos. Devuelve { cambios, fx }.
export function tick(db) {
  const t = today(), fx = []; let cambios = 0;
  const rules = Object.fromEntries((db.config.automatizaciones || []).map(r => [r.id, r]));
  for (const l of db.leads) {
    l.cola = l.cola || []; l.hechas = l.hechas || {}; l.tareas = l.tareas || [];
    const due = l.cola.filter(c => c.cuando <= t);
    if (due.length) {
      l.cola = l.cola.filter(c => c.cuando > t); cambios++;
      for (const c of due) {
        const r = rules[c.r]; if (!r || !r.activa) continue;
        if (r.detener && c.etapa !== l.etapa) continue;
        if (['vendido'].includes(l.etapa) && r.trigger !== 'etapa') continue;
        if (r.trigger === 'cotizacion_enviada') { const q = db.quotes.find(x => x.id === c.ref); if (!q || !['enviada', 'vista'].includes(q.estado)) continue; }
        fx.push(...exec(db, l, r, r.pasos[c.i] || {}, { ref: c.ref, k: c.k, desde: c.t }));
      }
    }
    if (['vendido', 'perdido'].includes(l.etapa)) continue;
    // Días sin actividad: si alcanzó varias reglas a la vez (7, 14, 30), solo corre la de más días.
    const lt = lastTouch(l), sin = (Date.now() - new Date(lt)) / 864e5;
    const inact = Object.values(rules).filter(r => r.activa && r.trigger === 'inactividad' && matches(r, l) && (!r.etapas?.length || r.etapas.includes(l.etapa)) && sin >= (+r.dias || 3) && l.hechas[r.id] !== lt).sort((a, b) => (+b.dias || 3) - (+a.dias || 3));
    if (inact.length) {
      inact.forEach(r => { l.hechas[r.id] = lt; }); cambios++;
      (inact[0].pasos || []).forEach(p => fx.push(...exec(db, l, inact[0], p, { lt })));
    }
    for (const r of Object.values(rules)) {
      if (!r.activa || !matches(r, l)) continue;
      const dias = r.dias === 0 || r.dias === '0' ? 0 : (+r.dias || 1);
      if (r.trigger === 'llamada_antes') {
        for (const x of l.tareas) {
          if (x.hecha || x.auto || x.tipo !== 'llamar' || addDays(t, dias) !== x.fecha) continue;
          const k = r.id + ':' + x.id; if (l.hechas[k]) continue;
          l.hechas[k] = t; cambios++;
          (r.pasos || []).forEach(p => fx.push(...exec(db, l, r, p, { llamada: x })));
        }
      }
      // Brochure recibido hace N días y el cliente no ha vuelto a hablar con nosotros: "¿pudiste verlo?"
      if (r.trigger === 'brochure_enviado' && (!r.etapas?.length || r.etapas.includes(l.etapa)) && !l.hechas[r.id]) {
        const f = brochureFecha(db, l), d = f ? (Date.now() - new Date(f)) / 864e5 : -1;
        if (f && d >= dias) {
          l.hechas[r.id] = f; cambios++;
          if (d < dias + 5 && !huboContacto(l, f)) (r.pasos || []).forEach(p => fx.push(...exec(db, l, r, p, { desde: f })));
        }
      }
      // Tenía visita y sigue en «visita agendada» N días después: no vino.
      if (r.trigger === 'visita_no_realizada' && l.etapa === 'visita_agendada' && l.visita_fecha && addDays(l.visita_fecha, dias) <= t && l.hechas[r.id] !== l.visita_fecha) {
        l.hechas[r.id] = l.visita_fecha; cambios++;
        if (addDays(l.visita_fecha, dias + 3) >= t) (r.pasos || []).forEach(p => fx.push(...exec(db, l, r, p)));
      }
      if (r.trigger === 'visita_antes' && l.visita_fecha && l.etapa === 'visita_agendada' && addDays(t, dias) === l.visita_fecha && l.hechas[r.id] !== l.visita_fecha) {
        l.hechas[r.id] = l.visita_fecha; cambios++;
        (r.pasos || []).forEach(p => fx.push(...exec(db, l, r, p)));
      }
    }
  }
  for (const q of db.quotes) {
    if (['enviada', 'vista', 'borrador', 'por_aprobar'].includes(q.estado) && q.vence && q.vence < t) { q.estado = 'vencida'; q.historial.push({ t: new Date().toISOString(), txt: 'Venció' }); cambios++; }
  }
  const rp = reprogramar(db); cambios += rp.cambios; fx.push(...rp.fx);
  db.meta.ultimo_tick = new Date().toISOString();
  return { cambios, fx };
}

// Ejecuta los envíos externos y devuelve lo que hay que anotar en el historial de cada lead.
export async function runFx(fx) {
  const out = [];
  for (const f of fx) {
    try {
      let r = 'off';
      if (f.kind === 'email') r = await sendEmail({ to: f.to, subject: f.subject, text: f.text, replyTo: f.replyTo });
      if (f.kind === 'wa') r = await sendWhatsAppTemplate(f.tel, { template: f.template, params: f.params });
      if (f.kind === 'chat') r = await toChat(f.text);
      if (!f.silent && r === 'ok') out.push({ lead: f.lead, plant: f.plant, bro: f.bro, tipo: f.kind === 'wa' ? 'whatsapp' : f.kind, txt: f.kind === 'email' ? `Correo enviado: ${f.label || f.subject}` : f.kind === 'wa' ? `WhatsApp enviado (API): ${f.label}` : 'Aviso al equipo' });
    } catch (e) { out.push({ lead: f.lead, tipo: 'error', txt: `No se pudo enviar (${f.kind}): ${e.message.slice(0, 160)}` }); }
  }
  return out;
}
export function applyFxLog(db, logs) {
  for (const x of logs) { const l = db.leads.find(y => y.id === x.lead); if (l) l.historial.push({ t: new Date().toISOString(), tipo: x.tipo, txt: x.txt, auto: true, ...(x.plant ? { plant: x.plant } : {}), ...(x.bro ? { bro: true } : {}) }); }
}

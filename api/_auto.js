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
};
export const ACCIONES = { asignar: 'Asignar vendedor (por turno)', whatsapp: 'WhatsApp con plantilla', email: 'Correo con plantilla', tarea: 'Crear tarea', notificar: 'Avisar al equipo', etapa: 'Mover de etapa' };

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

// Dispara las reglas de un evento. Devuelve efectos externos (envíos) para ejecutar después de guardar.
export function fire(db, l, trigger, ctx = {}) {
  const fx = [];
  for (const r of autos(db)) {
    if (r.trigger !== trigger || !matches(r, l)) continue;
    if (trigger === 'etapa' && r.etapa !== l.etapa) continue;
    (r.pasos || []).forEach((p, i) => {
      if (!(+p.espera > 0)) fx.push(...exec(db, l, r, p, ctx));
      else l.cola.push({ id: rid(4), r: r.id, i, cuando: addDays(today(), +p.espera), etapa: l.etapa, ref: ctx.ref || '' });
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
      if (!plant || !l.telefono) break;
      const msg = render(plant.texto, v);
      if (plant.meta && process.env.WHATSAPP_TOKEN) fx.push({ kind: 'wa', lead: l.id, tel: l.telefono, template: plant.meta, params: [v.nombre], label: plant.nombre });
      else l.tareas.push({ id: rid(4), tipo: 'whatsapp', txt: `WhatsApp: ${plant.nombre}`, mensaje: msg, fecha: today(), asignado: l.responsable_id || '', creado: now, ...tag });
      break;
    }
    case 'email': {
      if (!plant || !l.email) break;
      if (process.env.RESEND_API_KEY) fx.push({ kind: 'email', lead: l.id, to: l.email, subject: render(plant.asunto, v), text: render(plant.texto, v), label: plant.nombre, replyTo: db.users.find(u => u.id === l.responsable_id)?.email });
      break;
    }
    case 'tarea':
      l.tareas.push({ id: rid(4), tipo: p.tipo || 'otro', txt: render(p.txt || 'Seguimiento', v), fecha: today(), asignado: l.responsable_id || '', creado: now, ...tag });
      break;
    case 'notificar':
      fx.push({ kind: 'chat', lead: l.id, text: `🔔 ${r.nombre}: ${l.nombre} (${l.telefono}) · ${userName(db, l.responsable_id) || 'sin asignar'}\n${BASE()}/crm#${l.id}` });
      break;
    case 'etapa':
      if (p.etapa) setEtapa(l, p.etapa, 'Automatización');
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
        fx.push(...exec(db, l, r, r.pasos[c.i] || {}, { ref: c.ref }));
      }
    }
    if (['vendido', 'perdido'].includes(l.etapa)) continue;
    for (const r of Object.values(rules)) {
      if (!r.activa || !matches(r, l)) continue;
      if (r.trigger === 'inactividad' && (!r.etapas?.length || r.etapas.includes(l.etapa))) {
        const lt = lastTouch(l);
        if ((Date.now() - new Date(lt)) / 864e5 >= (+r.dias || 3) && l.hechas[r.id] !== lt) {
          l.hechas[r.id] = lt; cambios++;
          (r.pasos || []).forEach(p => fx.push(...exec(db, l, r, p)));
        }
      }
      const dias = r.dias === 0 || r.dias === '0' ? 0 : (+r.dias || 1);
      if (r.trigger === 'llamada_antes') {
        for (const x of l.tareas) {
          if (x.hecha || x.auto || x.tipo !== 'llamar' || addDays(t, dias) !== x.fecha) continue;
          const k = r.id + ':' + x.id; if (l.hechas[k]) continue;
          l.hechas[k] = t; cambios++;
          (r.pasos || []).forEach(p => fx.push(...exec(db, l, r, p, { llamada: x })));
        }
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
      if (!f.silent && r === 'ok') out.push({ lead: f.lead, tipo: f.kind === 'wa' ? 'whatsapp' : f.kind, txt: f.kind === 'email' ? `Correo enviado: ${f.label || f.subject}` : f.kind === 'wa' ? `WhatsApp enviado (API): ${f.label}` : 'Aviso al equipo' });
    } catch (e) { out.push({ lead: f.lead, tipo: 'error', txt: `No se pudo enviar (${f.kind}): ${e.message.slice(0, 160)}` }); }
  }
  return out;
}
export function applyFxLog(db, logs) {
  for (const x of logs) { const l = db.leads.find(y => y.id === x.lead); if (l) l.historial.push({ t: new Date().toISOString(), tipo: x.tipo, txt: x.txt, auto: true }); }
}

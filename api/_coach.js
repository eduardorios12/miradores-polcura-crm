// Asistente de ventas: el manual de ventas del proyecto (playbook, en _proyecto.js), la prioridad de cada lead,
// el resumen diario por vendedor y las consultas a Claude (pauta del día y chat de consejos).
// Las reglas de la cadencia viven como automatizaciones editables (ids pb_*, ver _db.js).
import Anthropic from '@anthropic-ai/sdk';
import { ETAPA_N, CANALES, lbl, today, addDays, BASE } from './_lib.js';
import { lastTouch } from './_db.js';
import { PLAYBOOK, PROYECTO, PANTALLA } from './_proyecto.js';
const PQ = PANTALLA.preguntas;
export { PLAYBOOK };

export const MODEL = process.env.COACH_MODEL || 'claude-opus-5-5';
export const aiOn = () => !!process.env.ANTHROPIC_API_KEY;

// El manual (lo que el asistente sabe) vive en _proyecto.js: es propio de cada proyecto.

// ---------- prioridad ----------
const PESO_ETAPA = { nuevo: 30, contactado: 12, visita_agendada: 18, visito: 30, negociacion: 26, reserva: 20 };
const SIGUIENTE = {
  nuevo: 'Lograr el contacto telefónico: WhatsApp + llamada',
  contactado: 'Enviar brochure y cotización con su financiamiento, y agendar visita',
  visita_agendada: 'Confirmar la visita (recordatorios 3 días, 1 día y el mismo día)',
  visito: 'Resolver objeciones y ofrecer la reserva inmediata del sitio que le gustó',
  negociacion: 'Cerrar: seguir la cotización y ofrecer la reserva',
  reserva: 'Comprobante de reserva, pie y promesa dentro del mes; pedir referidos',
};
// El paso del manual, con el nombre y el dato de contacto real del cliente.
function siguientePaso(l) {
  const n = primerNombre(l.nombre) || 'el cliente', base = l.etapa === 'nuevo' ? '' : SIGUIENTE[l.etapa] || '';
  if (!l.telefono && !l.email) return `Faltan teléfono y email de ${n}: consíguelos y anótalos en Contactos. ${base}`.trim();
  if (!l.telefono) return `Escríbele a ${n} a ${l.email} y pídele su teléfono para llamarlo. ${base}`.trim();
  if (l.etapa === 'nuevo' || l.etapa === 'contactado') return [`Llama a ${n} al ${l.telefono} y escríbele por WhatsApp.`, base, l.email ? "" : "(falta su email)"].filter(Boolean).join(" ");
  return `${base} · ${n}: ${l.telefono}`;
}
export function prioridad(db, l) {
  if (['vendido', 'perdido'].includes(l.etapa)) return null;
  const t = today(), razones = [];
  let p = { caliente: 30, tibio: 18, frio: 6 }[l.temperatura] || 10;
  p += Math.round((l.puntaje || 0) / 10);
  p += PESO_ETAPA[l.etapa] || 0;
  const horas = (Date.now() - new Date(l.creado)) / 36e5;
  if (l.etapa === 'nuevo') { razones.push(horas < 24 ? 'Nuevo, sin contactar' : `Sin contactar hace ${Math.round(horas / 24)} d`); if (horas < 2) p += 15; }
  if (l.temperatura === 'caliente') razones.push('Caliente');
  if (l.visita_fecha && l.visita_fecha >= t && l.visita_fecha <= addDays(t, 1) && l.etapa === 'visita_agendada') { p += 40; razones.push(l.visita_fecha === t ? 'Visita HOY' : 'Visita mañana'); }
  if (l.etapa === 'visito') razones.push('Ya visitó: momento de cierre');
  if (['negociacion', 'reserva'].includes(l.etapa)) razones.push(ETAPA_N[l.etapa]);
  const open = (l.tareas || []).filter(x => !x.hecha);
  const atr = open.filter(x => x.fecha < t || x.atrasos).length;
  if (atr) { p += Math.min(30, atr * 12); razones.push(`${atr} tarea${atr > 1 ? 's' : ''} atrasada${atr > 1 ? 's' : ''}`); }
  const hoy = open.filter(x => x.fecha === t && !x.atrasos).length;
  if (hoy) { p += 8; }
  const qs = db.quotes.filter(q => q.lead_id === l.id && q.vistas?.length);
  if (qs.some(q => Date.now() - new Date(q.vistas.at(-1)) < 2 * 864e5)) { p += 20; razones.push('Abrió la cotización'); }
  if (l.ultimo_ingreso && Date.now() - new Date(l.ultimo_ingreso) < 2 * 864e5) { p += 15; razones.push('Volvió a consultar'); }
  if (l.wa_ultimo_in && Date.now() - new Date(l.wa_ultimo_in) < 864e5) { p += 15; razones.push('Escribió por WhatsApp'); }
  const dias = (Date.now() - new Date(lastTouch(l))) / 864e5;
  if (dias >= 5 && l.etapa !== 'nuevo') { p += 6; razones.push(`${Math.round(dias)} d sin contacto`); }
  if (!open.length && l.etapa !== 'nuevo') razones.push('Sin próxima tarea');
  return { p: Math.min(100, p), razones: razones.slice(0, 4), siguiente: siguientePaso(l) };
}
export function priorities(db, leads) {
  return Object.fromEntries(leads.map(l => [l.id, prioridad(db, l)]).filter(x => x[1]));
}

// ---------- contexto para Claude ----------
const cap = w => w ? w.charAt(0).toLocaleUpperCase('es-CL') + w.slice(1).toLocaleLowerCase('es-CL') : '';
export const primerNombre = n => cap(String(n || '').trim().split(/\s+/)[0] || '');
const fh = iso => iso ? new Date(iso).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Santiago' }) : '';
export function leadCtx(db, l, full) {
  const pr = prioridad(db, l) || {};
  const open = (l.tareas || []).filter(x => !x.hecha).map(x => `- ${x.txt} (${x.fecha}${x.hora ? ' ' + x.hora : ''}${x.atrasos ? `, atrasada ${x.atrasos} d` : ''})`);
  const qs = db.quotes.filter(q => q.lead_id === l.id).map(q => `- ${q.num}: sitio ${q.sitio_id}, UF ${q.precio_uf}, ${q.estado}${q.vistas?.length ? `, el cliente la abrió ${q.vistas.length} vez/veces` : ''}`);
  const datos = [
    `Nombre del cliente (como lo escribió en el formulario): ${l.nombre || '—'} · trátalo como: ${primerNombre(l.nombre) || 'pregúntale su nombre'}`,
    `Contacto: teléfono ${l.telefono || 'FALTA'} · email ${l.email || 'FALTA'}${l.rut ? ' · RUT ' + l.rut : ''}${l.comuna ? ' · comuna ' + l.comuna : ''}`,
    `Etapa: ${ETAPA_N[l.etapa]} · ${l.temperatura} (${l.puntaje || 0} pts) · canal: ${CANALES[l.canal] || l.canal}`,
    `Ingresó: ${fh(l.creado)} · último contacto: ${fh(lastTouch(l))}${l.primer_contacto ? '' : ' · AÚN SIN PRIMER CONTACTO'}`,
    `Uso: ${lbl('uso', l.uso) || '—'} · plazo: ${lbl('plazo', l.plazo) || '—'} · pago: ${lbl('pago', l.pago) || '—'} · presupuesto: ${lbl('presupuesto', l.presupuesto) || '—'} · quiere visitar: ${lbl('visita', l.visita) || '—'}`,
    Object.keys(PQ).filter(k => l[k]).map(k => `${PQ[k]}: ${lbl(k, l[k])}`).join(' · '),
    l.respuestas && Object.keys(l.respuestas).length ? 'Otras respuestas del formulario: ' + Object.entries(l.respuestas).map(([q, a]) => `${q}: ${a}`).join(' · ') : '',
    l.visita_fecha ? `Visita: ${l.visita_fecha} ${l.visita_hora || ''}` : '', l.sitio ? `Sitio de interés: ${l.sitio}` : '',
    l.mensaje ? `Mensaje del cliente: ${l.mensaje}` : '',
    pr.razones?.length ? `Prioridad ${pr.p}/100: ${pr.razones.join(', ')}` : '',
    open.length ? 'Tareas pendientes:\n' + open.join('\n') : 'Sin tareas pendientes',
    qs.length ? 'Cotizaciones:\n' + qs.join('\n') : '',
  ];
  if (full) {
    const notas = (l.notas || []).slice(-8).map(n => `- ${fh(n.t)} ${n.autor || ''}: ${n.txt}`);
    const hist = (l.historial || []).filter(h => h.tipo !== 'nota').slice(-15).map(h => `- ${fh(h.t)}: ${h.txt}`);
    if (notas.length) datos.push('Notas:\n' + notas.join('\n'));
    if (hist.length) datos.push('Historial reciente:\n' + hist.join('\n'));
  }
  return datos.filter(Boolean).join('\n');
}
export function proyectoCtx(db) {
  const P = db.config.pago || {};
  const clp = uf => '$' + Math.round(uf * (P.uf || 0)).toLocaleString('es-CL');
  const disp = (db.config.sitios || []).filter(x => x.estado === 'disponible');
  const s = (db.config.sitios || []).filter(x => x.estado !== 'bloqueado').map(x => `${x.id} (${x.sector}, ${x.m2} m², UF ${x.uf} ≈ ${clp(x.uf)}, ${x.estado})`).join('; ');
  const r = Math.pow(1 + (P.tasaDir || 0) / 100, 1 / 12) - 1, n = P.cuotasDir || 0;
  const cuotaDe = uf => { const k = uf * (1 - (P.pieDir || 0) / 100); return !n ? 0 : r ? k * r / (1 - Math.pow(1 + r, -n)) : k / n; };
  const min = disp.reduce((m, x) => (!m || x.uf < m.uf ? x : m), null);
  return `Datos actuales del CRM:\nUF del día: $${(P.uf || 0).toLocaleString('es-CL')} (fecha ${P.uf_fecha || 'sin fecha'}${P.uf_fuente ? ', ' + P.uf_fuente : ''}). Úsala para dar el valor en pesos de cada precio en UF.\nSitios disponibles: ${disp.length}${min ? ` · el más económico: sitio ${min.id}, UF ${min.uf} ≈ ${clp(min.uf)}, pie ${P.pieDir}% + ${n} cuotas de UF ${cuotaDe(min.uf).toFixed(2)} (≈ ${clp(cuotaDe(min.uf))} al mes)` : ''}.\nInventario: ${s}\nCondiciones de pago${P.borrador ? ' (BORRADOR: lo marcado aquí está por confirmar con la gerencia)' : ''}: reserva UF ${P.reserva} (≈ ${clp(P.reserva)}), descuento contado ${P.dcto ? P.dcto + '%' : 'por definir'}, pie + crédito hipotecario con pie ${P.pieHip}% (lo aprueba el banco), crédito directo con pie ${P.pieDir}% y ${n} cuotas mensuales en UF al ${P.tasaDir}% anual. Validez cotización ${P.validez} días.\nFecha de hoy: ${today()}.`;
}

// ---------- Claude ----------
let client;
async function ask({ system2, messages, notas, effort = 'low', max = 2500 }) {
  notas = String(notas || '').trim();
  if (!aiOn()) throw Object.assign(new Error('El asistente necesita la llave ANTHROPIC_API_KEY en Vercel'), { code: 503 });
  client = client || new Anthropic({ timeout: 55_000, maxRetries: 1 });
  const r = await client.beta.messages.create({
    model: MODEL, max_tokens: max,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort },
    system: [{ type: 'text', text: PLAYBOOK, cache_control: { type: 'ephemeral' } }, ...(notas ? [{ type: 'text', text: '# Instrucciones adicionales del dueño\nEl dueño las escribió en el CRM para entrenarte. Síguelas siempre; si chocan con el manual, mandan estas.\n' + notas }] : []), { type: 'text', text: system2 }],
    messages,
  });
  if (r.stop_reason === 'refusal') return 'No pude responder esa consulta. Prueba formulándola de otra manera.';
  return r.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
}

// Pauta del día para un vendedor: sus leads priorizados y sus tareas.
export async function pautaDia(db, me, leads, equipo) {
  const pr = priorities(db, leads);
  const top = leads.filter(l => pr[l.id]).sort((a, b) => pr[b.id].p - pr[a.id].p).slice(0, 12);
  if (!top.length) return 'No tienes leads activos asignados. Revisa con tu jefatura si hay leads sin asignar.';
  const ctx = top.map((l, i) => `## ${i + 1}. ${l.nombre}${equipo ? ` (responsable: ${db.users.find(u => u.id === l.responsable_id)?.nombre || 'SIN ASIGNAR'})` : ''}\n${leadCtx(db, l, false)}`).join('\n\n');
  return ask({
    effort: 'medium', max: 3000, notas: db.config.coach_notas,
    system2: proyectoCtx(db),
    messages: [{ role: 'user', content: `Soy ${me.nombre}. ${equipo ? 'Superviso al equipo. Estos son los leads activos del equipo' : 'Estos son mis leads activos'} ordenados por prioridad:\n\n${ctx}\n\nDame mi pauta de hoy: 1) una frase de foco del día, 2) a quién atender primero y por qué (máximo 6, en orden), con el paso concreto usando su nombre y su teléfono o email reales (ej.: "Llama a Eduardo al +56 9 …"), los datos de contacto que le falten y, cuando sirva, el WhatsApp listo para copiar, 3) un consejo de cierre para hoy. Recuérdame al final marcar cada tarea como hecha en el CRM con una nota corta. Breve, para leer en el celular.` }],
  });
}

// Cartera del vendedor para el chat: todos sus leads activos (o los del equipo) con contacto, etapa y lo próximo,
// más la ficha completa de los más urgentes y de los que se nombran en la pregunta.
const norm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function carteraCtx(db, leads, texto, equipo) {
  const t = today(), pr = priorities(db, leads);
  const act = leads.filter(l => pr[l.id]).sort((a, b) => pr[b.id].p - pr[a.id].p);
  const cerrados = leads.length - act.length;
  if (!act.length) return `\n\n# Cartera\nNo hay leads activos ${equipo ? 'en el equipo' : 'asignados a quien te escribe'} en el CRM${cerrados ? ` (${cerrados} cerrados: vendidos o perdidos)` : ''}. Dilo así, sin inventar nombres.`;
  const prox = l => {
    const open = (l.tareas || []).filter(x => !x.hecha).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
    return [l.visita_fecha && l.visita_fecha >= t ? `visita ${l.visita_fecha} ${l.visita_hora || ''}`.trim() : '', open ? `tarea: ${open.txt} (${open.fecha}${open.fecha < t || open.atrasos ? ', ATRASADA' : ''})` : ''].filter(Boolean).join(' · ');
  };
  const linea = (l, i) => `${i + 1}. ${l.nombre || '(sin nombre)'} · tel ${l.telefono || 'FALTA'} · email ${l.email || 'FALTA'} · ${ETAPA_N[l.etapa]} · ${l.temperatura} · ingresó ${String(l.creado || '').slice(0, 10)}${l.creado?.slice(0, 10) === t ? ' (HOY)' : ''}${equipo ? ` · responsable: ${db.users.find(u => u.id === l.responsable_id)?.nombre || 'SIN ASIGNAR'}` : ''}${prox(l) ? ' · ' + prox(l) : ''}`;
  const words = norm(texto).split(/[^a-z0-9@.+]+/).filter(w => w.length >= 3);
  const nombrados = act.filter(l => {
    const toks = norm(l.nombre).split(/\s+/).filter(x => x.length >= 3), tel = String(l.telefono || '').replace(/\D/g, '');
    return words.some(w => toks.some(x => x === w || (w.length >= 4 && (x.includes(w) || w.includes(x)))) || (l.email && norm(l.email) === w) || (tel.length >= 8 && w.replace(/\D/g, '').length >= 8 && tel.endsWith(w.replace(/\D/g, '').slice(-8))));
  }).slice(0, 4);
  const det = [...new Set([...nombrados, ...act.slice(0, 5)])];
  const hoy = act.filter(l => l.creado?.slice(0, 10) === t).length;
  return `\n\n# Cartera (leads activos ${equipo ? 'del equipo' : 'de quien te escribe'} en Contactos del CRM, ordenados por prioridad)\n` +
    `Total activos: ${act.length}${hoy ? ` · ingresaron hoy: ${hoy}` : ' · hoy no ingresaron leads nuevos'}${cerrados ? ` · cerrados: ${cerrados}` : ''}.\n` +
    act.slice(0, 80).map(linea).join('\n') + (act.length > 80 ? `\n… y ${act.length - 80} más con menor prioridad.` : '') +
    `\n\n# Fichas completas (${nombrados.length ? 'los clientes que se mencionan y ' : ''}los más urgentes)\n` +
    det.map(l => `## ${l.nombre}\n${leadCtx(db, l, nombrados.includes(l))}`).join('\n\n') +
    `\n\nCuando pregunten "¿a quién llamo primero?" responde con esta cartera, en orden de prioridad, con nombre, teléfono o email y el paso concreto. Si nombran a alguien que no aparece, dilo y pide el teléfono o email para buscarlo; no inventes.`;
}

// Chat de consejos. hist = [{role, content}] de la conversación en pantalla.
export async function consejo(db, me, { pregunta, lead, hist = [], cartera = [], equipo = false }) {
  const msgs = hist.filter(m => ['user', 'assistant'].includes(m.role) && typeof m.content === 'string').slice(-10).map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  msgs.push({ role: 'user', content: String(pregunta || '').slice(0, 2000) });
  return ask({
    notas: db.config.coach_notas,
    system2: proyectoCtx(db) + `\nQuien te escribe: ${me.nombre}.` + (lead ? `\n\nEstán conversando sobre este cliente:\n${leadCtx(db, lead, true)}` : carteraCtx(db, cartera, [pregunta, ...hist.filter(m => m.role === 'user').slice(-2).map(m => m.content)].join(' '), equipo)),
    messages: msgs,
  });
}

// ---------- resumen diario y avisos (sin IA, va en el cron) ----------
export function digest(db) {
  const t = today(), out = [];
  for (const u of db.users.filter(x => x.activo !== false && x.email)) {
    const mios = db.leads.filter(l => l.responsable_id === u.id && !['vendido', 'perdido'].includes(l.etapa));
    const tareas = [];
    mios.forEach(l => (l.tareas || []).forEach(x => { if (!x.hecha && x.fecha <= t) tareas.push([l, x]); }));
    const visitas = mios.filter(l => l.visita_fecha === t);
    if (!tareas.length && !visitas.length) continue;
    const pr = priorities(db, mios);
    const top = mios.filter(l => pr[l.id]).sort((a, b) => pr[b.id].p - pr[a.id].p).slice(0, 5);
    const lines = [`Hola ${u.nombre.split(' ')[0]}, esta es tu pauta de hoy en el CRM de ${PROYECTO.corto}.`, ''];
    if (visitas.length) lines.push('VISITAS HOY', ...visitas.map(l => `• ${l.visita_hora || ''} ${l.nombre}: escríbele "voy saliendo" y llámalo 5 minutos antes`), '');
    lines.push('ATIENDE PRIMERO', ...top.map((l, i) => `${i + 1}. ${l.nombre}${l.telefono ? ' · ' + l.telefono : l.email ? ' · ' + l.email : ' · SIN TELÉFONO NI EMAIL'} (${pr[l.id].razones.join(', ') || ETAPA_N[l.etapa]}): ${pr[l.id].siguiente}`), '');
    lines.push(`TAREAS (${tareas.length})`, ...tareas.sort((a, b) => (b[1].atrasos || 0) - (a[1].atrasos || 0)).slice(0, 25).map(([l, x]) => `• ${x.txt} · ${l.nombre}${x.atrasos ? ` · ATRASADA ${x.atrasos} d` : ''}`), '');
    lines.push('Cuando cumplas cada tarea, márcala como hecha en el CRM con una nota corta. Las que queden sin marcar pasan a mañana y le llegan al dueño.', `${BASE()}/crm`);
    out.push({ kind: 'email', lead: '', to: u.email, subject: `Tu pauta de hoy: ${tareas.length} tarea${tareas.length === 1 ? '' : 's'}${visitas.length ? ` y ${visitas.length} visita${visitas.length > 1 ? 's' : ''}` : ''}`, text: lines.join('\n'), silent: true });
  }
  return out;
}
// Reprograma las tareas no hechas al día de hoy (contando los días de atraso) y prepara el aviso al dueño.
export function reprogramar(db) {
  const t = today(), atrasadas = []; let cambios = 0;
  for (const l of db.leads) {
    if (['vendido', 'perdido'].includes(l.etapa)) continue;
    for (const x of l.tareas || []) {
      if (x.hecha || x.fecha >= t) continue;
      x.fecha_orig = x.fecha_orig || x.fecha;
      x.atrasos = Math.round((new Date(t) - new Date(x.fecha_orig)) / 864e5);
      x.fecha = t; cambios++;
      atrasadas.push([l, x]);
    }
  }
  const fx = [];
  if (db.meta.aviso_atrasos !== t) {
    const todas = [];
    db.leads.forEach(l => { if (!['vendido', 'perdido'].includes(l.etapa)) (l.tareas || []).forEach(x => { if (!x.hecha && x.atrasos) todas.push([l, x]); }); });
    if (todas.length) {
      db.meta.aviso_atrasos = t; cambios++;
      const por = {};
      todas.forEach(([l, x]) => { const n = db.users.find(u => u.id === x.asignado)?.nombre || 'Sin asignar'; (por[n] = por[n] || []).push(`• ${x.txt} · ${l.nombre} · ${x.atrasos} d de atraso`); });
      const txt = `Tareas que no se marcaron como hechas (pasaron a hoy):\n\n${Object.entries(por).map(([n, a]) => `${n} (${a.length})\n${a.slice(0, 15).join('\n')}`).join('\n\n')}\n\n${BASE()}/crm#/tareas`;
      const duenos = db.users.filter(u => u.activo !== false && ['dueno', 'admin'].includes(u.rol) && u.email).map(u => u.email);
      if (duenos.length) fx.push({ kind: 'email', lead: '', to: duenos, subject: `CRM ${PROYECTO.corto}: ${todas.length} tarea${todas.length > 1 ? 's' : ''} atrasada${todas.length > 1 ? 's' : ''}`, text: txt, silent: true });
      fx.push({ kind: 'chat', lead: '', text: '⏰ ' + txt, silent: true });
    }
  }
  return { cambios, fx };
}

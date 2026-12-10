// Asistente con acciones: el mismo chat del asistente, ahora con herramientas para buscar clientes y preparar cambios.
// Las consultas se responden al tiro; los cambios y envíos NUNCA se ejecutan aquí: se devuelven como «acciones»
// que la pantalla muestra en una tarjeta y ejecuta, con las mismas acciones del CRM (y sus permisos), solo
// cuando el usuario confirma (botón o «sí» por voz).
import Anthropic from '@anthropic-ai/sdk';
import { ETAPAS, ETAPA_N, CANALES, today, INTEG } from './_lib.js';
import { can, canSee, canEdit } from './_db.js';
import { PLAYBOOK, MODEL, aiOn, leadCtx, carteraCtx, proyectoCtx } from './_coach.js';

const norm = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const TIPOS_TAREA = ['llamar', 'whatsapp', 'email', 'visita', 'cotizar', 'reunion', 'otro'];
const TIPOS_ACT = ['llamada', 'whatsapp', 'email', 'visita', 'reunion', 'otro'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const fDia = f => { const d = new Date(f + 'T12:00:00'); return isNaN(d) ? f : `${DIAS[d.getDay()]} ${d.getDate()} de ${d.toLocaleDateString('es-CL', { month: 'long', timeZone: 'UTC' })}`; };
const reFecha = /^\d{4}-\d{2}-\d{2}$/, reHora = /^\d{1,2}:\d{2}$/;
const telWa = t => String(t || '').replace(/\D/g, '');

const L = id => ({ type: 'string', description: 'id del cliente (lo da buscar_cliente o la ficha)' });
const TOOLS = [
  { name: 'buscar_cliente', description: 'Busca clientes en Contactos por nombre, apellido, teléfono o email. Devuelve id, nombre, etapa y contacto. Úsala antes de cualquier acción si no tienes el id.', input_schema: { type: 'object', properties: { texto: { type: 'string' } }, required: ['texto'] } },
  { name: 'ver_cliente', description: 'Ficha completa de un cliente: datos, etapa, tareas pendientes (con su id), cotizaciones (con su id), notas e historial.', input_schema: { type: 'object', properties: { lead_id: L() }, required: ['lead_id'] } },
  { name: 'cambiar_etapa', description: 'Prepara el cambio de etapa del cliente. Etapas: ' + ETAPAS.map(e => `${e} (${ETAPA_N[e]})`).join(', ') + '.', input_schema: { type: 'object', properties: { lead_id: L(), etapa: { type: 'string', enum: ETAPAS }, motivo_perdida: { type: 'string', description: 'solo si la etapa es perdido' } }, required: ['lead_id', 'etapa'] } },
  { name: 'agendar_visita', description: 'Prepara agendar o mover la visita al proyecto (pasa a Visita agendada si estaba en Nuevo o Contactado).', input_schema: { type: 'object', properties: { lead_id: L(), fecha: { type: 'string', description: 'AAAA-MM-DD' }, hora: { type: 'string', description: 'HH:MM (24 h)' } }, required: ['lead_id', 'fecha'] } },
  { name: 'actualizar_datos', description: 'Prepara corregir o completar datos del cliente.', input_schema: { type: 'object', properties: { lead_id: L(), nombre: { type: 'string' }, telefono: { type: 'string' }, email: { type: 'string' }, rut: { type: 'string' }, comuna: { type: 'string' }, sitio: { type: 'string', description: 'número del sitio de interés' }, valor: { type: 'string', description: 'valor del negocio en UF' }, canal: { type: 'string', enum: Object.keys(CANALES) } }, required: ['lead_id'] } },
  { name: 'asignar_responsable', description: 'Prepara cambiar el vendedor responsable del cliente.', input_schema: { type: 'object', properties: { lead_id: L(), usuario: { type: 'string', description: 'nombre del vendedor' } }, required: ['lead_id', 'usuario'] } },
  { name: 'crear_tarea', description: 'Prepara una tarea o recordatorio para el cliente.', input_schema: { type: 'object', properties: { lead_id: L(), txt: { type: 'string' }, fecha: { type: 'string', description: 'AAAA-MM-DD' }, hora: { type: 'string', description: 'HH:MM' }, tipo: { type: 'string', enum: TIPOS_TAREA } }, required: ['lead_id', 'txt'] } },
  { name: 'completar_tarea', description: 'Prepara marcar como hecha una tarea pendiente (id de la ficha), con una nota corta.', input_schema: { type: 'object', properties: { lead_id: L(), tarea_id: { type: 'string' }, nota: { type: 'string' } }, required: ['lead_id', 'tarea_id'] } },
  { name: 'registrar_actividad', description: 'Prepara anotar una llamada, WhatsApp, correo, visita o reunión que ya ocurrió.', input_schema: { type: 'object', properties: { lead_id: L(), tipo: { type: 'string', enum: TIPOS_ACT }, resultado: { type: 'string', description: 'ej.: contestó, no contestó, agendó visita' }, detalle: { type: 'string' } }, required: ['lead_id', 'tipo'] } },
  { name: 'agregar_nota', description: 'Prepara agregar una nota a la ficha.', input_schema: { type: 'object', properties: { lead_id: L(), texto: { type: 'string' } }, required: ['lead_id', 'texto'] } },
  { name: 'enviar_whatsapp', description: 'Prepara un WhatsApp al cliente con el texto exacto que dictó el usuario (corrige solo puntuación y ortografía).', input_schema: { type: 'object', properties: { lead_id: L(), texto: { type: 'string' } }, required: ['lead_id', 'texto'] } },
  { name: 'enviar_correo', description: 'Prepara un correo al cliente.', input_schema: { type: 'object', properties: { lead_id: L(), asunto: { type: 'string' }, texto: { type: 'string' } }, required: ['lead_id', 'asunto', 'texto'] } },
  { name: 'enviar_cotizacion', description: 'Prepara enviar la cotización de un sitio (usa la que ya existe para ese sitio o crea una con las condiciones vigentes).', input_schema: { type: 'object', properties: { lead_id: L(), sitio_id: { type: 'string' }, via: { type: 'string', enum: ['whatsapp', 'email'] }, forma: { type: 'string', enum: ['', 'contado', 'directo', 'hipotecario'], description: 'forma de pago a destacar; vacío muestra las tres' } }, required: ['lead_id', 'sitio_id', 'via'] } },
  { name: 'estado_cotizacion', description: 'Prepara marcar una cotización (id de la ficha) como aceptada (reserva el sitio), rechazada o anulada.', input_schema: { type: 'object', properties: { quote_id: { type: 'string' }, estado: { type: 'string', enum: ['aceptada', 'rechazada', 'anulada'] } }, required: ['quote_id', 'estado'] } },
  { name: 'crear_cliente', description: 'Prepara ingresar un cliente nuevo a Contactos.', input_schema: { type: 'object', properties: { nombre: { type: 'string' }, telefono: { type: 'string' }, email: { type: 'string' }, canal: { type: 'string', enum: Object.keys(CANALES) }, nota: { type: 'string' } }, required: ['nombre'] } },
];

// ---------- herramientas ----------
function herramientas(db, me) {
  const acciones = [], foco = new Set();
  const lead = id => { const l = db.leads.find(x => x.id === id); if (!l || !canSee(me, l)) throw new Error('No encontré ese cliente (o no está asignado a ti). Búscalo con buscar_cliente.'); return l; };
  const editable = id => { const l = lead(id); if (!canEdit(me, l)) throw new Error('No tienes permiso para modificar a este cliente.'); return l; };
  const add = a => { acciones.push(a); if (a.lead_id) foco.add(a.lead_id); return `Preparado, PENDIENTE de confirmación: ${a.resumen}. No está hecho todavía: léeselo al usuario y pregúntale si lo confirma.`; };
  const lu = (l, data) => ({ api: 'lead_update', data: { id: l.id, ...data } });
  const quien = l => l.nombre || 'el cliente';

  const run = {
    buscar_cliente({ texto }) {
      const q = norm(texto), dig = q.replace(/\D/g, ''), words = q.split(/\s+/).filter(w => w.length >= 2);
      const hits = db.leads.filter(l => canSee(me, l)).map(l => {
        const n = norm(l.nombre), toks = n.split(/\s+/); let s = 0;
        if (n === q) s += 100;
        words.forEach(w => { if (toks.includes(w)) s += 10; else if (w.length >= 3 && toks.some(t => t.startsWith(w) || (w.length >= 4 && t.includes(w)))) s += 5; });
        if (l.email && norm(l.email).includes(q) && q.length >= 4) s += 50;
        if (dig.length >= 6 && telWa(l.telefono).endsWith(dig.slice(-8))) s += 60;
        return [s, l];
      }).filter(x => x[0] >= 5).sort((a, b) => b[0] - a[0]).slice(0, 6);
      if (!hits.length) return `No encontré clientes que coincidan con «${texto}».`;
      if (hits.length === 1 || hits[0][0] > hits[1][0] + 20) foco.add(hits[0][1].id);
      return hits.map(([, l]) => `- id ${l.id}: ${l.nombre} · ${ETAPA_N[l.etapa]} · tel ${l.telefono || 'FALTA'} · email ${l.email || 'FALTA'} · responsable ${db.users.find(u => u.id === l.responsable_id)?.nombre || 'sin asignar'}`).join('\n');
    },
    ver_cliente({ lead_id }) {
      const l = lead(lead_id); foco.add(l.id);
      const tareas = (l.tareas || []).filter(x => !x.hecha).map(x => `- tarea_id ${x.id}: ${x.txt} (${x.fecha}${x.hora ? ' ' + x.hora : ''})`).join('\n');
      const qs = db.quotes.filter(q => q.lead_id === l.id).map(q => `- quote_id ${q.id}: ${q.num}, sitio ${q.sitio_id}, UF ${q.precio_uf}, ${q.estado}`).join('\n');
      return `id ${l.id}\n${leadCtx(db, l, true)}${tareas ? '\nIds de tareas pendientes:\n' + tareas : ''}${qs ? '\nIds de cotizaciones:\n' + qs : ''}`;
    },
    cambiar_etapa({ lead_id, etapa, motivo_perdida }) {
      const l = editable(lead_id); if (!ETAPAS.includes(etapa)) throw new Error('Etapa no válida');
      if (l.etapa === etapa) return `${quien(l)} ya está en ${ETAPA_N[etapa]}.`;
      const motivo = etapa === 'perdido' ? (motivo_perdida || db.config.motivos?.at(-1) || 'Otro') : '';
      return add({ tipo: 'etapa', lead_id: l.id, resumen: `Pasar a ${quien(l)} de ${ETAPA_N[l.etapa]} a ${ETAPA_N[etapa]}${motivo ? ` (motivo: ${motivo})` : ''}`, pasos: [lu(l, { patch: { etapa, ...(motivo ? { motivo_perdida: motivo } : {}) } })] });
    },
    agendar_visita({ lead_id, fecha, hora }) {
      const l = editable(lead_id); if (!reFecha.test(fecha || '')) throw new Error('Fecha en formato AAAA-MM-DD');
      if (fecha < today()) throw new Error('Esa fecha ya pasó: confirma el día con el usuario');
      const h = reHora.test(hora || '') ? hora.padStart(5, '0') : '';
      return add({ tipo: 'visita', lead_id: l.id, resumen: `Agendar la visita de ${quien(l)} para el ${fDia(fecha)}${h ? ' a las ' + h : ''}`, pasos: [lu(l, { patch: { visita_fecha: fecha, visita_hora: h } })] });
    },
    actualizar_datos({ lead_id, ...campos }) {
      const l = editable(lead_id);
      const patch = Object.fromEntries(Object.entries(campos).filter(([k, v]) => ['nombre', 'telefono', 'email', 'rut', 'comuna', 'sitio', 'valor', 'canal'].includes(k) && v != null && String(v).trim() !== ''));
      if (!Object.keys(patch).length) throw new Error('No indicaste qué dato cambiar');
      const N = { nombre: 'nombre', telefono: 'teléfono', email: 'email', rut: 'RUT', comuna: 'comuna', sitio: 'sitio de interés', valor: 'valor (UF)', canal: 'canal' };
      return add({ tipo: 'datos', lead_id: l.id, resumen: `Cambiar en la ficha de ${quien(l)}: ${Object.entries(patch).map(([k, v]) => `${N[k]} → ${k === 'canal' ? CANALES[v] : v}`).join(', ')}`, pasos: [lu(l, { patch })] });
    },
    asignar_responsable({ lead_id, usuario }) {
      const l = editable(lead_id); if (!can(me, 'asignar')) throw new Error('No tienes permiso para reasignar clientes');
      const u = db.users.filter(x => x.activo !== false).find(x => norm(x.nombre).includes(norm(usuario)) || norm(usuario).includes(norm(x.nombre).split(' ')[0]));
      if (!u) throw new Error(`No hay un usuario activo llamado «${usuario}». Usuarios: ${db.users.filter(x => x.activo !== false).map(x => x.nombre).join(', ')}`);
      return add({ tipo: 'asignar', lead_id: l.id, resumen: `Dejar a ${u.nombre} como responsable de ${quien(l)}`, pasos: [lu(l, { patch: { responsable_id: u.id } })] });
    },
    crear_tarea({ lead_id, txt, fecha, hora, tipo }) {
      const l = editable(lead_id); const f = reFecha.test(fecha || '') ? fecha : today(), h = reHora.test(hora || '') ? hora.padStart(5, '0') : '';
      const t = TIPOS_TAREA.includes(tipo) ? tipo : 'otro';
      return add({ tipo: 'tarea', lead_id: l.id, resumen: `Crear la tarea «${txt}» para ${quien(l)}, el ${fDia(f)}${h ? ' a las ' + h : ''}`, pasos: [lu(l, { tarea: { tipo: t, txt, fecha: f, hora: h } })] });
    },
    completar_tarea({ lead_id, tarea_id, nota }) {
      const l = editable(lead_id); const t = (l.tareas || []).find(x => x.id === tarea_id && !x.hecha);
      if (!t) throw new Error('Esa tarea no está pendiente. Revisa los ids con ver_cliente.');
      return add({ tipo: 'tarea_hecha', lead_id: l.id, resumen: `Marcar como hecha «${t.txt}» de ${quien(l)}${nota ? ` con la nota «${nota}»` : ''}`, pasos: [lu(l, { tarea_done: t.id, tarea_nota: nota || '' })] });
    },
    registrar_actividad({ lead_id, tipo, resultado, detalle }) {
      const l = editable(lead_id); const t = TIPOS_ACT.includes(tipo) ? tipo : 'otro';
      const N = { llamada: 'una llamada', whatsapp: 'un WhatsApp', email: 'un correo', visita: 'la visita', reunion: 'una reunión', otro: 'una actividad' };
      return add({ tipo: 'actividad', lead_id: l.id, resumen: `Registrar ${N[t]} con ${quien(l)}${resultado ? ` (${resultado})` : ''}${detalle ? `: ${detalle}` : ''}`, pasos: [lu(l, { actividad: { tipo: t, resultado: resultado || '', txt: detalle || '' } })] });
    },
    agregar_nota({ lead_id, texto }) {
      const l = lead(lead_id);
      return add({ tipo: 'nota', lead_id: l.id, resumen: `Agregar a la ficha de ${quien(l)} la nota: «${texto}»`, pasos: [lu(l, { nota: texto })] });
    },
    enviar_whatsapp({ lead_id, texto }) {
      const l = editable(lead_id); if (!telWa(l.telefono)) throw new Error(`${quien(l)} no tiene teléfono en la ficha`);
      return add({ tipo: 'whatsapp', lead_id: l.id, resumen: `Enviar por WhatsApp a ${quien(l)} (${l.telefono}): «${texto}»`, texto, abrir: `https://wa.me/${telWa(l.telefono)}?text=${encodeURIComponent(texto)}`, pasos: [lu(l, { evento: { tipo: 'whatsapp', txt: `WhatsApp enviado (asistente): ${texto}` } })] });
    },
    enviar_correo({ lead_id, asunto, texto }) {
      const l = editable(lead_id); if (!l.email) throw new Error(`${quien(l)} no tiene email en la ficha`);
      const directo = INTEG().email;
      return add({ tipo: 'correo', lead_id: l.id, resumen: `Enviar un correo a ${quien(l)} (${l.email}) con el asunto «${asunto}»: «${texto}»`, texto, directo,
        abrir: directo ? '' : `mailto:${l.email}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}`,
        pasos: [directo ? { api: 'lead_email', data: { id: l.id, asunto, texto } } : lu(l, { evento: { tipo: 'email', txt: `Correo enviado (asistente): ${asunto}` } })] });
    },
    enviar_cotizacion({ lead_id, sitio_id, via, forma }) {
      const l = editable(lead_id); if (!can(me, 'cotizar')) throw new Error('No tienes permiso para cotizar');
      const s = (db.config.sitios || []).find(x => norm(x.id) === norm(sitio_id) || +x.id === +sitio_id); if (!s) throw new Error(`No existe el sitio ${sitio_id}`);
      if (s.estado !== 'disponible' && s.lead_id !== l.id) throw new Error(`El sitio ${s.id} está ${s.estado}`);
      if (via === 'whatsapp' && !telWa(l.telefono)) throw new Error(`${quien(l)} no tiene teléfono`);
      if (via === 'email' && !l.email) throw new Error(`${quien(l)} no tiene email`);
      const prev = db.quotes.filter(q => q.lead_id === l.id && q.sitio_id === s.id && ['borrador', 'enviada', 'vista'].includes(q.estado)).at(-1);
      const P = db.config.pago || {}, clp = Math.round(s.uf * (P.uf || 0)).toLocaleString('es-CL');
      const [nom, ...ap] = String(l.nombre || '').split(' ');
      const pasos = prev ? [] : [{ api: 'quote_save', data: { lead_id: l.id, sitio_id: s.id, precio_uf: '', fecha: today(), cond: { forma: forma || '' }, cliente: { nombre: nom, apellido: ap.join(' '), rut: l.rut || '', tel: l.telefono || '', mail: l.email || '' } } }];
      pasos.push({ api: 'quote_state', data: { id: prev ? prev.id : '$quote', estado: 'enviada', via: via === 'email' ? 'email' : 'WhatsApp' } });
      return add({ tipo: 'cotizacion', lead_id: l.id, resumen: `${prev ? `Enviar la cotización ${prev.num}` : `Crear y enviar la cotización`} del sitio ${s.id} (UF ${s.uf}, ≈ $${clp}) a ${quien(l)} por ${via === 'email' ? 'correo' : 'WhatsApp'}`,
        via, correo_directo: INTEG().email, pasos });
    },
    estado_cotizacion({ quote_id, estado }) {
      const q = db.quotes.find(x => x.id === quote_id); if (!q) throw new Error('No existe esa cotización');
      const l = editable(q.lead_id); if (!can(me, 'cotizar')) throw new Error('No tienes permiso');
      const N = { aceptada: 'aceptada (reserva el sitio ' + q.sitio_id + ' y pasa a Reserva)', rechazada: 'rechazada', anulada: 'anulada' };
      return add({ tipo: 'cotizacion_estado', lead_id: l.id, resumen: `Marcar la cotización ${q.num} de ${quien(l)} como ${N[estado]}`, pasos: [{ api: 'quote_state', data: { id: q.id, estado } }] });
    },
    crear_cliente({ nombre, telefono, email, canal, nota }) {
      if (!can(me, 'crear')) throw new Error('No tienes permiso para crear clientes');
      const c = CANALES[canal] ? canal : 'otro';
      return add({ tipo: 'nuevo', resumen: `Ingresar a ${nombre}${telefono ? ', teléfono ' + telefono : ''}${email ? ', email ' + email : ''} (${CANALES[c]})${nota ? ` con la nota «${nota}»` : ''}`, pasos: [{ api: 'lead_create', data: { nombre, telefono: telefono || '', email: email || '', canal: c, nota: nota || '', responsable_id: me.id } }] });
    },
  };
  return { acciones, run, foco };
}

// ---------- conversación ----------
let client;
const REGLAS = (me) => `
# Modo acciones
Además de aconsejar, ahora puedes OPERAR el CRM por quien te escribe (${me.nombre}) con las herramientas: buscar clientes, leer su ficha, cambiar etapa, agendar visitas, crear o marcar tareas, registrar actividades, notas, corregir datos, enviar WhatsApp, correo y cotizaciones, ingresar clientes.
- Te hablan por voz desde el celular: responde corto, en frases simples para ser escuchadas, sin tablas ni listas largas. Nada de enlaces en el texto.
- Si te piden buscar a alguien, usa buscar_cliente y luego ver_cliente, y cuéntale en 2 o 3 frases su etapa, lo pendiente y lo último que pasó.
- Si hay varios clientes con ese nombre, pregunta cuál (di etapa o teléfono para distinguirlos). Nunca adivines.
- Las herramientas que cambian o envían algo solo PREPARAN la acción: nada se ejecuta hasta que el usuario confirma. Después de prepararla, termina tu respuesta leyendo exactamente lo que harás (para un mensaje, léelo completo) y pregunta «¿Lo confirmo?». Nunca digas que ya está hecho.
- Un mensaje dictado se envía tal cual lo dijo el usuario (solo arregla puntuación, mayúsculas y tildes), sin agregar firma ni cambiar el tono.
- Fechas relativas («el sábado», «mañana») conviértelas a AAAA-MM-DD contando desde hoy (${fDia(today())}, ${today()}).
- Si una herramienta da error, explícalo en una frase y propone cómo seguir.
- Usa las etapas que existen; si nombran una que no existe, elige la más parecida y dilo.
- Los mensajes que dicen «[Confirmado y hecho: …]» o «[Cancelado: …]» los escribió la pantalla del CRM: indican qué se ejecutó.`;

export async function agente(db, me, { pregunta, lead, hist = [], cartera = [], equipo = false, foco: focoPrev = [] }) {
  if (!aiOn()) throw Object.assign(new Error('El asistente necesita la llave ANTHROPIC_API_KEY en Vercel'), { code: 503 });
  client = client || new Anthropic({ timeout: 55_000, maxRetries: 1 });
  const msgs = hist.filter(m => ['user', 'assistant'].includes(m.role) && typeof m.content === 'string' && m.content.trim()).slice(-12).map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  // Une turnos seguidos del mismo rol (la pantalla puede agregar avisos de confirmación).
  const conv = []; for (const m of msgs) { if (conv.length && conv.at(-1).role === m.role) conv.at(-1).content += '\n' + m.content; else conv.push({ ...m }); }
  if (conv.length && conv.at(-1).role === 'user') conv.at(-1).content += '\n' + String(pregunta).slice(0, 2000); else conv.push({ role: 'user', content: String(pregunta || '').slice(0, 2000) });
  const notas = String(db.config.coach_notas || '').trim();
  // Clientes de los que se venía hablando (la pantalla los devuelve en cada turno): ficha con id, para actuar sin volver a buscar.
  const prev = (Array.isArray(focoPrev) ? focoPrev : []).slice(0, 3).map(id => db.leads.find(x => x.id === id)).filter(x => x && canSee(me, x) && (!lead || x.id !== lead.id));
  const prevCtx = prev.length ? '\n\n# Clientes de los que se viene hablando en esta conversación\n' + prev.map(x => `## ${x.nombre} (id ${x.id})\n${leadCtx(db, x, false)}`).join('\n\n') : '';
  const ctx = proyectoCtx(db) + `\nQuien te escribe: ${me.nombre}.` + (lead ? `\n\nEstán en la ficha de este cliente (id ${lead.id}):\n${leadCtx(db, lead, true)}` + prevCtx : prevCtx + carteraCtx(db, cartera, [pregunta, ...hist.filter(m => m.role === 'user').slice(-2).map(m => m.content)].join(' '), equipo));
  const system = [{ type: 'text', text: PLAYBOOK, cache_control: { type: 'ephemeral' } }, ...(notas ? [{ type: 'text', text: '# Instrucciones adicionales del dueño\nEl dueño las escribió en el CRM para entrenarte. Síguelas siempre; si chocan con el manual, mandan estas.\n' + notas }] : []), { type: 'text', text: ctx + REGLAS(me) }];
  const { acciones, run, foco } = herramientas(db, me);
  const textos = [];
  for (let vuelta = 0; vuelta < 6; vuelta++) {
    const r = await client.beta.messages.create({ model: MODEL, max_tokens: 2000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', output_config: { effort: 'low' }, system, tools: TOOLS, messages: conv });
    if (r.stop_reason === 'refusal') return { txt: 'No pude responder esa consulta. Prueba diciéndolo de otra manera.', acciones: [], foco: prev.map(x => x.id) };
    const txt = r.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    const usos = r.content.filter(b => b.type === 'tool_use');
    if (txt) textos.push(txt);
    if (r.stop_reason !== 'tool_use' || !usos.length) break;
    conv.push({ role: 'assistant', content: r.content });
    conv.push({ role: 'user', content: usos.map(u => {
      let out, err = false;
      try { out = run[u.name] ? run[u.name](u.input || {}) : 'Herramienta desconocida'; } catch (e) { out = 'Error: ' + e.message; err = true; }
      return { type: 'tool_result', tool_use_id: u.id, content: String(out).slice(0, 12000), ...(err ? { is_error: true } : {}) };
    }) });
    textos.length = 0; // solo vale el texto de la última vuelta
  }
  let txt = textos.join('\n').trim();
  if (acciones.length && !/\?\s*$/.test(txt)) txt = (txt ? txt + '\n\n' : '') + acciones.map(a => a.resumen + '.').join(' ') + ' ¿Lo confirmo?';
  return { txt: txt || 'Listo.', acciones, foco: foco.size ? [...foco].slice(-3) : prev.map(x => x.id) };
}

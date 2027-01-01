// /api/crm?a=...: API del CRM. Todo requiere sesión salvo setup_status, setup y login.
import { ETAPAS, ETAPA_N, CANALES, LABEL, lbl, json, body, clean, qp, score, normTel, normMail, rid, today, addDays, INTEG, sendEmail, sendBrochure, brochureKey, ufHoy, aplicarUf } from './_lib.js';
import { load, tx, NOWRITE, ROLES, can, perms, canSee, canEdit, pubUser, hashPw, checkPw, checkMaster, sessionCookie, LOGOUT, sessionUser, hist, setEtapa, upsertLead, fixLead, userName } from './_db.js';
import { fire, tick, runFx, applyFxLog, TRIGGERS, ACCIONES, CONDICIONES, vars, render } from './_auto.js';
import { priorities, pautaDia, consejo, aiOn, MODEL } from './_coach.js';
import { PROYECTO, PANTALLA, CAL } from './_proyecto.js';
import { planillaScript } from './_planilla.js';
import { contarPendientes } from './_entradas.js';
import { reintentarPendientes } from './lead.js';
import { llavePublica, guardarSub, borrarSub, misDispositivos, pushPrueba } from './_push.js';
import { mensajeriaOn, listar as dmListar, hilo as dmHilo, responder as dmResponder, keyOk, redN, dmLead, dmVincular } from './_mensajes.js';
import { TEMAS, conf as autoConf, limpiarMsgs, variables, decidir, conectar, desconectar } from './_respuestas.js';
import { upsert as mktUpsert, borrar as mktBorrar, pull as mktPull, applyPull as mktApply, realtimeGA4, CONECTORES, TIPOS as MKT_TIPOS } from './_marketing.js';

const LEAD_CAMPOS = ['visita_fecha', 'visita_hora', 'sitio', 'valor', 'motivo_perdida', 'nombre', 'telefono', 'email', 'rut', 'canal', 'campana', 'comuna', ...CAL];
const ETQ = { visita_fecha: 'Fecha de visita', visita_hora: 'Hora de visita', sitio: 'Sitio de interés', valor: 'Valor', motivo_perdida: 'Motivo de pérdida', nombre: 'Nombre', telefono: 'Teléfono', email: 'Email', rut: 'RUT', canal: 'Canal', campana: 'Campaña', comuna: 'Comuna' };
const QEST = ['borrador', 'por_aprobar', 'enviada', 'vista', 'aceptada', 'rechazada', 'vencida', 'anulada'];
class E extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const deny = (msg = 'Sin permiso') => { throw new E(403, msg); };

// Guarda, ejecuta envíos externos y anota sus resultados.
async function commit(fn) {
  let fx = [];
  const out = await tx(async db => { fx = []; const r = await fn(db, f => fx.push(...f)); return r; });
  if (fx.length) { const logs = await runFx(fx); if (logs.length) await tx(db => { applyFxLog(db, logs); return true; }).catch(e => console.error('FXLOG', e.message)); }
  return out;
}
// Mensajes directos: el cliente vinculado a una conversación, y quién puede verla (quien ve todo, o el vendedor de ese cliente).
const dmVe = (db, me, key) => { const l = dmLead(db, key); return can(me, 'ver_todo') || (!!l && canSee(me, l)); };
const firstContact = (l, u) => { if (!l.primer_contacto) { l.primer_contacto = new Date().toISOString(); l.primer_contacto_por = u.id; } };

export default async function handler(req, res) {
  const a = qp(req, 'a');
  try {
    // ---------- acceso ----------
    if (a === 'setup_status') { const db = await load(); return json(res, 200, { ok: true, setup: db.users.length === 0, autor: db.config.autor || null }); }
    if (a === 'setup' && req.method === 'POST') {
      const d = await body(req);
      if (!checkMaster(d.master)) { await sleep(800); return json(res, 401, { ok: false, error: 'La clave maestra no coincide' }); }
      if (!d.nombre || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || '') || String(d.password || '').length < 8) return json(res, 400, { ok: false, error: 'Completa nombre, email y una contraseña de al menos 8 caracteres' });
      const u = await tx(db => {
        if (db.users.length) throw new E(409, 'El CRM ya tiene usuarios');
        const u = { id: 'u' + rid(4), nombre: clean(d.nombre, 60), email: normMail(d.email), rol: 'admin', telefono: clean(d.telefono, 20), activo: true, creado: new Date().toISOString(), ...hashPw(d.password) };
        db.users.push(u);
        db.leads.forEach(l => { if (!l.responsable_id) l.responsable_id = ''; });
        return u;
      });
      return json(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(u) });
    }
    if (a === 'login' && req.method === 'POST') {
      const d = await body(req); const db = await load();
      const u = db.users.find(x => x.email === normMail(d.email) && x.activo !== false);
      if (!u || !checkPw(u, d.password)) { await sleep(800); return json(res, 401, { ok: false, error: 'Email o contraseña incorrectos' }); }
      await tx(db => { const x = db.users.find(y => y.id === u.id); if (x) x.ultimo = new Date().toISOString(); return true; });
      return json(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(u) });
    }
    if (a === 'logout') return json(res, 200, { ok: true }, { 'Set-Cookie': LOGOUT });

    let db = await load();
    const me = sessionUser(req, db);
    if (!me) return json(res, 401, { ok: false, error: 'sesion', setup: db.users.length === 0 });

    // ---------- lectura ----------
    if (a === 'boot') {
      const since = Number(qp(req, 'v') || 0);
      if ((!db.meta.ultimo_tick || Date.now() - new Date(db.meta.ultimo_tick) > 20 * 6e4)) {
        await commit((d, push) => { const r = tick(d); push(r.fx); return true; }).catch(e => console.error('TICK', e.message));
        db = await load();
      }
      if (db.config.pago.ufAuto !== false && db.config.pago.uf_fecha !== today() && db.meta.uf_intento !== today()) {
        const u = await ufHoy();
        await tx(d => { d.meta.uf_intento = today(); aplicarUf(d, u); return true; }).catch(e => console.error('UF', e.message));
        db = await load();
      }
      if (since && since === db.meta.version) return json(res, 200, { ok: true, same: true, version: db.meta.version });
      return json(res, 200, { ...bootData(db, me), entradas_pendientes: can(me, 'config') ? await contarPendientes() : null });
    }
    if (a === 'csv') {
      if (!can(me, 'exportar')) deny();
      const ls = db.leads.filter(l => canSee(me, l));
      const cols = ['id', 'creado', 'canal', 'campana', 'etapa', 'temperatura', 'puntaje', 'nombre', 'telefono', 'email', 'rut', 'comuna', 'responsable', ...CAL, 'visita_fecha', 'visita_hora', 'sitio', 'valor', 'primer_contacto', 'motivo_perdida', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'ultima_nota'];
      const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const rows = ls.map(l => cols.map(c => esc(
        c.startsWith('utm_') ? l.origen?.[c] : c === 'ultima_nota' ? l.notas?.at(-1)?.txt : c === 'responsable' ? userName(db, l.responsable_id) : c === 'canal' ? CANALES[l.canal] : c === 'etapa' ? ETAPA_N[l.etapa] : LABEL[c] ? lbl(c, l[c]) : l[c])).join(';'));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="leads-${PROYECTO.corto.toLowerCase()}-${today()}.csv"`);
      res.setHeader('Cache-Control', 'no-store');
      return res.end('﻿' + cols.join(';') + '\n' + rows.join('\n'));
    }
    if (a === 'mkt_realtime') {
      if (!can(me, 'reportes')) deny();
      try { return json(res, 200, { ok: true, ...(await realtimeGA4()) }); }
      catch (e) { console.error('GA4RT', e.message); return json(res, 200, { ok: false, error: String(e.message).slice(0, 200) }); }
    }
    // Avisos push: la llave pública y los dispositivos de este usuario.
    if (a === 'push_info') return json(res, 200, { ok: true, key: await llavePublica(db), dispositivos: misDispositivos(db, me) });
    if (req.method !== 'POST') return json(res, 405, { ok: false });
    const d = await body(req);

    // ---------- leads ----------
    if (a === 'lead_create') {
      if (!can(me, 'crear')) deny();
      if (!clean(d.nombre)) return json(res, 400, { ok: false, error: 'Falta el nombre' });
      const canal = CANALES[d.canal] ? d.canal : 'otro';
      const r = await commit((db, push) => {
        const resp = can(me, 'asignar') ? (db.users.some(u => u.id === d.responsable_id) ? d.responsable_id : '') : me.id;
        const { lead, nuevo } = upsertLead(db, { ...d, responsable_id: resp, origen: { utm_source: canal, utm_campaign: clean(d.campana, 80) } }, { canal, autor: me.nombre, txt: `Ingresado por ${me.nombre} (${CANALES[canal]})` });
        if (!nuevo && !canSee(me, lead)) throw new E(409, `Ese contacto ya existe y lo atiende ${userName(db, lead.responsable_id) || 'otro vendedor'}. Se le avisó.`);
        if (d.nota) { lead.notas.push({ t: new Date().toISOString(), txt: clean(d.nota, 2000), autor: me.nombre }); hist(lead, 'nota', d.nota, me.nombre); }
        if (['presencial', 'telefono', 'whatsapp'].includes(canal) && nuevo) { firstContact(lead, me); setEtapa(lead, canal === 'presencial' ? 'visito' : 'contactado', me.nombre); }
        if (keyOk(d.dm?.key) && dmVe(db, me, d.dm.key)) dmVincular(db, lead, d.dm, me.nombre);
        if (nuevo) push(fire(db, lead, 'lead_nuevo'));
        if (nuevo && lead.etapa !== 'nuevo') push(fire(db, lead, 'etapa'));
        return { lead, nuevo };
      });
      return json(res, 200, { ok: true, ...r });
    }

    if (a === 'lead_update') {
      const r = await commit((db, push) => {
        const l = db.leads.find(x => x.id === d.id); if (!l || !canSee(me, l)) throw new E(404, 'No existe');
        fixLead(l); const now = new Date().toISOString(), p = d.patch || {};
        const editing = Object.keys(p).length || d.actividad || d.tarea || d.tarea_done || d.tarea_del;
        if (editing && !canEdit(me, l)) deny('Solo puedes agregar notas a este lead');
        for (const k of LEAD_CAMPOS) if (k in p) {
          let v = clean(p[k], 300);
          if (k === 'telefono') v = normTel(v); if (k === 'email') v = normMail(v);
          if (k === 'canal' && !CANALES[v]) continue;
          if (String(l[k] ?? '') === v) continue;
          if (ETQ[k]) hist(l, 'cambio', `${ETQ[k]}: ${v || '—'}`, me.nombre);
          l[k] = v;
        }
        if (CAL.some(k => k in p)) Object.assign(l, score(l));
        if ('tags' in p) l.tags = (Array.isArray(p.tags) ? p.tags : String(p.tags).split(',')).map(t => clean(t, 30)).filter(Boolean).slice(0, 12);
        if ('responsable_id' in p && p.responsable_id !== l.responsable_id) {
          if (!can(me, 'asignar')) deny('No puedes reasignar leads');
          const u = db.users.find(x => x.id === p.responsable_id);
          l.responsable_id = u ? u.id : ''; l.asignado_t = now;
          l.tareas.forEach(t => { if (!t.hecha) t.asignado = l.responsable_id; });
          hist(l, 'cambio', `Responsable: ${u?.nombre || 'sin asignar'}`, me.nombre);
        }
        if (p.visita_fecha && ['nuevo', 'contactado'].includes(l.etapa) && !p.etapa) p.etapa = 'visita_agendada';
        if (p.etapa && setEtapa(l, p.etapa, me.nombre)) {
          if (p.etapa !== 'nuevo') firstContact(l, me);
          syncSitio(db, l);
          push(fire(db, l, 'etapa'));
        }
        if (d.actividad) {
          const tipo = ['llamada', 'whatsapp', 'email', 'visita', 'reunion', 'otro'].includes(d.actividad.tipo) ? d.actividad.tipo : 'otro';
          const N = { llamada: 'Llamada', whatsapp: 'WhatsApp', email: 'Correo', visita: 'Visita', reunion: 'Reunión / videollamada', otro: 'Actividad' };
          hist(l, 'actividad', `${N[tipo]}${d.actividad.resultado ? ' · ' + clean(d.actividad.resultado, 60) : ''}${d.actividad.txt ? ': ' + clean(d.actividad.txt, 400) : ''}`, me.nombre);
          l.historial.at(-1).act = tipo;
          firstContact(l, me);
          if (l.etapa === 'nuevo') { setEtapa(l, 'contactado', me.nombre); push(fire(db, l, 'etapa')); }
          if (tipo === 'visita' && ['nuevo', 'contactado', 'visita_agendada'].includes(l.etapa)) { setEtapa(l, 'visito', me.nombre); push(fire(db, l, 'etapa')); }
          if (tipo === 'llamada' && !/no contest|no le interesa|buz[oó]n/i.test(d.actividad.resultado || '')) push(fire(db, l, 'llamada_hecha'));
        }
        if (d.tarea) {
          const t = d.tarea; if (!clean(t.txt)) throw new E(400, 'Describe la tarea');
          l.tareas.push({ id: rid(4), tipo: clean(t.tipo, 20) || 'otro', txt: clean(t.txt, 200), fecha: clean(t.fecha, 10) || today(), hora: clean(t.hora, 5), asignado: (can(me, 'asignar') && t.asignado) || l.responsable_id || me.id, creado: now, por: me.id });
          hist(l, 'tarea', `Tarea: ${clean(t.txt, 200)} (${clean(t.fecha, 10) || today()})`, me.nombre);
        }
        if (d.tarea_done) {
          const t = l.tareas.find(x => x.id === d.tarea_done); if (t && !t.hecha) {
            t.hecha = true; t.hecha_t = now; t.hecha_por = me.id;
            if (d.tarea_nota) t.nota = clean(d.tarea_nota, 300);
            hist(l, t.tipo === 'whatsapp' ? 'whatsapp' : 'tarea', `${t.tipo === 'whatsapp' ? 'WhatsApp enviado' : 'Tarea hecha'}: ${t.txt}${t.atrasos ? ` (con ${t.atrasos} d de atraso)` : ''}${t.nota ? ' · ' + t.nota : ''}`, me.nombre);
            if (t.plant) l.historial.at(-1).plant = t.plant; if (t.bro) l.historial.at(-1).bro = true;
            if (['whatsapp', 'llamar', 'email'].includes(t.tipo)) { firstContact(l, me); if (l.etapa === 'nuevo') { setEtapa(l, 'contactado', me.nombre); push(fire(db, l, 'etapa')); } }
          }
        }
        if (d.tarea_del) l.tareas = l.tareas.filter(x => x.id !== d.tarea_del || x.hecha);
        if (d.nota) { const n = { t: now, txt: clean(d.nota, 2000), autor: me.nombre }; l.notas.push(n); hist(l, 'nota', n.txt, me.nombre); }
        if (d.evento) { hist(l, clean(d.evento.tipo, 20), clean(d.evento.txt, 300), me.nombre); if (d.evento.plantilla) l.historial.at(-1).plant = clean(d.evento.plantilla, 40); if (['whatsapp', 'llamada', 'email'].includes(d.evento.tipo)) { firstContact(l, me); if (l.etapa === 'nuevo') { setEtapa(l, 'contactado', me.nombre); push(fire(db, l, 'etapa')); } } }
        l.actualizado = now;
        return { lead: l };
      });
      return json(res, 200, { ok: true, ...r });
    }

    if (a === 'lead_bulk') {
      if (!can(me, 'asignar')) deny();
      const r = await commit((db, push) => {
        let n = 0;
        for (const id of (d.ids || []).slice(0, 500)) {
          const l = db.leads.find(x => x.id === id); if (!l) continue; fixLead(l);
          if ('responsable_id' in (d.patch || {})) { const u = db.users.find(x => x.id === d.patch.responsable_id); l.responsable_id = u?.id || ''; l.asignado_t = new Date().toISOString(); l.tareas.forEach(t => { if (!t.hecha) t.asignado = l.responsable_id; }); hist(l, 'cambio', `Responsable: ${u?.nombre || 'sin asignar'}`, me.nombre); }
          if (d.patch?.etapa && setEtapa(l, d.patch.etapa, me.nombre)) { syncSitio(db, l); push(fire(db, l, 'etapa')); }
          n++;
        }
        return { n };
      });
      return json(res, 200, { ok: true, ...r });
    }

    if (a === 'lead_delete') {
      if (!can(me, 'eliminar')) deny();
      await tx(db => { db.leads = db.leads.filter(l => l.id !== d.id); db.quotes = db.quotes.filter(q => q.lead_id !== d.id); return true; });
      return json(res, 200, { ok: true });
    }

    if (a === 'import') {
      if (!can(me, 'importar')) deny();
      const canal = CANALES[d.canal] ? d.canal : 'otro';
      const r = await commit((db, push) => {
        let nuevos = 0, existentes = 0, omitidos = 0;
        for (const row of (d.rows || []).slice(0, 2000)) {
          if (!clean(row.nombre) || (!normTel(row.telefono) && !normMail(row.email))) { omitidos++; continue; }
          const resp = db.users.some(u => u.id === d.responsable_id) ? d.responsable_id : '';
          const { lead, nuevo } = upsertLead(db, { ...row, responsable_id: resp, campana: row.campana || d.campana, origen: { utm_source: canal, utm_campaign: clean(row.campana || d.campana, 80) } }, { canal, autor: me.nombre, txt: `Importado por ${me.nombre}` });
          if (row.nota) { lead.notas.push({ t: new Date().toISOString(), txt: clean(row.nota, 2000), autor: me.nombre }); }
          if (row.fecha && /^\d{4}-\d{2}-\d{2}/.test(row.fecha) && nuevo) lead.creado = new Date(row.fecha).toISOString();
          if (nuevo) { nuevos++; if (d.automatizar) push(fire(db, lead, 'lead_nuevo')); } else existentes++;
        }
        return { nuevos, existentes, omitidos };
      });
      return json(res, 200, { ok: true, ...r });
    }

    if (a === 'wa_send') {
      const l = db.leads.find(x => x.id === d.id); if (!l || !canEdit(me, l)) deny();
      const r = await sendBrochure(l);
      if (r === 'off') return json(res, 200, { ok: false, error: 'La API de WhatsApp Business todavía no está configurada' });
      const out = await tx(db => { const x = db.leads.find(y => y.id === d.id); hist(x, 'whatsapp', 'Brochure enviado por WhatsApp (API)', me.nombre); x.historial.at(-1).bro = true; firstContact(x, me); return { lead: x }; });
      return json(res, 200, { ok: true, ...out });
    }

    // ---------- mensajes directos (Instagram y Messenger) ----------
    if (a.startsWith('dm_')) {
      if (!mensajeriaOn()) return json(res, 200, { ok: false, falta: true, error: 'Falta la clave de Zernio (ZERNIO_API_KEY)' });
      const ext = async p => { try { return await p; } catch (e) { throw new E(502, e.message); } };
      if (a === 'dm_list') {
        const r = await ext(dmListar(db.dm_bot));
        const conversaciones = r.conversaciones.filter(c => dmVe(db, me, c.key)).map(c => {
          const l = dmLead(db, c.key), ok = db.dm_ok?.[c.key];
          return { ...c, lead_id: l?.id || '', pendiente: !!c.pendiente && !(ok && ok >= c.t) };
        });
        return json(res, 200, { ok: true, conversaciones, avisos: r.avisos });
      }
      // Respuestas automáticas: ver y editar los textos, encender o apagar, y probar sin enviar nada.
      if (a.startsWith('dm_auto')) {
        if (!can(me, 'automatizaciones')) deny();
        const host = clean(req.headers['x-forwarded-host'] || req.headers.host, 120), base = (/^localhost/.test(host) ? 'http://' : 'https://') + host;
        const ver = x => { const c = autoConf(x); return { activo: c.activo, crear: c.crear, msgs: TEMAS.map(t => ({ id: t.id, n: t.n, cuando: t.cuando, original: t.txt, ...c.msgs[t.id] })) }; };
        if (a === 'dm_auto') return json(res, 200, { ok: true, ...ver(db) });
        if (a === 'dm_auto_probar') {
          const c = { msgs: Object.fromEntries(Object.entries(limpiarMsgs(d.msgs)).map(([k, v]) => [k, { on: v.on, txt: v.txt || TEMAS.find(t => t.id === k).txt }])) };
          return json(res, 200, { ok: true, ...decidir(clean(d.txt, 1000), c, variables(db, db.config.dm_auto?.base || base), { conocido: !d.primero }) });
        }
        if (a === 'dm_auto_guardar') {
          const r = await tx(x => { const c = x.config.dm_auto = x.config.dm_auto || {}; c.msgs = limpiarMsgs(d.msgs, c.msgs); c.crear = d.crear !== false; return ver(x); });
          return json(res, 200, { ok: true, ...r });
        }
        if (a === 'dm_auto_activar') {
          const poner = (activo, id) => tx(x => { x.config.dm_auto = { ...x.config.dm_auto, activo, base, por: me.nombre, desde: new Date().toISOString() }; x.secretos = x.secretos || {}; if (id) x.secretos.dm_webhook = id; return ver(x); });
          const wid = db.secretos?.dm_webhook;
          if (!d.activo) { const r = await poner(false); await desconectar(wid); return json(res, 200, { ok: true, ...r }); }
          const k = await ext(conectar(wid, base)), r = await poner(!k.error, k.id);
          return json(res, 200, { ok: !k.error, error: k.error, ...r });
        }
        return json(res, 400, { ok: false });
      }
      if (!keyOk(d.key) || !dmVe(db, me, d.key)) deny();
      const [red, pid] = d.key.split(':'), persona = can(me, 'ver_todo') ? '' : pid;
      if (a === 'dm_hilo') {
        const r = await ext(dmHilo(red, d.conv, persona, db.dm_bot?.[d.key]?.txt));
        const { telefono, email } = r.escritos;
        const s = !dmLead(db, d.key) && (telefono || email) ? db.leads.find(l => canSee(me, l) && ((telefono && l.telefono === telefono) || (email && l.email === email))) : null;
        return json(res, 200, { ok: true, ...r, sugerido: s?.id || '' });
      }
      if (a === 'dm_ok') {
        if (!can(me, 'editar')) deny();
        await tx(db => { db.dm_ok = db.dm_ok || {}; db.dm_ok[d.key] = new Date().toISOString(); return true; });
        return json(res, 200, { ok: true });
      }
      if (a === 'dm_vincular') {
        const r = await tx(db => {
          const l = db.leads.find(x => x.id === d.lead_id); if (!l || !canEdit(me, l)) deny();
          if (d.quitar) { l.dm = (l.dm || []).filter(x => x.key !== d.key); hist(l, 'cambio', `Conversación de ${redN(red)} desvinculada`, me.nombre); }
          else dmVincular(db, l, d, me.nombre);
          return { lead: l };
        });
        return json(res, 200, { ok: true, ...r });
      }
      if (a === 'dm_enviar') {
        const act = dmLead(db, d.key); if (!can(me, 'editar') || (act && !canEdit(me, act))) deny();
        const txt = String(d.txt || '').trim();
        if (!txt) throw new E(400, 'Escribe un mensaje');
        if (txt.length > 1000) throw new E(400, 'El mensaje supera los 1.000 caracteres');
        if (!/^[\w-]{16,64}$/.test(d.idem || '')) throw new E(400, 'Falta el identificador del envío');
        await ext(dmResponder(red, d.conv, txt, d.idem, persona));
        // El mensaje ya salió: si falla la anotación en la ficha no se informa como error, para que nadie lo mande dos veces.
        const r = act ? await commit((db, push) => {
          const l = dmLead(db, d.key); if (!l) return {}; fixLead(l);
          hist(l, 'actividad', `${redN(red)}: ${clean(txt, 400)}`, me.nombre); l.historial.at(-1).act = 'otro';
          firstContact(l, me); if (l.etapa === 'nuevo') { setEtapa(l, 'contactado', me.nombre); push(fire(db, l, 'etapa')); }
          l.actualizado = new Date().toISOString();
          return { lead: l };
        }).catch(e => { console.error('DM_FICHA', e.message); return {}; }) : {};
        return json(res, 200, { ok: true, ...r });
      }
      return json(res, 400, { ok: false });
    }

    // ---------- cotizaciones ----------
    if (a === 'quote_save') {
      if (!can(me, 'cotizar')) deny();
      const r = await commit(db => {
        const l = db.leads.find(x => x.id === d.lead_id); if (!l || !canEdit(me, l)) deny();
        const s = db.config.sitios.find(x => x.id === d.sitio_id); if (!s) throw new E(400, 'Elige un sitio');
        const P = db.config.pago, c = d.cond || {};
        const num = v => (v === '' || v == null || isNaN(+v) ? undefined : +v);
        const cond = Object.fromEntries(Object.keys(P).filter(k => !['dctoMaxVendedor', 'dctoTope'].includes(k)).map(k => [k, k === 'borrador' ? (c.borrador ?? P.borrador) : (num(c[k]) ?? P[k])]));
        cond.forma = ['contado', 'directo', 'hipotecario'].includes(c.forma) ? c.forma : ''; // forma de pago elegida en el cotizador ('' = muestra las tres)
        const precio = num(d.precio_uf) ?? s.uf;
        const cli = d.cliente || {};
        const now = new Date().toISOString(), fecha = clean(d.fecha, 10) || today();
        let q = d.id && db.quotes.find(x => x.id === d.id);
        if (q && !['borrador', 'por_aprobar'].includes(q.estado)) throw new E(400, 'Esta cotización ya se envió. Crea una nueva versión.');
        const max = +P.dctoMaxVendedor || 0, dLista = s.uf ? (1 - precio / s.uf) * 100 : 0; // descuento sobre lista, en %
        const necesitaOk = (cond.dcto > max + 1e-9 || dLista > max + 0.01) && !can(me, 'aprobar');
        const v = db.users.find(u => u.id === l.responsable_id) || me;
        const data = {
          lead_id: l.id, sitio_id: s.id, sitio: { ...s }, precio_uf: precio, cond, fecha, vence: addDays(fecha, cond.validez),
          cliente: { nombre: clean(cli.nombre, 60), apellido: clean(cli.apellido, 60), rut: clean(cli.rut, 14), tel: clean(cli.tel, 20), mail: normMail(cli.mail) },
          ejecutivo: { nombre: clean(d.ejecutivo?.nombre, 60) || db.config.empresa.ejecutivo || v.nombre, wa: clean(d.ejecutivo?.wa, 20) || (db.config.empresa.ejecutivo ? db.config.empresa.wa : v.telefono) || db.config.empresa.wa, mail: clean(d.ejecutivo?.mail, 80) || db.config.empresa.email },
          notas: clean(d.notas, 600), estado: necesitaOk ? 'por_aprobar' : 'borrador',
        };
        if (q) { Object.assign(q, data); q.historial.push({ t: now, txt: `Editada por ${me.nombre}` }); }
        else {
          const y = fecha.slice(0, 4); db.seq.cot = (db.seq.cot || 0) + 1; db.seq.anio = y;
          q = { id: 'q' + rid(5), num: `${PROYECTO.prefijoCot || 'COT'}-${y}-${String(db.seq.cot).padStart(3, '0')}`, token: rid(12), creado: now, autor_id: me.id, vistas: [], historial: [{ t: now, txt: `Creada por ${me.nombre}` }], ...data };
          db.quotes.push(q);
          hist(l, 'cotizacion', `Cotización ${q.num} · sitio ${s.id} · UF ${precio}${necesitaOk ? ' (espera aprobación)' : ''}`, me.nombre);
        }
        if (cli.rut && !l.rut) l.rut = clean(cli.rut, 14);
        l.sitio = s.id;
        return { quote: q, lead: l };
      });
      return json(res, 200, { ok: true, ...r });
    }

    if (a === 'quote_state') {
      const r = await commit(async (db, push) => {
        const q = db.quotes.find(x => x.id === d.id); if (!q) throw new E(404, 'No existe');
        const l = db.leads.find(x => x.id === q.lead_id); if (!l || !canEdit(me, l) || !can(me, 'cotizar')) deny();
        const now = new Date().toISOString(), e = d.estado;
        if (!QEST.includes(e)) throw new E(400, 'Estado no válido');
        if (e === 'borrador' && q.estado === 'por_aprobar') { if (!can(me, 'aprobar')) deny('Solo jefatura o administración aprueban'); q.aprobada_por = me.nombre; q.historial.push({ t: now, txt: `Aprobada por ${me.nombre}` }); q.estado = 'borrador'; hist(l, 'cotizacion', `Cotización ${q.num} aprobada`, me.nombre); return { quote: q, lead: l }; }
        if (e === 'enviada') {
          if (q.estado === 'por_aprobar') throw new E(400, 'Falta la aprobación del descuento');
          if (!['borrador', 'enviada', 'vista'].includes(q.estado)) throw new E(400, 'No se puede enviar en este estado');
          const first = q.estado === 'borrador';
          q.estado = 'enviada'; q.enviada_t = q.enviada_t || now; q.historial.push({ t: now, txt: `Enviada por ${clean(d.via, 20) || 'WhatsApp'} (${me.nombre})` });
          hist(l, 'cotizacion', `Cotización ${q.num} enviada por ${clean(d.via, 20) || 'WhatsApp'}`, me.nombre); firstContact(l, me);
          if (['nuevo', 'contactado', 'visita_agendada', 'visito'].includes(l.etapa)) { setEtapa(l, 'negociacion', me.nombre); push(fire(db, l, 'etapa')); }
          if (first) push(fire(db, l, 'cotizacion_enviada', { ref: q.id }));
          if (d.via === 'email') {
            if (!q.cliente.mail && !l.email) throw new E(400, 'El cliente no tiene email');
            const v = vars(db, l, { quote: q }); const p = db.config.plantillas.find(x => x.id === 'em_cotizacion');
            push([{ kind: 'email', lead: l.id, to: q.cliente.mail || l.email, subject: render(p?.asunto, v), text: render(p?.texto, v), label: 'Cotización ' + q.num, replyTo: me.email }]);
          }
        } else {
          q.estado = e; q.historial.push({ t: now, txt: `${e[0].toUpperCase() + e.slice(1)} (${me.nombre})` });
          hist(l, 'cotizacion', `Cotización ${q.num}: ${e}`, me.nombre);
          const s = db.config.sitios.find(x => x.id === q.sitio_id);
          if (e === 'aceptada') { if (s && s.estado === 'disponible') { s.estado = 'reservado'; s.lead_id = l.id; } l.valor = String(q.precio_uf); if (setEtapa(l, 'reserva', me.nombre)) push(fire(db, l, 'etapa')); }
          if (['anulada', 'rechazada'].includes(e) && s && s.lead_id === l.id && s.estado === 'reservado') { s.estado = 'disponible'; delete s.lead_id; }
        }
        return { quote: q, lead: l };
      });
      return json(res, 200, { ok: true, ...r });
    }

    // ---------- planilla de Meta → CRM: script listo para pegar, con clave propia ----------
    if (a === 'entradas_reintentar') {
      if (!can(me, 'config')) deny();
      const r = await reintentarPendientes(100);
      return json(res, 200, { ok: true, ...r, pendientes: await contarPendientes() });
    }
    if (a === 'planilla_script') {
      if (!can(me, 'config')) deny();
      const clave = await tx(db => { db.secretos = db.secretos || {}; if (!db.secretos.planilla || d.nueva) db.secretos.planilla = 'pl_' + rid(16); return db.secretos.planilla; });
      const url = (process.env.PUBLIC_URL || ('https://' + req.headers.host)).replace(/\/+$/, '');
      return json(res, 200, { ok: true, script: planillaScript(url, clave), nueva: !!d.nueva });
    }

    // ---------- análisis de marketing ----------
    if (a === 'mkt_import') {
      if (!can(me, 'campanas')) deny();
      if (!MKT_TIPOS[d.tipo]) return json(res, 400, { ok: false, error: 'Tipo de dato no válido' });
      const r = await tx(db => ({ ...mktUpsert(db, d.tipo, d.rows, d.fuente === 'csv' ? 'csv' : 'manual', !!d.reemplazar), marketing: db.marketing }));
      return json(res, 200, { ok: true, ...r });
    }
    if (a === 'mkt_delete') {
      if (!can(me, 'campanas')) deny();
      const r = await tx(db => ({ n: mktBorrar(db, d.tipo, d.keys, d.todo === true), marketing: db.marketing }));
      return json(res, 200, { ok: true, ...r });
    }
    if (a === 'mkt_sync') {
      if (!can(me, 'campanas')) deny();
      const p = await mktPull();
      if (!p.length) return json(res, 200, { ok: false, error: 'No hay conectores configurados todavía' });
      const r = await tx(db => ({ res: mktApply(db, p), marketing: db.marketing }));
      return json(res, 200, { ok: true, ...r });
    }

    // ---------- asistente de ventas (Claude) ----------
    if (a === 'coach_pauta') {
      const eq = !!d.equipo && can(me, 'ver_todo');
      const mios = db.leads.filter(l => eq || l.responsable_id === me.id).map(fixLead);
      const txt = await pautaDia(db, me, mios, eq);
      await tx(db => { db.coach = db.coach || {}; db.coach[me.id] = { fecha: today(), t: new Date().toISOString(), txt }; return true; }).catch(e => console.error('COACH', e.message));
      return json(res, 200, { ok: true, txt, t: new Date().toISOString() });
    }
    if (a === 'coach_ask') {
      const lead = d.lead_id ? db.leads.find(x => x.id === d.lead_id) : null;
      if (d.lead_id && (!lead || !canSee(me, lead))) deny();
      if (!clean(d.pregunta)) return json(res, 400, { ok: false, error: 'Escribe tu pregunta' });
      const eq = can(me, 'ver_todo') && (!!d.equipo || !db.leads.some(l => l.responsable_id === me.id && !['vendido', 'perdido'].includes(l.etapa)));
      const cartera = lead ? [] : db.leads.filter(l => eq ? canSee(me, l) : l.responsable_id === me.id).map(fixLead);
      const txt = await consejo(db, me, { pregunta: d.pregunta, lead: lead && fixLead(lead), hist: Array.isArray(d.hist) ? d.hist : [], cartera, equipo: eq });
      return json(res, 200, { ok: true, txt });
    }

    // ---------- usuarios ----------
    if (a === 'user_save') {
      if (!can(me, 'usuarios')) deny();
      const r = await tx(db => {
        const email = normMail(d.email); if (!d.nombre || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new E(400, 'Nombre y email válidos');
        if (!ROLES[d.rol]) throw new E(400, 'Rol no válido');
        if (db.users.some(u => u.email === email && u.id !== d.id)) throw new E(400, 'Ya existe un usuario con ese email');
        let u = d.id && db.users.find(x => x.id === d.id);
        if (!u) { if (String(d.password || '').length < 8) throw new E(400, 'La contraseña inicial debe tener al menos 8 caracteres'); u = { id: 'u' + rid(4), creado: new Date().toISOString(), sv: 0 }; db.users.push(u); }
        const admins = db.users.filter(x => ['admin', 'dueno'].includes(x.rol) && x.activo !== false && x.id !== u.id).length;
        if (u.id === me.id && (d.activo === false || !['admin', 'dueno'].includes(d.rol)) && !admins) throw new E(400, 'Debe quedar al menos un administrador activo');
        Object.assign(u, { nombre: clean(d.nombre, 60), email, rol: d.rol, telefono: clean(d.telefono, 20), activo: d.activo !== false });
        if (d.password) { if (String(d.password).length < 8) throw new E(400, 'Mínimo 8 caracteres'); Object.assign(u, hashPw(d.password)); u.sv = (u.sv || 0) + 1; }
        if (u.activo === false) u.sv = (u.sv || 0) + 1;
        return { user: pubUser(u), users: db.users.map(pubUser) };
      });
      return json(res, 200, { ok: true, ...r });
    }
    if (a === 'my_password') {
      if (String(d.nueva || '').length < 8) return json(res, 400, { ok: false, error: 'Mínimo 8 caracteres' });
      if (!checkPw(me, d.actual)) { await sleep(600); return json(res, 400, { ok: false, error: 'La contraseña actual no coincide' }); }
      const u = await tx(db => { const u = db.users.find(x => x.id === me.id); Object.assign(u, hashPw(d.nueva)); u.sv = (u.sv || 0) + 1; return u; });
      return json(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(u) });
    }

    // ---------- configuración ----------
    if (a === 'config_save') {
      const need = { sitios: 'sitios', pago: 'sitios', plantillas: 'plantillas', automatizaciones: 'automatizaciones', campanas: 'campanas', asignacion: 'asignar', empresa: 'config', motivos: 'config', autor: 'config', coach: 'aprobar' }[d.key];
      if (!need || !can(me, need)) deny();
      const v = d.value;
      const r = await tx(db => {
        const c = db.config;
        if (d.key === 'sitios') c.sitios = (v || []).map(s => ({ id: clean(s.id, 12), sector: clean(s.sector, 30), m2: +s.m2 || 0, uf: +s.uf || 0, plano: clean(s.plano, 8), x: +s.x || 50, y: +s.y || 50, estado: ['disponible', 'reservado', 'vendido', 'bloqueado'].includes(s.estado) ? s.estado : 'disponible', ...(s.lead_id ? { lead_id: clean(s.lead_id, 40) } : {}) })).filter(s => s.id);
        if (d.key === 'pago') Array.from(new Set(Object.keys(c.pago).concat(['dctoTope']))).forEach(k => { if (!(k in (v || {})) || ['uf_fecha', 'uf_fuente'].includes(k)) return; c.pago[k] = ['borrador', 'ufAuto'].includes(k) ? !!v[k] : (+v[k] || 0); });
        if (d.key === 'plantillas') { const prev = Object.fromEntries((c.plantillas || []).map(x => [x.id, x])); c.plantillas = (v || []).map(p => ({ id: clean(p.id, 30) || 'p' + rid(3), canal: p.canal === 'email' ? 'email' : 'whatsapp', nombre: clean(p.nombre, 60), asunto: clean(p.asunto, 120), texto: String(p.texto || '').slice(0, 2000), meta: clean(p.meta, 60), sinBrochure: String(p.sinBrochure ?? prev[p.id]?.sinBrochure ?? '').slice(0, 2000) || undefined, grupo: clean(p.grupo ?? prev[p.id]?.grupo, 20) || undefined })).filter(p => p.nombre); }
        if (d.key === 'automatizaciones') c.automatizaciones = (v || []).map(r => ({ id: clean(r.id, 30) || 'a' + rid(3), nombre: clean(r.nombre, 80), activa: !!r.activa, trigger: TRIGGERS[r.trigger] ? r.trigger : 'lead_nuevo', etapa: ETAPAS.includes(r.etapa) ? r.etapa : undefined, dias: r.dias === 0 || r.dias === '0' ? 0 : (+r.dias || undefined), etapas: (r.etapas || []).filter(e => ETAPAS.includes(e)), detener: !!r.detener, filtro: { canal: (r.filtro?.canal || []).filter(x => CANALES[x]), temperatura: (r.filtro?.temperatura || []).filter(x => ['caliente', 'tibio', 'frio'].includes(x)) }, pasos: (r.pasos || []).slice(0, 10).map(p => ({ espera: Math.max(0, +p.espera || 0), accion: ACCIONES[p.accion] ? p.accion : 'tarea', plantilla: clean(p.plantilla, 30), txt: clean(p.txt, 200), tipo: clean(p.tipo, 20), etapa: ETAPAS.includes(p.etapa) ? p.etapa : undefined, si: CONDICIONES[p.si] ? p.si : undefined })) })).filter(r => r.nombre);
        if (d.key === 'campanas') c.campanas = (v || []).map(x => ({ id: clean(x.id, 30) || 'c' + rid(3), nombre: clean(x.nombre, 80), canal: CANALES[x.canal] ? x.canal : 'meta', utm: clean(x.utm, 80), inicio: clean(x.inicio, 10), fin: clean(x.fin, 10), inversion: +x.inversion || 0, notas: clean(x.notas, 300) })).filter(x => x.nombre);
        if (d.key === 'asignacion') c.asignacion = { ...c.asignacion, roles: (v?.roles || []).filter(r => ROLES[r]) };
        if (d.key === 'empresa') c.empresa = { email: clean(v?.email, 80), wa: clean(v?.wa, 20), ejecutivo: clean(v?.ejecutivo, 60) };
        if (d.key === 'autor') c.autor = { nombre: clean(v?.nombre, 60), lema: clean(v?.lema, 80), instagram: clean(String(v?.instagram || '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[@\/\s]/g, ''), 40) };
        if (d.key === 'coach') c.coach_notas = String(v || '').slice(0, 6000);
        if (d.key === 'motivos') c.motivos = (v || []).map(x => clean(x, 60)).filter(Boolean);
        return { config: c };
      });
      return json(res, 200, { ok: true, ...r });
    }
    if (a === 'auto_run') {
      if (!can(me, 'automatizaciones')) deny();
      const r = await commit((db, push) => { const t = tick(db); push(t.fx); return { cambios: t.cambios, envios: t.fx.length }; });
      return json(res, 200, { ok: true, ...r });
    }
    // ---------- avisos push en este dispositivo (cada usuario activa los suyos) ----------
    if (a === 'push_sub') {
      try { await tx(x => { guardarSub(x, me, d.sub, d.disp); return true; }); } catch (e) { return json(res, 400, { ok: false, error: e.message }); }
      db = await load(); return json(res, 200, { ok: true, dispositivos: misDispositivos(db, me) });
    }
    if (a === 'push_unsub') {
      await tx(x => { borrarSub(x, me, d.endpoint); return true; });
      db = await load(); return json(res, 200, { ok: true, dispositivos: misDispositivos(db, me) });
    }
    if (a === 'push_test') {
      const r = await pushPrueba(db, me);
      return json(res, 200, { ok: r.enviados > 0, ...r, error: r.enviados ? '' : 'No hay dispositivos con avisos activos' });
    }
    if (a === 'test_email') {
      if (!can(me, 'config')) deny();
      const r = await sendEmail({ to: me.email, subject: `Prueba del CRM ${PROYECTO.corto}`, text: 'Si lees esto, los correos del CRM funcionan.' });
      return json(res, 200, { ok: r === 'ok', error: r === 'off' ? 'Falta RESEND_API_KEY en Vercel' : '' });
    }
    return json(res, 400, { ok: false, error: 'accion' });
  } catch (e) {
    if (e instanceof E) return json(res, e.code, { ok: false, error: e.message });
    if (e.code === 503) return json(res, 200, { ok: false, error: e.message, sin_ia: true });
    console.error('CRM', a, e);
    if (/^coach_/.test(a)) return json(res, 200, { ok: false, error: 'El asistente no respondió (' + String(e.status || e.message).slice(0, 80) + '). Intenta de nuevo en un momento.' });
    return json(res, 500, { ok: false, error: e.message });
  }
}

function syncSitio(db, l) {
  const s = db.config.sitios.find(x => x.id === l.sitio); if (!s) return;
  if (l.etapa === 'vendido') { s.estado = 'vendido'; s.lead_id = l.id; }
  if (l.etapa === 'reserva' && s.estado === 'disponible') { s.estado = 'reservado'; s.lead_id = l.id; }
  if (l.etapa === 'perdido' && s.lead_id === l.id && s.estado === 'reservado') { s.estado = 'disponible'; delete s.lead_id; }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
function bootData(db, me) {
  const leads = db.leads.filter(l => canSee(me, l)).map(fixLead);
  const ids = new Set(leads.map(l => l.id));
  return {
    ok: true, version: db.meta.version, me: { ...pubUser(me), perms: perms(me) },
    roles: ROLES, users: db.users.map(pubUser), etapas: ETAPAS, etapa_n: ETAPA_N, canales: CANALES, labels: LABEL, proyecto: PANTALLA, triggers: TRIGGERS, acciones: ACCIONES, condiciones: CONDICIONES,
    config: db.config, leads, quotes: db.quotes.filter(q => ids.has(q.lead_id)), integraciones: { ...INTEG(), ia: aiOn() }, ultimo_tick: db.meta.ultimo_tick, planilla_ultimo: db.meta.planilla_ultimo || null, web_ultimo: db.meta.web_ultimo || null, migrados: db.meta.migrados,
    prioridad: priorities(db, leads), pauta: (db.coach || {})[me.id] || null, modelo: MODEL,
    brk: Object.fromEntries(leads.map(l => [l.id, brochureKey(l.id)])), // link al brochure personal de cada lead
    marketing: can(me, 'reportes') ? { ...db.marketing, conectores: CONECTORES() } : null,
  };
}

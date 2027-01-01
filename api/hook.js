// /api/hook?a=...: entradas públicas o de máquinas.
//   cron  · tarea diaria de Vercel (automatizaciones, vencimientos y respaldo)
//   cot   · cotización pública para el cliente (?id=&k=)
//   meta  · webhook de formularios de Meta Lead Ads (Facebook / Instagram)
//   wa    · webhook de WhatsApp Business (mensajes entrantes)
//   dm    · aviso de Zernio: mensaje nuevo de Instagram o Messenger (respuestas automáticas)
//   mkt   · métricas de marketing desde otra máquina (Adspirer, Make, Zapier, Apps Script) con x-api-key = INGEST_KEY
import crypto from 'node:crypto';
import { json, rawBody, qp, clean, normTel, today, chatLead, ufHoy, aplicarUf } from './_lib.js';
import { mapearRespuestas, PROYECTO } from './_proyecto.js';
import { load, tx, backup, upsertLead, hist, fixLead } from './_db.js';
import { tick, fire, runFx, applyFxLog } from './_auto.js';
import { digest } from './_coach.js';
import { pushLead } from './_push.js';
import { firmaOk, recibir } from './_respuestas.js';
import { reintentarPendientes } from './lead.js';
import { upsert as mktUpsert, pull as mktPull, applyPull as mktApply, TIPOS as MKT_TIPOS, FUENTES as MKT_FUENTES } from './_marketing.js';

const okSig = (raw, sig) => {
  const sec = process.env.META_APP_SECRET; if (!sec) return true; // sin secreto configurado no se verifica
  const want = 'sha256=' + crypto.createHmac('sha256', sec).update(raw).digest('hex');
  return typeof sig === 'string' && sig.length === want.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want));
};
const verify = (req, res) => {
  const tok = process.env.META_VERIFY_TOKEN;
  if (tok && qp(req, 'hub.mode') === 'subscribe' && qp(req, 'hub.verify_token') === tok) { res.statusCode = 200; return res.end(String(qp(req, 'hub.challenge') || '')); }
  return json(res, 403, { ok: false });
};

export default async function handler(req, res) {
  const a = qp(req, 'a');
  try {
    if (a === 'cron') {
      const auth = req.headers.authorization || '';
      if (process.env.CRON_SECRET ? auth !== 'Bearer ' + process.env.CRON_SECRET : !/vercel-cron/i.test(req.headers['user-agent'] || '')) return json(res, 401, { ok: false });
      let fx = []; const uf = await ufHoy();
      const r = await tx(db => { aplicarUf(db, uf); const t = tick(db); fx = t.fx; if (db.meta.resumen_diario !== today()) { db.meta.resumen_diario = today(); fx = fx.concat(digest(db)); } return { cambios: t.cambios }; });
      const logs = await runFx(fx); if (logs.length) await tx(db => { applyFxLog(db, logs); return true; });
      // Métricas de marketing de los conectores que estén configurados (Meta Ads, GA4, Clarity).
      const mp = await mktPull().catch(e => { console.error('MKT', e.message); return []; });
      const mkt = mp.length ? await tx(db => mktApply(db, mp)).catch(e => ({ error: e.message })) : 'sin conectores';
      // Leads que no se alcanzaron a guardar (base ocupada, corte de Vercel): se reintentan aquí.
      const rein = await reintentarPendientes(100).catch(e => ({ error: e.message }));
      const b = await backup().catch(e => 'error ' + e.message);
      console.log('CRON', JSON.stringify(r), 'envios', fx.length, 'respaldo', b, 'marketing', JSON.stringify(mkt), 'reintento', JSON.stringify(rein));
      return json(res, 200, { ok: true, ...r, envios: fx.length, respaldo: b, marketing: mkt, reintento: rein });
    }

    if (a === 'mkt') {
      if (req.method !== 'POST') return json(res, 405, { ok: false });
      const want = process.env.INGEST_KEY || '', got = String(req.headers['x-api-key'] || '');
      if (!want || got.length !== want.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want))) return json(res, 401, { ok: false });
      const d = JSON.parse(await rawBody(req) || '{}');
      if (!MKT_TIPOS[d.tipo]) return json(res, 400, { ok: false, error: 'tipo debe ser ads, web o clarity' });
      const fuente = MKT_FUENTES.includes(d.fuente) ? d.fuente : 'externo';
      const r = await tx(db => { const out = mktUpsert(db, d.tipo, d.rows, fuente, !!d.reemplazar); db.marketing.sync[fuente] = { t: new Date().toISOString(), ok: true, filas: out.cargadas }; return out; });
      return json(res, 200, { ok: true, ...r });
    }

    if (a === 'cot') {
      const id = qp(req, 'id'), k = qp(req, 'k'), interno = qp(req, 'i') === '1';
      const db = await load();
      const q = db.quotes.find(x => x.id === id);
      if (!q || !k || q.token.length !== String(k).length || !crypto.timingSafeEqual(Buffer.from(q.token), Buffer.from(String(k))) || q.estado === 'anulada') return json(res, 404, { ok: false });
      if (!interno && req.method === 'GET' && !/bot|crawl|preview|facebookexternalhit|whatsapp/i.test(req.headers['user-agent'] || '')) {
        await tx(db => {
          const x = db.quotes.find(y => y.id === id); if (!x) return true;
          x.vistas = (x.vistas || []).concat(new Date().toISOString()).slice(-50);
          if (x.estado === 'enviada') { x.estado = 'vista'; x.historial.push({ t: new Date().toISOString(), txt: 'El cliente abrió la cotización' }); const l = db.leads.find(y => y.id === x.lead_id); if (l) hist(l, 'cotizacion', `El cliente abrió la cotización ${x.num}`); }
          return true;
        }).catch(e => console.error('VISTA', e.message));
      }
      const { token, historial, vistas, autor_id, lead_id, notas, aprobada_por, ...pub } = q;
      return json(res, 200, { ok: true, quote: pub, empresa: db.config.empresa, proyecto: { nombre: PROYECTO.nombre, lugar: PROYECTO.lugar, instagram: PROYECTO.instagram, web: PROYECTO.web } });
    }

    if (a === 'meta') {
      if (req.method === 'GET') return verify(req, res);
      const raw = await rawBody(req);
      if (!okSig(raw, req.headers['x-hub-signature-256'])) return json(res, 401, { ok: false });
      const body = JSON.parse(raw || '{}'), token = process.env.META_PAGE_TOKEN;
      const ids = []; (body.entry || []).forEach(e => (e.changes || []).forEach(c => { if (c.field === 'leadgen' && c.value?.leadgen_id) ids.push(c.value); }));
      for (const v of ids) {
        let fields = {}, info = {};
        if (token) {
          const r = await fetch(`https://graph.facebook.com/v21.0/${v.leadgen_id}?fields=field_data,created_time,ad_name,adset_name,campaign_name,form_id,platform&access_token=${encodeURIComponent(token)}`);
          info = await r.json().catch(() => ({}));
          (info.field_data || []).forEach(f => { fields[f.name] = (f.values || []).join(', '); });
        }
        const nombre = fields.full_name || [fields.first_name, fields.last_name].filter(Boolean).join(' ') || 'Lead Meta ' + v.leadgen_id;
        const { claves, resto } = mapearRespuestas(Object.fromEntries(Object.entries(fields).filter(([k]) => !['full_name', 'first_name', 'last_name', 'phone_number', 'email'].includes(k)).map(([k, x]) => [clean(k, 60), clean(x, 200)])));
        const respuestas = resto;
        let fx = [], nuevoLead = null;
        await tx(db => {
          fx = []; nuevoLead = null;
          const { lead, nuevo } = upsertLead(db, { nombre, telefono: fields.phone_number, email: fields.email, ...claves, respuestas, campana: info.campaign_name || v.campaign_id || '', origen: { utm_source: info.platform === 'ig' ? 'instagram' : 'facebook', utm_medium: 'lead_ads', utm_campaign: info.campaign_name || '', utm_content: info.ad_name || v.ad_id || '', form_id: v.form_id || '', leadgen_id: v.leadgen_id } }, { canal: 'meta', txt: `Formulario de Meta${info.campaign_name ? ' · ' + info.campaign_name : ''}` });
          if (nuevo) { fx = fire(db, lead, 'lead_nuevo'); nuevoLead = structuredClone(lead); }
          fx.push({ kind: 'chat', lead: lead.id, text: chatLead(lead) });
          return true;
        });
        if (nuevoLead) await pushLead(nuevoLead);
        const logs = await runFx(fx); if (logs.length) await tx(db => { applyFxLog(db, logs); return true; });
      }
      return json(res, 200, { ok: true, n: ids.length });
    }

    if (a === 'dm') {
      if (req.method !== 'POST') return json(res, 405, { ok: false });
      const raw = await rawBody(req);
      if (!firmaOk(req.headers, raw)) return json(res, 401, { ok: false });
      const r = await recibir(JSON.parse(raw));
      console.log('DM', r);
      return json(res, 200, { ok: true, r });
    }

    if (a === 'wa') {
      if (req.method === 'GET') return verify(req, res);
      const raw = await rawBody(req);
      if (!okSig(raw, req.headers['x-hub-signature-256'])) return json(res, 401, { ok: false });
      const body = JSON.parse(raw || '{}'); const msgs = [];
      (body.entry || []).forEach(e => (e.changes || []).forEach(c => {
        const v = c.value || {}; const names = Object.fromEntries((v.contacts || []).map(x => [x.wa_id, x.profile?.name]));
        (v.messages || []).forEach(m => msgs.push({ tel: normTel(m.from), nombre: names[m.from] || '', txt: m.text?.body || m.button?.text || m.interactive?.button_reply?.title || `[${m.type}]` }));
      }));
      if (msgs.length) {
        let fx = [], nuevos = [];
        await tx(db => {
          fx = []; nuevos = [];
          for (const m of msgs) {
            const { lead, nuevo } = upsertLead(db, { nombre: m.nombre || 'WhatsApp ' + m.tel, telefono: m.tel }, { canal: 'whatsapp', txt: 'Escribió por WhatsApp' });
            fixLead(lead); hist(lead, 'whatsapp_in', `Cliente: ${clean(m.txt, 400)}`);
            lead.wa_ultimo_in = new Date().toISOString();
            if (nuevo) { fx.push(...fire(db, lead, 'lead_nuevo')); nuevos.push(lead); }
            else if (lead.responsable_id) lead.tareas.push({ id: crypto.randomBytes(4).toString('hex'), tipo: 'whatsapp', txt: 'Responder WhatsApp del cliente', mensaje: '', fecha: today(), asignado: lead.responsable_id, creado: new Date().toISOString(), auto: true });
          }
          nuevos = nuevos.map(l => structuredClone(l));
          return true;
        });
        for (const l of nuevos) await pushLead(l);
        const logs = await runFx(fx); if (logs.length) await tx(db => { applyFxLog(db, logs); return true; });
      }
      return json(res, 200, { ok: true });
    }
    return json(res, 400, { ok: false });
  } catch (e) {
    console.error('HOOK', a, e);
    return json(res, 500, { ok: false, error: e.message });
  }
}

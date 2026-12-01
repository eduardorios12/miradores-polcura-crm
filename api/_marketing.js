// Análisis de marketing: métricas de anuncios (Meta / Google Ads), web (GA4) y comportamiento (Clarity)
// guardadas en db.marketing. Entran por tres vías:
//   1. Carga manual o CSV desde el CRM (pestaña Análisis de marketing › Datos)       → crm.js a=mkt_import
//   2. Envío de una máquina (Adspirer, Make, Zapier, Apps Script) con INGEST_KEY      → hook.js a=mkt
//   3. Descarga automática diaria (cron) si están las variables de cada conector     → sync() más abajo
// Cada fila tiene una clave estable: volver a cargar el mismo día/anuncio la reemplaza, no la duplica.
import crypto from 'node:crypto';
import { clean, today, addDays } from './_lib.js';

export const MAX_DIAS = 800; // se guardan ~2 años de historia
export const TIPOS = {
  ads: { n: 'Anuncios', num: ['gasto', 'impresiones', 'alcance', 'clics', 'clics_enlace', 'leads'], txt: ['plataforma', 'campana', 'conjunto', 'anuncio'] },
  web: { n: 'Sitio web (GA4)', num: ['sesiones', 'usuarios', 'nuevos', 'sesiones_interaccion', 'conversiones', 'vistas'], txt: ['fuente', 'medio', 'campana'] },
  clarity: { n: 'Comportamiento (Clarity)', num: ['sesiones', 'usuarios', 'paginas_sesion', 'scroll_prom', 'tiempo_activo', 'rabia_pct', 'muertos_pct', 'quickback_pct'], txt: ['dispositivo'] },
};
export const FUENTES = ['manual', 'csv', 'meta_api', 'ga4_api', 'clarity_api', 'adspirer', 'externo'];

// Números en formato chileno o inglés: "1.234.567", "1.234,5", "1234.5", "$ 12.300", "3,2%".
export function num(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  let s = String(v ?? '').replace(/[^\d.,-]/g, '');
  if (!s || s === '-') return 0;
  const c = s.lastIndexOf(','), p = s.lastIndexOf('.');
  if (c > -1 && p > -1) s = c > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c > -1) s = /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (p > -1 && /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s); return isFinite(n) ? n : 0;
}
// Fechas: 2026-11-24, 24-11-2026, 24/11/2026, 20261124 (GA4), 2026-11-24T10:00…
export function fecha(v) {
  const s = String(v ?? '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
const dias = (a, b) => Math.round((new Date(b + 'T12:00Z') - new Date(a + 'T12:00Z')) / 864e5) + 1;
export const keyOf = (tipo, r) => crypto.createHash('sha1').update([tipo, r.fecha, r.fecha_fin, ...TIPOS[tipo].txt.map(k => String(r[k] || '').toLowerCase())].join('|')).digest('hex').slice(0, 16);

// Deja una fila limpia (o null si no sirve).
export function normRow(tipo, r, fuente) {
  const T = TIPOS[tipo]; if (!T || !r || typeof r !== 'object') return null;
  const f = fecha(r.fecha); if (!f) return null;
  let ff = fecha(r.fecha_fin) || f; if (ff < f) ff = f;
  if (dias(f, ff) > 400) return null;
  const o = { fecha: f, fecha_fin: ff };
  T.txt.forEach(k => { o[k] = clean(r[k], 120); });
  T.num.forEach(k => { o[k] = Math.max(0, num(r[k])); });
  if (tipo === 'ads') o.plataforma = (o.plataforma || 'meta').toLowerCase().replace(/^(facebook|instagram|fb|ig)$/, 'meta');
  if (!T.num.some(k => o[k])) return null; // fila vacía
  o.fuente = FUENTES.includes(fuente) ? fuente : 'manual';
  o.k = keyOf(tipo, o); o.t = new Date().toISOString();
  return o;
}
export function ensure(db) {
  const m = db.marketing = db.marketing || {};
  Object.keys(TIPOS).forEach(t => { m[t] = Array.isArray(m[t]) ? m[t] : []; });
  m.sync = m.sync || {};
  return m;
}
// Agrega o reemplaza filas. reemplazar=true borra antes las filas del mismo tipo (y plataforma, en anuncios)
// cuyo período cae dentro del rango cargado: así un CSV nuevo del mismo período no se suma dos veces.
export function upsert(db, tipo, rows, fuente, reemplazar) {
  if (!TIPOS[tipo]) throw Object.assign(new Error('Tipo de dato no válido'), { code: 400 });
  const m = ensure(db), ok = (rows || []).slice(0, 20000).map(r => normRow(tipo, r, fuente)).filter(Boolean);
  let borradas = 0;
  if (reemplazar && ok.length) {
    const a = ok.reduce((x, r) => r.fecha < x ? r.fecha : x, ok[0].fecha), b = ok.reduce((x, r) => r.fecha_fin > x ? r.fecha_fin : x, ok[0].fecha_fin);
    // En anuncios solo se reemplazan los mismos anuncios de la misma plataforma (un CSV de un solo anuncio no borra los demás).
    const plats = new Set(ok.map(r => r.plataforma)), anun = new Set(ok.map(r => r.anuncio.toLowerCase()));
    const antes = m[tipo].length;
    m[tipo] = m[tipo].filter(r => !(r.fecha >= a && r.fecha_fin <= b && (tipo !== 'ads' || (plats.has(r.plataforma) && (anun.has('') || anun.has(String(r.anuncio || '').toLowerCase()))))));
    borradas = antes - m[tipo].length;
  }
  const idx = new Map(m[tipo].map((r, i) => [r.k, i]));
  let nuevas = 0, actualizadas = 0;
  ok.forEach(r => { if (idx.has(r.k)) { m[tipo][idx.get(r.k)] = r; actualizadas++; } else { idx.set(r.k, m[tipo].length); m[tipo].push(r); nuevas++; } });
  const corte = addDays(today(), -MAX_DIAS);
  m[tipo] = m[tipo].filter(r => r.fecha_fin >= corte).sort((x, y) => x.fecha.localeCompare(y.fecha));
  return { cargadas: ok.length, nuevas, actualizadas, reemplazadas: borradas, omitidas: (rows || []).length - ok.length };
}
export function borrar(db, tipo, keys, todo) {
  const m = ensure(db); if (!TIPOS[tipo]) return 0;
  const antes = m[tipo].length, K = new Set(keys || []);
  m[tipo] = todo ? [] : m[tipo].filter(r => !K.has(r.k));
  return antes - m[tipo].length;
}

// ---------- conectores automáticos (se activan solo si están sus variables en Vercel) ----------
export const CONECTORES = () => {
  const e = process.env;
  return {
    meta_api: !!(e.META_ADS_TOKEN && e.META_AD_ACCOUNT_ID),
    ga4_api: !!(e.GA4_PROPERTY_ID && e.GA4_SA_JSON),
    clarity_api: !!e.CLARITY_TOKEN,
  };
};

// Meta Marketing API: insights por anuncio y por día de los últimos 30 días.
async function pullMeta() {
  const acc = String(process.env.META_AD_ACCOUNT_ID).replace(/^act_/, '');
  const qs = new URLSearchParams({
    level: 'ad', time_increment: '1', date_preset: 'last_30d', limit: '500',
    fields: 'date_start,date_stop,campaign_name,adset_name,ad_name,spend,impressions,reach,clicks,inline_link_clicks,actions',
    access_token: process.env.META_ADS_TOKEN,
  });
  let url = `https://graph.facebook.com/v21.0/act_${acc}/insights?${qs}`; const rows = [];
  for (let i = 0; url && i < 20; i++) {
    const r = await fetch(url); const j = await r.json();
    if (!r.ok || j.error) throw new Error('Meta: ' + (j.error?.message || r.status));
    (j.data || []).forEach(x => {
      const lead = (x.actions || []).filter(a => /(^|\.)lead$|leadgen|onsite_conversion\.lead_grouped/.test(a.action_type)).reduce((m, a) => Math.max(m, num(a.value)), 0);
      rows.push({ fecha: x.date_start, fecha_fin: x.date_stop, plataforma: 'meta', campana: x.campaign_name, conjunto: x.adset_name, anuncio: x.ad_name, gasto: x.spend, impresiones: x.impressions, alcance: x.reach, clics: x.clicks, clics_enlace: x.inline_link_clicks, leads: lead });
    });
    url = j.paging?.next || '';
  }
  return rows;
}

// GA4 Data API con una cuenta de servicio (JSON de la clave en GA4_SA_JSON, con acceso de lector a la propiedad).
async function googleToken(sa, scope) {
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
  const unsigned = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + sig }) });
  const j = await r.json(); if (!j.access_token) throw new Error('Google: ' + (j.error_description || j.error || r.status));
  return j.access_token;
}
async function pullGA4() {
  const sa = JSON.parse(process.env.GA4_SA_JSON);
  const tok = await googleToken(sa, 'https://www.googleapis.com/auth/analytics.readonly');
  const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${process.env.GA4_PROPERTY_ID}:runReport`, {
    method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dateRanges: [{ startDate: '30daysAgo', endDate: 'yesterday' }],
      dimensions: [{ name: 'date' }, { name: 'sessionSource' }, { name: 'sessionMedium' }, { name: 'sessionCampaignName' }],
      metrics: [{ name: 'sessions' }, { name: 'totalUsers' }, { name: 'newUsers' }, { name: 'engagedSessions' }, { name: 'keyEvents' }, { name: 'screenPageViews' }],
      limit: 10000,
    }),
  });
  const j = await r.json(); if (!r.ok) throw new Error('GA4: ' + (j.error?.message || r.status));
  return (j.rows || []).map(x => { const d = x.dimensionValues.map(v => v.value), m = x.metricValues.map(v => v.value);
    return { fecha: d[0], fuente: d[1], medio: d[2], campana: d[3] === '(not set)' ? '' : d[3], sesiones: m[0], usuarios: m[1], nuevos: m[2], sesiones_interaccion: m[3], conversiones: m[4], vistas: m[5] }; });
}

// GA4 en tiempo real (últimos 30 minutos). Se guarda 60 s en memoria para no gastar cuota si varios miran a la vez.
let rtCache = null;
export async function realtimeGA4() {
  if (!CONECTORES().ga4_api) return { off: true };
  if (rtCache && Date.now() - rtCache.at < 60e3) return rtCache.data;
  const sa = JSON.parse(process.env.GA4_SA_JSON);
  const tok = await googleToken(sa, 'https://www.googleapis.com/auth/analytics.readonly');
  const run = async body => {
    const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${process.env.GA4_PROPERTY_ID}:runRealtimeReport`, { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json(); if (!r.ok) throw new Error('GA4 tiempo real: ' + (j.error?.message || r.status));
    return (j.rows || []).map(x => ({ d: x.dimensionValues.map(v => v.value), v: +x.metricValues[0].value }));
  };
  const [min, pag, dev, ev] = await Promise.all([
    run({ dimensions: [{ name: 'minutesAgo' }], metrics: [{ name: 'activeUsers' }] }),
    run({ dimensions: [{ name: 'unifiedScreenName' }], metrics: [{ name: 'activeUsers' }], limit: 10 }),
    run({ dimensions: [{ name: 'deviceCategory' }], metrics: [{ name: 'activeUsers' }] }),
    run({ dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }], limit: 15 }),
  ]);
  const porMin = Array(30).fill(0); min.forEach(x => { const i = +x.d[0]; if (i >= 0 && i < 30) porMin[i] = x.v; });
  const data = {
    t: new Date().toISOString(), activos30: dev.reduce((s, x) => s + x.v, 0), activos5: porMin.slice(0, 5).reduce((s, x) => s + x, 0), porMin,
    paginas: pag.map(x => ({ n: x.d[0], v: x.v })), dispositivos: dev.map(x => ({ n: x.d[0], v: x.v })), eventos: ev.map(x => ({ n: x.d[0], v: x.v })),
  };
  rtCache = { at: Date.now(), data }; return data;
}

// Clarity Data Export API: solo entrega las últimas 24-72 h y permite 10 consultas al día; se pide 1 día, una vez al día.
async function pullClarity() {
  const r = await fetch('https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=1', { headers: { Authorization: 'Bearer ' + process.env.CLARITY_TOKEN, 'Content-Type': 'application/json' } });
  const j = await r.json().catch(() => null); if (!r.ok || !Array.isArray(j)) throw new Error('Clarity: ' + r.status);
  const get = (name, k) => { const m = j.find(x => String(x.metricName).replace(/\s/g, '').toLowerCase() === name.toLowerCase()); const i = m?.information?.[0] || {}; return i[k]; };
  return [{
    fecha: addDays(today(), -1),
    sesiones: get('Traffic', 'totalSessionCount'), usuarios: get('Traffic', 'distinctUserCount'), paginas_sesion: get('Traffic', 'pagesPerSessionPercentage'),
    scroll_prom: get('ScrollDepth', 'averageScrollDepth'), tiempo_activo: get('EngagementTime', 'activeTime'),
    rabia_pct: get('RageClickCount', 'sessionsWithMetricPercentage'), muertos_pct: get('DeadClickCount', 'sessionsWithMetricPercentage'), quickback_pct: get('QuickbackClick', 'sessionsWithMetricPercentage'),
  }];
}

// Descarga lo que se pueda (cada conector por separado: si uno falla, los demás siguen). Devuelve filas por tipo y estado.
export async function pull() {
  const on = CONECTORES(), out = [];
  const run = async (fuente, tipo, fn) => {
    if (!on[fuente]) return;
    try { const rows = await fn(); out.push({ fuente, tipo, rows, ok: true }); }
    catch (e) { console.error('MKT', fuente, e.message); out.push({ fuente, tipo, rows: [], ok: false, error: String(e.message).slice(0, 200) }); }
  };
  await Promise.all([run('meta_api', 'ads', pullMeta), run('ga4_api', 'web', pullGA4), run('clarity_api', 'clarity', pullClarity)]);
  return out;
}
// Guarda lo descargado (dentro de una transacción de _db.tx).
export function applyPull(db, res) {
  const m = ensure(db), t = new Date().toISOString(), out = {};
  res.forEach(x => {
    // Meta y GA4 entregan los últimos 30 días completos: se reemplaza ese tramo para recoger ajustes tardíos.
    const r = x.ok ? upsert(db, x.tipo, x.rows, x.fuente, x.fuente !== 'clarity_api') : null;
    m.sync[x.fuente] = { t, ok: x.ok, filas: x.rows.length, error: x.error || '' };
    out[x.fuente] = r || { error: x.error };
  });
  return out;
}

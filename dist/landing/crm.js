/* CRM inmobiliario (matriz; los datos del proyecto vienen de api/_proyecto.js): leads de todos los canales, pipeline, tareas, agenda, cotizaciones, reportes,
   automatizaciones y usuarios con roles. Habla con /api/crm. */
(function () {
  'use strict';
  // ---------- utilidades ----------
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => ('0' + n).slice(-2);
  const dkey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => dkey(new Date());
  const addD = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return dkey(d); };
  const fdate = iso => { if (!iso) return '—'; const d = new Date(iso.length === 10 ? iso + 'T12:00' : iso); return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }) + (iso.length > 10 ? ' ' + d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) : ''); };
  const fdia = iso => iso ? new Date(iso + 'T12:00').toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
  const ago = iso => { const m = (Date.now() - new Date(iso)) / 6e4; return m < 60 ? Math.max(1, m | 0) + ' min' : m < 1440 ? (m / 60 | 0) + ' h' : (m / 1440 | 0) + ' d'; };
  const hrs = h => h == null || isNaN(h) ? '—' : h < 1 ? Math.round(h * 60) + ' min' : h < 48 ? h.toFixed(1).replace('.', ',') + ' h' : Math.round(h / 24) + ' d';
  const nf = (v, d) => Number(v || 0).toLocaleString('es-CL', { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d || 0 });
  const fUF = (v, d) => 'UF ' + nf(v, d == null ? (Number.isInteger(+v) ? 0 : 2) : d);
  const fCLP = v => '$' + nf(Math.round(v || 0));
  const fM = v => '$' + nf((v || 0) / 1e6, 1) + ' M';
  const fFecha = s => s ? s.slice(8, 10) + '-' + s.slice(5, 7) + '-' + s.slice(0, 4) : '';
  const ufTxt = () => { const P = S.config.pago; return 'UF ' + (P.uf_fecha === today() ? 'de hoy' : 'al ' + fFecha(P.uf_fecha)) + ': $' + nf(P.uf, 2); };
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  const median = a => { a = a.filter(x => x != null && !isNaN(x)).sort((x, y) => x - y); if (!a.length) return null; const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  const ls = { get: (k, d) => { try { const v = localStorage.getItem('crm.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('crm.' + k, JSON.stringify(v)); } catch (e) {} } };
  function toast(t, ms) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms || 2800); }
  function api(a, data) {
    return fetch('/api/crm?a=' + a, data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), credentials: 'same-origin' } : { credentials: 'same-origin' })
      .then(r => { if (r.status === 401 && !/^(login|setup)/.test(a)) { showLogin(); throw new Error('sesion'); } return r.json().catch(() => ({ ok: false, error: 'Error del servidor' })); });
  }
  const ICON = {
    inicio: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', pipeline: 'M3 4h5v16H3zM10 4h5v10h-5zM17 4h4v6h-4z', contactos: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9a8 8 0 0116 0z',
    tareas: 'M4 5h16v2H4zm0 6h10v2H4zm0 6h7v2H4zm13-4l2 2 4-4 1.4 1.4L19 17.8l-3.4-3.4z', agenda: 'M5 4h2V2h2v2h6V2h2v2h2a1 1 0 011 1v15a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zm0 6v10h14V10z',
    cotizaciones: 'M6 2h9l5 5v15H6zm8 1.5V8h4.5M9 12h8v1.6H9zm0 4h8v1.6H9z', simulador: 'M6 2h12a1 1 0 011 1v18a1 1 0 01-1 1H6a1 1 0 01-1-1V3a1 1 0 011-1zm1 2v5h10V4zm0 7v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2zm-8 4v2h2v-2zm4 0v2h2v-2zm4 0v6h2v-6zm-8 4v2h2v-2zm4 0v2h2v-2z', reportes: 'M4 20V10h3v10zm6 0V4h3v16zm6 0v-7h3v7z',
    automatizaciones: 'M13 2L4 14h7l-1 8 9-12h-7z', asistente: 'M12 2l2.2 5.8L20 10l-5.8 2.2L12 18l-2.2-5.8L4 10l5.8-2.2zM19 15l1 2.5 2.5 1-2.5 1L19 22l-1-2.5-2.5-1 2.5-1z', config: 'M12 8a4 4 0 100 8 4 4 0 000-8zm8.9 5.4l-2-.3a7 7 0 01-.7 1.6l1.2 1.7-1.6 1.6-1.7-1.2a7 7 0 01-1.6.7l-.3 2h-2.4l-.3-2a7 7 0 01-1.6-.7l-1.7 1.2-1.6-1.6 1.2-1.7a7 7 0 01-.7-1.6l-2-.3v-2.4l2-.3a7 7 0 01.7-1.6L5.6 7.1l1.6-1.6 1.7 1.2a7 7 0 011.6-.7l.3-2h2.4l.3 2a7 7 0 011.6.7l1.7-1.2 1.6 1.6-1.2 1.7a7 7 0 01.7 1.6l2 .3z',
  };
  const ico = k => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[k] + '"/></svg>';
  const TEMP = { caliente: '🔥 Caliente', tibio: '🌤️ Tibio', frio: '❄️ Frío' };
  const TT = { whatsapp: 'WhatsApp', llamar: 'Llamar', email: 'Correo', visita: 'Visita', cotizar: 'Cotizar', reunion: 'Reunión', otro: 'Tarea' };
  const QE = { borrador: 'Borrador', por_aprobar: 'Por aprobar', enviada: 'Enviada', vista: 'Vista por el cliente', aceptada: 'Aceptada', rechazada: 'Rechazada', vencida: 'Vencida', anulada: 'Anulada' };
  const SE = { disponible: 'Disponible', reservado: 'Reservado', vendido: 'Vendido', bloqueado: 'Bloqueado' };
  const COLORS = ['#0C5EA8', '#1B4D3A', '#B8875A', '#7EC8F3', '#2E7D32', '#D6C9A8', '#55605B', '#143A2C', '#8d6cb5', '#c0392b', '#1D2724'];
  // Datos del proyecto (vienen de api/_proyecto.js al entrar). Lo de aquí es solo el respaldo antes de iniciar sesión.
  const PRY = () => (S && S.proyecto) || { nombre: 'CRM de ventas', corto: 'CRM', dueno: '', logo: '/img/general/logo-white.png', preguntas: {}, manual: [] };
  const MAPS_DEF = '';

  let S = null, view = ls.get('view', 'inicio'), calM = new Date(); calM.setDate(1);
  const F = ls.get('filtros', {}); const saveF = () => ls.set('filtros', F);
  const can = p => S && S.me.perms.indexOf(p) > -1;
  const lb = (k, v) => (S.labels[k] && S.labels[k][v]) || v || '—';
  const uName = id => (S.users.find(u => u.id === id) || {}).nombre || '';
  const initials = n => (n || '?').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  const byId = id => S.leads.find(l => l.id === id);
  const openT = l => (l.tareas || []).filter(t => !t.hecha).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
  const activo = l => l.etapa !== 'vendido' && l.etapa !== 'perdido';
  const campOf = l => l.campana || (l.origen && l.origen.utm_campaign) || '';
  const sellers = () => S.users.filter(u => u.activo);

  // ---------- sesión ----------
  // ---------- firma: creado por Eduardo Ríos ----------
  let AUTOR = { nombre: 'Eduardo Ríos', lema: 'Sistema de crecimiento inmobiliario', instagram: 'eduardo_rios_pro' };
  const igUrl = () => AUTOR.instagram ? 'https://www.instagram.com/' + encodeURIComponent(AUTOR.instagram) + '/' : '';
  const igLink = (txt, cls) => igUrl() ? '<a class="' + (cls || 'ig') + '" href="' + igUrl() + '" target="_blank" rel="noopener">' + txt + '</a>' : '';
  const IG_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor"/></svg>';
  function firma() {
    const h = 'Creado por <b>' + esc(AUTOR.nombre) + '</b> · ' + esc(AUTOR.lema) + (AUTOR.instagram ? ' · ' + igLink(IG_SVG + ' @' + esc(AUTOR.instagram)) : '');
    if ($('#autorFoot')) $('#autorFoot').innerHTML = h;
    if ($('#autorLogin')) $('#autorLogin').innerHTML = h;
  }
  function despedida() {
    $('#app').hidden = true; $('#login').hidden = false; $('#lf').hidden = true; $('#sf').hidden = true;
    const b = $('#bye'); b.hidden = false;
    b.innerHTML = '<img src="' + esc(PRY().logo) + '" alt="' + esc(PRY().nombre) + '"><h1>¡Buen trabajo hoy!</h1>' +
      '<p>Cada llamada y cada visita acercan a una familia a vivir frente al mar.</p>' +
      '<div class="byeautor"><small>Este CRM es parte del</small><b>' + esc(AUTOR.lema) + '</b><span>creado por ' + esc(AUTOR.nombre) + '</span></div>' +
      (AUTOR.instagram ? '<a class="btn igbtn" href="' + igUrl() + '" target="_blank" rel="noopener">' + IG_SVG + ' Sigue a ' + esc(AUTOR.nombre.split(' ')[0]) + ' en Instagram</a><p class="lnote">Ideas, ventas y proyectos inmobiliarios. Un like ayuda mucho 🙌</p>' : '') +
      '<button type="button" class="lnk" id="byeIn">Volver a entrar</button>';
    $('#byeIn').onclick = () => { b.hidden = true; showLogin(); };
  }
  function showLogin() {
    $('#app').hidden = true; $('#login').hidden = false; $('#bye').hidden = true;
    api('setup_status').then(r => { $('#lf').hidden = !!r.setup; $('#sf').hidden = !r.setup; if (r.autor) { AUTOR = r.autor; firma(); } }).catch(() => {});
  }
  firma();
  $('#lf').onsubmit = e => { e.preventDefault(); $('#lerr').textContent = ''; const f = e.target; api('login', { email: f.email.value, password: f.password.value }).then(r => r.ok ? boot() : ($('#lerr').textContent = r.error || 'No se pudo entrar')); };
  $('#sf').onsubmit = e => { e.preventDefault(); $('#serr').textContent = ''; api('setup', Object.fromEntries(new FormData(e.target))).then(r => r.ok ? boot() : ($('#serr').textContent = r.error || 'No se pudo crear')); };
  function boot() {
    api('boot').then(r => {
      if (!r.ok) return showLogin();
      S = r; $('#login').hidden = true; $('#app').hidden = false; if (r.config && r.config.autor) { AUTOR = r.config.autor; firma(); }
      buildNav(); route(); if (r.migrados && !ls.get('migr')) { toast(r.migrados + ' leads del CRM anterior quedaron cargados'); ls.set('migr', 1); }
    }).catch(() => {});
  }
  function refresh(force) {
    if (!S || document.hidden) return Promise.resolve();
    return api('boot' + (force ? '' : '&v=' + S.version)).then(r => { if (r.ok && !r.same) { S = r; buildNav(); if (!$('#drawer').classList.contains('on') && !$('#dlg').open) render(); } }).catch(() => {});
  }
  setInterval(refresh, 90000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

  // ---------- navegación ----------
  const VIEWS = [
    ['inicio', 'Inicio'], ['asistente', 'Asistente'], ['pipeline', 'Pipeline'], ['contactos', 'Contactos'], ['tareas', 'Tareas'], ['agenda', 'Agenda'], ['cotizaciones', 'Cotizaciones'], ['simulador', 'Simulador'],
    ['reportes', 'Reportes'], ['automatizaciones', 'Automatización', () => can('automatizaciones') || can('plantillas')], ['config', 'Configuración'],
  ];
  function buildNav() {
    const t = today(), mine = S.leads.reduce((n, l) => n + openT(l).filter(x => x.asignado === S.me.id && (x.fecha <= t || x.atrasos)).length, 0);
    $('#nav').innerHTML = VIEWS.filter(v => !v[2] || v[2]()).map(v => '<a href="#/' + v[0] + '" data-v="' + v[0] + '" class="' + (v[0] === view ? 'on' : '') + '">' + ico(v[0]) + '<span>' + v[1] + '</span>' + (v[0] === 'tareas' && mine ? '<b class="badge">' + mine + '</b>' : '') + '</a>').join('');
    $('#meBox').innerHTML = '<span class="av">' + initials(S.me.nombre) + '</span><div><b>' + esc(S.me.nombre) + '</b><small>' + esc(S.roles[S.me.rol].n) + '</small></div><button class="lnk" id="out" title="Salir">Salir</button>';
    $('#out').onclick = () => api('logout', {}).then(() => { S = null; despedida(); });
    if (!APP_INST) $('#nav').insertAdjacentHTML('beforeend', '<a href="#" id="binst" class="inst"><span class="ico">📲</span><span>Instalar en tu celular</span></a>');
    if ($('#binst')) $('#binst').onclick = e => { e.preventDefault(); $('#side').classList.remove('open'); instalarModal(); };
  }
  // ---------- web app: instalar en el celular ----------
  const APP_INST = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  let promptInst = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptInst = e; });
  window.addEventListener('appinstalled', () => { promptInst = null; toast('CRM instalado en tu dispositivo'); });
  function instalarModal() {
    const ua = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1), android = /android/i.test(ua);
    const chromeIOS = ios && /crios/i.test(ua), movil = ios || android, url = location.origin + '/crm';
    const pasos = {
      iphone: ['Abre <b>' + esc(url) + '</b> en <b>Safari</b> (o Chrome) en tu iPhone.', 'Toca <b>Compartir</b>: el cuadrado con la flecha hacia arriba (' + (chromeIOS ? 'en Chrome está arriba, junto a la dirección' : 'abajo al centro en Safari') + ').', 'Baja y toca <b>Agregar a inicio</b>, y luego <b>Agregar</b>.', 'Abre el CRM desde el ícono de ' + esc(PRY().corto) + ' en tu pantalla de inicio: se ve a pantalla completa, como una app.'],
      android: ['Abre <b>' + esc(url) + '</b> en <b>Chrome</b> en tu Android.', 'Toca el menú <b>⋮</b> (arriba a la derecha) y luego <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.', 'Confirma con <b>Instalar</b>. Queda el ícono de ' + esc(PRY().corto) + ' junto a tus apps.'],
      pc: ['En Chrome o Edge, toca el ícono <b>Instalar</b> que aparece a la derecha de la barra de direcciones (o menú <b>⋮</b> › <b>Instalar CRM ' + esc(PRY().nombre) + '</b>).', 'En Safari del Mac: menú <b>Archivo</b> › <b>Agregar al Dock</b>.'],
    };
    const lista = k => '<ol class="ipasos">' + pasos[k].map(x => '<li>' + x + '</li>').join('') + '</ol>';
    const qr = !movil ? '<div class="iqr"><img src="/img/app/qr-crm.svg" alt="Código QR del CRM"><p>Escanea con la cámara de tu celular para abrir el CRM y sigue los pasos de abajo.</p></div>' : '';
    const ya = promptInst ? '<p><button class="btn" id="instYa">Instalar ahora</button></p>' : '';
    const d = modal('<h2>📲 Instalar el CRM en tu celular</h2><p class="hint">Queda como una app: con el ícono de ' + esc(PRY().corto) + ', a pantalla completa y con el asistente a un toque. No ocupa espacio ni se descarga de una tienda.</p>' + ya + qr +
      (ios ? '<h4>En tu iPhone</h4>' + lista('iphone') : android ? '<h4>En tu Android</h4>' + lista('android') :
        '<h4>iPhone</h4>' + lista('iphone') + '<h4>Android</h4>' + lista('android') + '<h4>En este computador</h4>' + lista('pc')) +
      '<p class="hint">Cada vendedor entra con su propio email y contraseña. Para cerrar la app basta con salir de ella; los datos siempre están en el CRM, no en el teléfono.</p>');
    if ($('#instYa', d)) $('#instYa', d).onclick = () => { const pr = promptInst; promptInst = null; pr.prompt(); pr.userChoice.then(() => closeModal()); };
  }
  window.addEventListener('hashchange', route);
  function route() {
    const h = location.hash.slice(1);
    if (/^\/\w+/.test(h)) { const v = h.slice(1).split('/')[0]; if (VIEWS.some(x => x[0] === v)) view = v; }
    else if (/^[0-9]{8}-[a-f0-9]{8}$/.test(h)) { render(); return openLead(h); }
    ls.set('view', view); $('#side').classList.remove('open'); $('#drawer').classList.remove('on'); $('#shade').classList.remove('on'); render();
  }
  $('#hamb').onclick = () => $('#side').classList.toggle('open');
  function render() {
    if (!S) return;
    $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.v === view));
    $('#vtitle').textContent = (VIEWS.find(v => v[0] === view) || [, ''])[1];
    const fn = { inicio, asistente, pipeline, contactos, tareas, agenda, cotizaciones, simulador, reportes, automatizaciones, config }[view] || inicio;
    fn($('#main'));
  }

  // ---------- búsqueda global ----------
  $('#gq').addEventListener('input', () => {
    const q = $('#gq').value.trim().toLowerCase(), box = $('#gres');
    if (q.length < 2) { box.innerHTML = ''; box.classList.remove('on'); return; }
    const L = S.leads.filter(l => [l.nombre, l.telefono, l.email, l.rut].join(' ').toLowerCase().indexOf(q) > -1).slice(0, 8);
    const Q = S.quotes.filter(x => (x.num + ' ' + x.cliente.nombre + ' ' + x.cliente.apellido).toLowerCase().indexOf(q) > -1).slice(0, 4);
    box.innerHTML = (L.map(l => '<a data-lead="' + l.id + '"><b>' + esc(l.nombre) + '</b><small>' + esc(l.telefono) + ' · ' + S.etapa_n[l.etapa] + '</small></a>').join('') + Q.map(x => '<a data-quote="' + x.id + '"><b>' + esc(x.num) + '</b><small>' + esc(x.cliente.nombre + ' ' + x.cliente.apellido) + ' · sitio ' + esc(x.sitio_id) + '</small></a>').join('')) || '<p class="empty">Sin resultados</p>';
    box.classList.add('on');
  });
  document.addEventListener('click', e => { if (!e.target.closest('.gsearch')) $('#gres').classList.remove('on'); });

  // Delegación: abrir fichas y cotizaciones desde cualquier lista
  document.addEventListener('click', e => {
    const q = e.target.closest('[data-quote]'); if (q && !e.target.closest('button:not([data-quote]),a[href]:not([data-quote])')) { $('#gres').classList.remove('on'); return quoteModal(S.quotes.find(x => x.id === q.dataset.quote)); }
    const el = e.target.closest('[data-lead]'); if (!el || e.target.closest('input,button:not([data-lead]),a[href],select,label')) return;
    $('#gres').classList.remove('on'); $('#gq').value = ''; openLead(el.dataset.lead);
  });

  // ---------- modal genérico ----------
  function modal(html, wide) {
    const d = $('#dlg'); d.className = wide ? 'wide' : ''; $('#dlgIn').innerHTML = '<button class="x dlgx" type="button" aria-label="Cerrar">×</button>' + html;
    $('.dlgx', d).onclick = () => d.close(); if (!d.open) d.showModal(); return $('#dlgIn');
  }
  const closeModal = () => $('#dlg').close();
  $('#dlg').addEventListener('close', () => { if (!$('#drawer').classList.contains('on')) render(); });

  // ---------- inicio ----------
  function inicio(m) {
    const t = today(), mes = t.slice(0, 7), wk = addD(t, 7), mine = !can('ver_todo');
    const L = S.leads, act = L.filter(activo);
    const misT = []; L.forEach(l => openT(l).forEach(x => { if ((x.asignado === S.me.id || (!x.asignado && can('asignar'))) && x.fecha <= t) misT.push([l, x]); }));
    misT.sort((a, b) => (b[1].atrasos || 0) - (a[1].atrasos || 0) || a[1].fecha.localeCompare(b[1].fecha));
    const vis = act.filter(l => l.visita_fecha && l.visita_fecha >= t && l.visita_fecha <= wk).sort((a, b) => (a.visita_fecha + a.visita_hora).localeCompare(b.visita_fecha + b.visita_hora));
    const nuevos = L.filter(l => l.etapa === 'nuevo');
    const sinAsig = act.filter(l => !l.responsable_id);
    const hot = act.filter(l => l.temperatura === 'caliente' && !openT(l).length);
    const qOpen = S.quotes.filter(q => ['enviada', 'vista', 'por_aprobar', 'borrador'].indexOf(q.estado) > -1);
    const porAprobar = S.quotes.filter(q => q.estado === 'por_aprobar');
    const vendMes = L.filter(l => l.etapa === 'vendido' && (l.etapa_t.vendido || '').slice(0, 7) === mes);
    const disp = S.config.sitios.filter(s => s.estado === 'disponible');
    const k = (n, t, sub, go) => '<a class="kpi" ' + (go ? 'href="#/' + go + '"' : '') + '><b>' + n + '</b><span>' + t + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</a>';
    const row = (l, sub, extra) => '<li data-lead="' + l.id + '"><span>' + esc(l.nombre) + ' <span class="tag ' + l.temperatura + '">' + (TEMP[l.temperatura] || '') + '</span></span><small>' + sub + '</small>' + (extra || '') + '</li>';
    m.innerHTML =
      '<p class="hello">Hola ' + esc(S.me.nombre.split(' ')[0]) + '. ' + (misT.length ? 'Tienes <b>' + misT.length + '</b> tarea' + (misT.length > 1 ? 's' : '') + ' para hoy.' : 'Estás al día con tus tareas.') + '</p>' +
      '<div class="kpis">' + k(L.filter(l => l.creado.slice(0, 7) === mes).length, 'Leads este mes', L.length + ' en total', 'contactos') + k(nuevos.length, 'Sin contactar', nuevos.length ? 'el más antiguo hace ' + ago(nuevos[nuevos.length - 1].creado) : '', 'pipeline') +
      k(vis.length, 'Visitas 7 días', '', 'agenda') + k(qOpen.length, 'Cotizaciones abiertas', fUF(qOpen.reduce((s, q) => s + q.precio_uf, 0)), 'cotizaciones') + k(vendMes.length, 'Ventas este mes', '', 'reportes') + k(disp.length + ' / ' + S.config.sitios.length, 'Sitios disponibles', '', 'cotizaciones') + '</div>' +
      pautaCard() +
      '<div class="grid2">' +
      '<div class="card"><h3>Mis tareas de hoy y atrasadas <a href="#/tareas">ver todas</a></h3>' + taskList(misT.slice(0, 10), true) + '</div>' +
      '<div class="card"><h3>Próximas visitas</h3><ul class="mini">' + (vis.map(l => row(l, fdia(l.visita_fecha) + ' ' + esc(l.visita_hora || '') + ' · ' + esc(uName(l.responsable_id) || 'sin asignar'))).join('') || '<li class="empty">No hay visitas en los próximos 7 días</li>') + '</ul></div>' +
      (can('asignar') && sinAsig.length ? '<div class="card"><h3>Sin asignar (' + sinAsig.length + ')</h3><ul class="mini">' + sinAsig.slice(0, 8).map(l => row(l, 'hace ' + ago(l.creado) + ' · ' + esc(S.canales[l.canal] || l.canal))).join('') + '</ul></div>' : '') +
      (porAprobar.length && can('aprobar') ? '<div class="card"><h3>Cotizaciones por aprobar</h3><ul class="mini">' + porAprobar.map(q => '<li data-quote="' + q.id + '"><span>' + esc(q.num) + ' · ' + esc(q.cliente.nombre) + '</span><small>sitio ' + q.sitio_id + ' · dcto ' + q.cond.dcto + '%</small></li>').join('') + '</ul></div>' : '') +
      '<div class="card"><h3>Calientes sin próxima acción</h3><ul class="mini">' + (hot.slice(0, 8).map(l => row(l, esc(S.etapa_n[l.etapa]) + ' · ' + esc(uName(l.responsable_id) || 'sin asignar'))).join('') || '<li class="empty">Todos los calientes tienen tarea</li>') + '</ul></div>' +
      '<div class="card"><h3>Últimos ingresos</h3><ul class="mini">' + (L.slice().sort((a, b) => (b.ultimo_ingreso || b.creado).localeCompare(a.ultimo_ingreso || a.creado)).slice(0, 8).map(l => row(l, esc(S.canales[l.canal] || l.canal) + ' · hace ' + ago(l.ultimo_ingreso || l.creado))).join('') || '<li class="empty">Aún no llegan leads</li>') + '</ul></div>' +
      (!mine ? '<div class="card"><h3>Integraciones</h3>' + integBox() + '</div>' : '') +
      '</div>';
    bindTasks(m); bindPauta(m);
  }
  function integBox() {
    const I = S.integraciones;
    return '<div class="integ">' + [['almacenamiento', 'Base de datos en Vercel'], ['sheets', 'Copia en Google Sheets'], ['chat', 'Aviso en Google Chat'], ['email', 'Correos automáticos (Resend)'], ['whatsapp', 'WhatsApp Business API'], ['meta_leads', 'Formularios Meta'], ['ingest', 'Entrada Zapier / Make']]
      .map(x => '<span class="' + (I[x[0]] ? 'on' : '') + '">' + (I[x[0]] ? '✓ ' : '○ ') + x[1] + '</span>').join('') + '</div><p class="hint">Lo que está en gris se activa con su llave en Vercel. Mientras tanto, WhatsApp y correo funcionan en modo asistido: el CRM deja el mensaje listo y el vendedor lo envía con un clic.</p>';
  }

  // ---------- tareas ----------
  function taskList(arr, showLead) {
    const t = today();
    if (!arr.length) return '<p class="empty">Nada pendiente 🎉</p>';
    return '<ul class="tasks">' + arr.map(p => {
      const l = p[0], x = p[1], late = x.fecha < t || !!x.atrasos;
      return '<li class="' + (late ? 'late' : '') + '" data-lead="' + l.id + '"><button class="chk" data-done="' + l.id + '|' + x.id + '" title="Marcar hecha">✓</button>' +
        '<div><b>' + esc(x.txt) + '</b><small>' + (showLead ? esc(l.nombre) + ' · ' : '') + (late ? 'atrasada' + (x.atrasos ? ' ' + x.atrasos + ' d' : '') + ' · ' : '') + fdia(x.fecha) + (x.hora ? ' ' + x.hora : '') + (x.auto ? ' · automática' : '') + (can('ver_todo') && x.asignado !== S.me.id ? ' · ' + esc(uName(x.asignado) || 'sin asignar') : '') + '</small></div>' +
        (x.tipo === 'whatsapp' && l.telefono ? '<a class="btn sm wa" target="_blank" rel="noopener" data-wadone="' + l.id + '|' + x.id + '" href="' + waLink(l, x.mensaje || '') + '">Enviar</a>' : x.tipo === 'llamar' && l.telefono ? '<a class="btn sm line" href="tel:' + esc(l.telefono) + '">Llamar</a>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  function bindTasks(root) {
    $$('[data-done]', root).forEach(b => b.onclick = () => { const p = b.dataset.done.split('|'); doneModal(p[0], p[1]); });
    $$('[data-wadone]', root).forEach(a => a.addEventListener('click', () => { const p = a.dataset.wadone.split('|'); setTimeout(() => update(p[0], { tarea_done: p[1] }, 'WhatsApp registrado'), 300); }));
  }
  // Marcar hecha con una nota corta de qué pasó (el manual lo pide para que el CRM quede al día).
  function doneModal(lid, tid) {
    const l = byId(lid), x = l && (l.tareas || []).find(y => y.id === tid); if (!x) return;
    const box = modal('<h2>Tarea hecha</h2><p class="hint">' + esc(x.txt) + ' · ' + esc(l.nombre) + '</p><form id="fd" class="f1"><textarea name="n" rows="3" placeholder="Nota corta: qué pasó, qué quedó pendiente (opcional)"></textarea>' +
      '<div class="chips">' + ['Contestó', 'No contestó', 'Agendó visita', 'Agendó llamada', 'Pidió cotización', 'Lo va a pensar'].map(c => '<button type="button" class="chip">' + c + '</button>').join('') + '</div>' +
      '<div class="fend"><button class="btn">Marcar hecha</button></div></form>');
    $$('.chip', box).forEach(c => c.onclick = () => { const ta = $('textarea', box); ta.value = (ta.value ? ta.value + '. ' : '') + c.textContent; ta.focus(); });
    $('#fd', box).onsubmit = e => { e.preventDefault(); closeModal(); update(lid, { tarea_done: tid, tarea_nota: e.target.n.value.trim() }, 'Tarea hecha'); };
    setTimeout(() => $('textarea', box).focus(), 50);
  }
  function tareas(m) {
    const t = today(), scope = F.tscope || (can('ver_todo') ? 'todas' : 'mias');
    const all = []; S.leads.forEach(l => openT(l).forEach(x => { if (scope === 'todas' || x.asignado === S.me.id) all.push([l, x]); }));
    all.sort((a, b) => (a[1].fecha + (a[1].hora || '')).localeCompare(b[1].fecha + (b[1].hora || '')));
    const isLate = x => x.fecha < t || !!x.atrasos;
    const g = { late: all.filter(p => isLate(p[1])), hoy: all.filter(p => p[1].fecha === t && !isLate(p[1])), prox: all.filter(p => p[1].fecha > t) };
    const done = []; S.leads.forEach(l => (l.tareas || []).forEach(x => { if (x.hecha && x.hecha_t && (scope === 'todas' || x.hecha_por === S.me.id) && Date.now() - new Date(x.hecha_t) < 7 * 864e5) done.push([l, x]); }));
    m.innerHTML = '<div class="tools">' + (can('ver_todo') ? seg('tscope', [['mias', 'Mis tareas'], ['todas', 'Todo el equipo']], scope) : '') + '<span class="grow"></span><span class="hint">Las tareas automáticas las crea el manual de ventas (Automatización). Las de WhatsApp traen el mensaje listo. Lo que no se marca como hecho pasa al día siguiente y se le avisa al dueño.</span></div>' +
      '<div class="grid3"><div class="card"><h3>Atrasadas (' + g.late.length + ')</h3>' + taskList(g.late, true) + '</div><div class="card"><h3>Hoy (' + g.hoy.length + ')</h3>' + taskList(g.hoy, true) + '</div><div class="card"><h3>Próximas (' + g.prox.length + ')</h3>' + taskList(g.prox.slice(0, 40), true) + '</div></div>' +
      '<div class="card" style="margin-top:16px"><h3>Hechas los últimos 7 días (' + done.length + ')</h3><ul class="mini">' + (done.sort((a, b) => b[1].hecha_t.localeCompare(a[1].hecha_t)).slice(0, 30).map(p => '<li data-lead="' + p[0].id + '"><span>✓ ' + esc(p[1].txt) + ' · ' + esc(p[0].nombre) + '</span><small>' + fdate(p[1].hecha_t) + ' · ' + esc(uName(p[1].hecha_por)) + '</small></li>').join('') || '<li class="empty">Sin tareas hechas</li>') + '</ul></div>';
    bindSeg(m); bindTasks(m);
  }
  function seg(key, opts, cur) { return '<div class="seg" data-seg="' + key + '">' + opts.map(o => '<button data-val="' + o[0] + '" class="' + (o[0] === cur ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div>'; }
  function bindSeg(m) { $$('[data-seg]', m).forEach(s => $$('button', s).forEach(b => b.onclick = () => { F[s.dataset.seg] = b.dataset.val; saveF(); render(); })); }

  // ---------- filtros comunes ----------
  function filterBar(key, extra) {
    const f = F[key] = F[key] || {};
    const sel = (n, all, opts) => '<select data-f="' + n + '"><option value="">' + all + '</option>' + opts.map(o => '<option value="' + o[0] + '"' + (f[n] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
    const camps = Array.from(new Set(S.leads.map(campOf).filter(Boolean))).sort();
    return '<div class="tools" data-fk="' + key + '"><input type="search" data-f="q" placeholder="Buscar nombre, teléfono, email…" value="' + esc(f.q || '') + '">' +
      sel('temp', 'Toda temperatura', Object.keys(TEMP).map(k => [k, TEMP[k]])) + sel('canal', 'Todos los canales', Object.keys(S.canales).map(k => [k, S.canales[k]])) +
      (can('ver_todo') ? sel('resp', 'Todo el equipo', [['_none', 'Sin asignar']].concat(sellers().map(u => [u.id, u.nombre]))) : '') +
      (camps.length ? sel('camp', 'Todas las campañas', camps.map(c => [c, c])) : '') + (extra || '') + '</div>';
  }
  function bindFilters(m) {
    $$('[data-fk]', m).forEach(bar => $$('[data-f]', bar).forEach(el => el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', () => {
      F[bar.dataset.fk][el.dataset.f] = el.value; saveF(); clearTimeout(bindFilters.t); bindFilters.t = setTimeout(() => { const pos = el.selectionStart; render(); const n = $('[data-fk="' + bar.dataset.fk + '"] [data-f="' + el.dataset.f + '"]'); if (n && el.tagName === 'INPUT') { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }, el.tagName === 'INPUT' ? 250 : 0);
    })));
  }
  function applyF(key, arr) {
    const f = F[key] || {}, q = (f.q || '').toLowerCase();
    return arr.filter(l => (!q || [l.nombre, l.telefono, l.email, l.rut].join(' ').toLowerCase().indexOf(q) > -1) && (!f.temp || l.temperatura === f.temp) && (!f.canal || l.canal === f.canal) &&
      (!f.resp || (f.resp === '_none' ? !l.responsable_id : l.responsable_id === f.resp)) && (!f.camp || campOf(l) === f.camp) && (!f.etapa || l.etapa === f.etapa));
  }

  // ---------- pipeline ----------
  function card(l) {
    const t = today(), nt = openT(l)[0], late = nt && nt.fecha < t;
    return '<div class="lc ' + l.temperatura + '" draggable="true" data-lead="' + l.id + '"><div class="lch"><b>' + esc(l.nombre) + '</b>' + (l.responsable_id ? '<span class="av sm" title="' + esc(uName(l.responsable_id)) + '">' + initials(uName(l.responsable_id)) + '</span>' : '<span class="av sm none" title="Sin asignar">?</span>') + '</div>' +
      '<small>' + esc(S.canales[l.canal] || l.canal) + (campOf(l) ? ' · ' + esc(campOf(l)) : '') + '</small>' +
      '<div class="tags"><span class="tag ' + l.temperatura + '">' + (TEMP[l.temperatura] || '') + ' ' + (l.puntaje || 0) + '</span>' +
      (l.sitio ? '<span class="tag">Sitio ' + esc(l.sitio) + '</span>' : '') +
      (l.visita_fecha && l.etapa === 'visita_agendada' ? '<span class="tag">📅 ' + fdate(l.visita_fecha) + ' ' + esc(l.visita_hora || '') + '</span>' : '') +
      (nt ? '<span class="tag ' + (late ? 'due' : '') + '">' + (late ? '⏰ ' : '→ ') + esc(nt.txt.slice(0, 30)) + '</span>' : activo(l) ? '<span class="tag due">Sin próxima acción</span>' : '') + '</div></div>';
  }
  function pipeline(m) {
    const L = applyF('pipe', S.leads);
    const hide = F.pipeHide !== 'no';
    m.innerHTML = filterBar('pipe', '<label class="chkl"><input type="checkbox" id="phide"' + (hide ? ' checked' : '') + '> Ocultar perdidos</label>') + '<div class="kanban" id="kanban">' + S.etapas.filter(e => !(hide && e === 'perdido')).map(e => {
      const c = L.filter(l => l.etapa === e).sort((a, b) => (b.puntaje || 0) - (a.puntaje || 0));
      const uf = c.reduce((s, l) => s + (+l.valor || 0), 0);
      return '<div class="col" data-e="' + e + '"><h4>' + S.etapa_n[e] + '<span>' + c.length + (uf ? ' · ' + fUF(uf) : '') + '</span></h4><div class="cards">' + c.map(card).join('') + '</div></div>';
    }).join('') + '</div>';
    bindFilters(m); $('#phide').onchange = e => { F.pipeHide = e.target.checked ? '' : 'no'; saveF(); render(); };
    let drag = null;
    $$('.lc', m).forEach(c => { c.ondragstart = ev => { drag = c.dataset.lead; ev.dataTransfer.setData('text', drag); c.classList.add('dragging'); }; c.ondragend = () => c.classList.remove('dragging'); });
    $$('.col', m).forEach(col => {
      col.ondragover = ev => { ev.preventDefault(); col.classList.add('over'); };
      col.ondragleave = () => col.classList.remove('over');
      col.ondrop = ev => { ev.preventDefault(); col.classList.remove('over'); const l = byId(ev.dataTransfer.getData('text') || drag); if (l && l.etapa !== col.dataset.e) setStage(l, col.dataset.e); };
    });
  }

  // ---------- contactos ----------
  let sortK = 'creado', sortD = -1, sel = new Set();
  function contactos(m) {
    const f = F.cont = F.cont || {};
    const L = applyF('cont', S.leads).slice().sort((a, b) => String(a[sortK] == null ? '' : a[sortK]).localeCompare(String(b[sortK] == null ? '' : b[sortK]), 'es', { numeric: true }) * sortD);
    sel = new Set(Array.from(sel).filter(id => L.some(l => l.id === id)));
    const cols = [['creado', 'Ingreso'], ['nombre', 'Nombre'], ['telefono', 'Teléfono'], ['canal', 'Canal'], ['temperatura', 'Temp.'], ['etapa', 'Etapa'], ['responsable_id', 'Responsable'], ['pago', 'Pago'], ['presupuesto', 'Presupuesto'], ['sitio', 'Sitio'], ['_prox', 'Próxima acción']];
    m.innerHTML = filterBar('cont', '<select data-f="etapa"><option value="">Todas las etapas</option>' + S.etapas.map(e => '<option value="' + e + '"' + (f.etapa === e ? ' selected' : '') + '>' + S.etapa_n[e] + '</option>').join('') + '</select>') +
      '<div class="tools"><b class="count">' + L.length + ' contactos</b><span class="grow"></span>' +
      (can('asignar') ? '<span id="bulk" class="bulk" hidden><select id="bAs"><option value="">Asignar a…</option><option value="_none">Sin asignar</option>' + sellers().map(u => '<option value="' + u.id + '">' + esc(u.nombre) + '</option>').join('') + '</select><select id="bEt"><option value="">Mover a etapa…</option>' + S.etapas.map(e => '<option value="' + e + '">' + S.etapa_n[e] + '</option>').join('') + '</select></span>' : '') +
      (can('importar') ? '<button class="btn sm line" id="imp">Importar CSV</button>' : '') + (can('exportar') ? '<a class="btn sm dark" href="/api/crm?a=csv">Exportar Excel</a>' : '') + '</div>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr>' + (can('asignar') ? '<th class="c"><input type="checkbox" id="selAll"></th>' : '') + cols.map(c => '<th data-k="' + c[0] + '">' + c[1] + (sortK === c[0] ? (sortD > 0 ? ' ▲' : ' ▼') : '') + '</th>').join('') + '</tr></thead><tbody>' +
      (L.slice(0, 500).map(l => { const nt = openT(l)[0]; return '<tr data-lead="' + l.id + '">' + (can('asignar') ? '<td class="c"><input type="checkbox" class="rs" value="' + l.id + '"' + (sel.has(l.id) ? ' checked' : '') + '></td>' : '') + '<td>' + fdate(l.creado) + '</td><td><b>' + esc(l.nombre) + '</b><br><small>' + esc(l.email) + '</small></td><td>' + esc(l.telefono) + '</td><td>' + esc(S.canales[l.canal] || l.canal) + '</td><td><span class="tag ' + l.temperatura + '">' + (TEMP[l.temperatura] || '') + '</span></td><td>' + S.etapa_n[l.etapa] + '</td><td>' + esc(uName(l.responsable_id) || '—') + '</td><td>' + lb('pago', l.pago) + '</td><td>' + lb('presupuesto', l.presupuesto) + '</td><td>' + esc(l.sitio || '—') + '</td><td>' + (nt ? '<span class="' + (nt.fecha < today() ? 'red' : '') + '">' + esc(nt.txt.slice(0, 34)) + ' · ' + fdate(nt.fecha) + '</span>' : '—') + '</td></tr>'; }).join('') || '<tr><td colspan="12" class="empty">Sin contactos con estos filtros</td></tr>') + '</tbody></table></div>' + (L.length > 500 ? '<p class="hint">Se muestran los primeros 500. Usa los filtros o exporta.</p>' : '');
    bindFilters(m);
    $$('th[data-k]', m).forEach(th => th.onclick = () => { if (sortK === th.dataset.k) sortD *= -1; else { sortK = th.dataset.k; sortD = 1; } render(); });
    const showBulk = () => { const b = $('#bulk'); if (b) { b.hidden = !sel.size; } };
    $$('.rs', m).forEach(c => c.onchange = () => { c.checked ? sel.add(c.value) : sel.delete(c.value); showBulk(); });
    const sa = $('#selAll'); if (sa) sa.onchange = () => { L.slice(0, 500).forEach(l => sa.checked ? sel.add(l.id) : sel.delete(l.id)); render(); };
    showBulk();
    const bulk = patch => api('lead_bulk', { ids: Array.from(sel), patch }).then(r => { if (r.ok) { toast(r.n + ' contactos actualizados'); sel.clear(); refresh(true); } else toast(r.error || 'Error'); });
    if ($('#bAs')) $('#bAs').onchange = e => e.target.value && bulk({ responsable_id: e.target.value === '_none' ? '' : e.target.value });
    if ($('#bEt')) $('#bEt').onchange = e => e.target.value && bulk({ etapa: e.target.value });
    if ($('#imp')) $('#imp').onclick = importModal;
  }

  // ---------- importar CSV ----------
  function parseCSV(txt) {
    txt = txt.replace(/^\ufeff/, ''); const first = txt.split(/\r?\n/)[0] || '';
    const sep = [';', ',', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (q) { if (c === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true; else if (c === sep) { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  }
  const GUESS = { nombre: /^(nombre( completo)?|name|full.?name|cliente)$/i, first: /^(first.?name|nombre de pila)$/i, last: /^(last.?name|apellidos?)$/i, telefono: /(tel[eé]fono|phone|celular|whatsapp|m[oó]vil|fono)/i, email: /(e-?mail|correo)/i, campana: /(campa[nñ]a|campaign)/i, fecha: /^(fecha|created.?time|date)/i, nota: /(nota|mensaje|comentario|message|observ)/i, rut: /^rut$/i };
  function importModal() {
    const d = modal('<h2>Importar contactos</h2><p class="hint">Sirve para leads de formularios de Meta (Administrador de anuncios › Formularios › Descargar CSV), portales, ferias o planillas antiguas. Si un contacto ya existe por teléfono o email, se suma a su ficha.</p>' +
      '<label class="file">Archivo CSV<input type="file" id="ifile" accept=".csv,text/csv,.txt"></label><div id="iprev"></div>', true);
    $('#ifile', d).onchange = e => {
      const file = e.target.files[0]; if (!file) return;
      file.text().then(txt => {
        const rows = parseCSV(txt); if (rows.length < 2) return ($('#iprev').innerHTML = '<p class="red">No encontré filas.</p>');
        const head = rows[0].map(h => h.trim()), data = rows.slice(1);
        const map = {}; Object.keys(GUESS).forEach(k => { const i = head.findIndex(h => GUESS[k].test(h)); if (i > -1) map[k] = i; });
        const opt = k => '<option value="">—</option>' + head.map((h, i) => '<option value="' + i + '"' + (map[k] === i ? ' selected' : '') + '>' + esc(h) + '</option>').join('');
        $('#iprev').innerHTML = '<p><b>' + data.length + '</b> filas. Revisa qué columna corresponde a cada dato:</p><div class="f3">' +
          [['nombre', 'Nombre completo'], ['first', 'Nombre (si viene separado)'], ['last', 'Apellido'], ['telefono', 'Teléfono'], ['email', 'Email'], ['rut', 'RUT'], ['campana', 'Campaña'], ['fecha', 'Fecha de ingreso'], ['nota', 'Nota / mensaje']].map(x => '<label>' + x[1] + '<select data-map="' + x[0] + '">' + opt(x[0]) + '</select></label>').join('') + '</div>' +
          '<div class="f3"><label>Canal<select id="icanal">' + Object.keys(S.canales).map(k => '<option value="' + k + '"' + (k === 'meta' ? ' selected' : '') + '>' + S.canales[k] + '</option>').join('') + '</select></label><label>Campaña (si no viene en el archivo)<input id="icamp"></label>' +
          '<label>Asignar a<select id="iresp"><option value="">Nadie (asignar después)</option>' + sellers().map(u => '<option value="' + u.id + '">' + esc(u.nombre) + '</option>').join('') + '</select></label></div>' +
          '<label class="chkl"><input type="checkbox" id="iauto"> Activar automatizaciones de lead nuevo (asignación por turno, primer WhatsApp y correo)</label>' +
          '<div class="row"><button class="btn" id="igo">Importar ' + data.length + ' filas</button></div>';
        $('#igo').onclick = () => {
          const M = {}; $$('[data-map]').forEach(s => { if (s.value !== '') M[s.dataset.map] = +s.value; });
          const g = (r, k) => M[k] != null ? (r[M[k]] || '').trim() : '';
          const out = data.map(r => ({ nombre: g(r, 'nombre') || [g(r, 'first'), g(r, 'last')].filter(Boolean).join(' '), telefono: g(r, 'telefono').replace(/^p:/, ''), email: g(r, 'email'), rut: g(r, 'rut'), campana: g(r, 'campana'), fecha: g(r, 'fecha'), nota: g(r, 'nota') }));
          $('#igo').disabled = true; $('#igo').textContent = 'Importando…';
          api('import', { rows: out, canal: $('#icanal').value, campana: $('#icamp').value, responsable_id: $('#iresp').value, automatizar: $('#iauto').checked }).then(r => {
            if (!r.ok) { toast(r.error || 'Error'); $('#igo').disabled = false; return; }
            closeModal(); toast(r.nuevos + ' nuevos, ' + r.existentes + ' ya existían' + (r.omitidos ? ', ' + r.omitidos + ' sin datos' : ''), 5000); refresh(true);
          });
        };
      });
    };
  }

  // ---------- agenda ----------
  function agenda(m) {
    const y = calM.getFullYear(), mo = calM.getMonth(), first = (new Date(y, mo, 1).getDay() + 6) % 7, t = today();
    const scope = F.ascope || 'todo';
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const d = new Date(y, mo, i - first + 1), k = dkey(d);
      const evs = S.leads.filter(l => l.visita_fecha === k && l.etapa !== 'perdido').sort((a, b) => (a.visita_hora || '').localeCompare(b.visita_hora || ''));
      const tk = []; if (scope === 'todo') S.leads.forEach(l => openT(l).forEach(x => { if (x.fecha === k && (x.asignado === S.me.id || can('ver_todo'))) tk.push([l, x]); }));
      cells += '<div class="day' + (d.getMonth() !== mo ? ' out' : '') + (k === t ? ' today' : '') + '"><span class="n">' + d.getDate() + '</span>' +
        evs.map(l => '<span class="ev" data-lead="' + l.id + '">' + esc((l.visita_hora || '') + ' ' + l.nombre) + '</span>').join('') +
        tk.slice(0, 3).map(p => '<span class="ev act" data-lead="' + p[0].id + '">' + esc(TT[p[1].tipo] || 'Tarea') + ' · ' + esc(p[0].nombre) + '</span>').join('') + (tk.length > 3 ? '<span class="more">+' + (tk.length - 3) + '</span>' : '') + '</div>';
      if (i >= 34 && d.getMonth() !== mo) break;
    }
    const up = S.leads.filter(l => l.visita_fecha && l.visita_fecha >= t && l.etapa !== 'perdido').sort((a, b) => (a.visita_fecha + a.visita_hora).localeCompare(b.visita_fecha + b.visita_hora));
    m.innerHTML = '<div class="tools">' + seg('ascope', [['todo', 'Visitas y tareas'], ['visitas', 'Solo visitas']], scope) + '</div><div class="ag"><div class="card"><div class="cal-h"><button class="btn sm line" id="cp">‹</button><b>' + calM.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' }) + '</b><button class="btn sm line" id="cn">›</button></div>' +
      '<div class="cal">' + ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(x => '<div class="dn">' + x + '</div>').join('') + cells + '</div>' +
      '<p class="hint">■ Visita agendada · ┅ Tarea de seguimiento</p></div>' +
      '<div class="card alist"><h3>Próximas visitas</h3><ul class="mini">' + (up.map(l => '<li data-lead="' + l.id + '"><span>' + esc(l.nombre) + '</span><small>' + fdia(l.visita_fecha) + ' ' + esc(l.visita_hora || '') + ' · ' + esc(uName(l.responsable_id) || '—') + '</small></li>').join('') || '<li class="empty">No hay visitas agendadas</li>') + '</ul></div></div>';
    bindSeg(m);
    $('#cp').onclick = () => { calM.setMonth(calM.getMonth() - 1); render(); };
    $('#cn').onclick = () => { calM.setMonth(calM.getMonth() + 1); render(); };
  }

  // ---------- cotizaciones ----------
  function cotizaciones(m) {
    const f = F.cot || '';
    const Q = S.quotes.filter(q => !f || q.estado === f).slice().sort((a, b) => b.creado.localeCompare(a.creado));
    const sum = e => S.quotes.filter(q => e.indexOf(q.estado) > -1);
    const sit = S.config.sitios;
    m.innerHTML = '<p class="ufhoy">' + ufTxt() + ' · los valores en pesos son referenciales</p><div class="sitios">' + sit.filter(s => s.estado !== 'bloqueado').map(s => { const l = s.lead_id && byId(s.lead_id); return '<div class="sitio ' + s.estado + '"><b>Sitio ' + esc(s.id) + '</b><small>' + esc(s.sector) + ' · ' + nf(s.m2, 0) + ' m²</small><strong>' + fUF(s.uf) + '</strong><small>≈ ' + fM(s.uf * S.config.pago.uf) + '</small><span class="st">' + SE[s.estado] + (l ? ' · ' + esc(l.nombre) : '') + '</span><small>' + S.quotes.filter(q => q.sitio_id === s.id && ['enviada', 'vista', 'aceptada'].indexOf(q.estado) > -1).length + ' cotizaciones activas</small></div>'; }).join('') + '</div>' +
      '<div class="tools">' + seg('cot', [['', 'Todas (' + S.quotes.length + ')'], ['borrador', 'Borradores'], ['por_aprobar', 'Por aprobar (' + sum(['por_aprobar']).length + ')'], ['enviada', 'Enviadas'], ['vista', 'Vistas'], ['aceptada', 'Aceptadas'], ['rechazada', 'Rechazadas'], ['vencida', 'Vencidas']], f) + '<span class="grow"></span><span class="hint">Para cotizar, abre la ficha del cliente y toca «Cotizar».</span></div>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>N°</th><th>Fecha</th><th>Cliente</th><th>Sitio</th><th>Precio</th><th>Dcto. contado</th><th>Estado</th><th>Vistas</th><th>Vence</th><th>Ejecutivo</th></tr></thead><tbody>' +
      (Q.map(q => '<tr data-quote="' + q.id + '"><td><b>' + esc(q.num) + '</b></td><td>' + fdate(q.fecha) + '</td><td>' + esc(q.cliente.nombre + ' ' + q.cliente.apellido) + '</td><td>' + esc(q.sitio_id) + '</td><td>' + fUF(q.precio_uf) + '</td><td>' + q.cond.dcto + '%</td><td><span class="qe ' + q.estado + '">' + QE[q.estado] + '</span></td><td>' + ((q.vistas || []).length || '—') + '</td><td>' + fdate(q.vence) + '</td><td>' + esc(q.ejecutivo.nombre) + '</td></tr>').join('') || '<tr><td colspan="10" class="empty">Todavía no hay cotizaciones</td></tr>') + '</tbody></table></div>';
    bindSeg(m);
  }

  // ---------- simulador de crédito (UF ↔ pesos con la UF del día) ----------
  // Misma fórmula que la planilla «Crédito UF 48 cuotas»: tasa anual efectiva → mensual (1+i)^(1/12)-1,
  // cuotas niveladas en UF, interés sobre saldo, primera cuota al mes. CAE estimada = tasa mensual × 12, sin cargos.
  function simular(precioUF, pie, n, tasa, uf) {
    const r = Math.pow(1 + tasa / 100, 1 / 12) - 1, cap = precioUF * (1 - pie / 100), c = cuota(cap, tasa, n);
    const filas = []; let saldo = cap;
    for (let i = 1; i <= n; i++) { const int = saldo * r, am = c - int, fin = Math.max(0, saldo - am); filas.push([i, saldo, c, am, int, fin]); saldo = fin; }
    const intereses = filas.reduce((t, f) => t + f[4], 0);
    return { precioUF, pieUF: precioUF * pie / 100, cap, r, cae: r * 12 * 100, c, intereses, total: c * n, filas, uf, clp: v => fCLP(v * uf) };
  }
  function simulador(m) {
    const P = S.config.pago, disp = S.config.sitios.filter(s => s.estado === 'disponible').sort((a, b) => a.uf - b.uf);
    const st = F.sim || (F.sim = { sitio: (disp[0] || {}).id || '', uf: '', clp: '', pie: P.pieDir, n: P.cuotasDir, tasa: P.tasaDir });
    m.innerHTML = '<div class="card narrow sim"><h3>Simulador de crédito directo</h3><p class="ufhoy">' + ufTxt() + (P.uf_fuente ? ' · ' + esc(P.uf_fuente) : '') + '</p>' +
      '<form id="simf" class="f2"><label style="grid-column:1/-1">Sitio<select name="sitio"><option value="">Otro monto</option>' + disp.map(s => '<option value="' + esc(s.id) + '"' + (s.id === st.sitio ? ' selected' : '') + '>Sitio ' + esc(s.id) + ' · ' + fUF(s.uf) + ' · ' + fM(s.uf * P.uf) + '</option>').join('') + '</select></label>' +
      '<label>Precio en UF<input name="uf" type="number" step="any" value="' + esc(st.uf) + '"></label><label>o precio en pesos<input name="clp" type="number" step="any" value="' + esc(st.clp) + '" placeholder="ej: 100000000"></label>' +
      '<label>Pie (%)<input name="pie" type="number" step="any" value="' + esc(st.pie) + '"></label><label>Cuotas<input name="n" type="number" step="1" value="' + esc(st.n) + '"></label>' +
      '<label>Tasa anual (%)<input name="tasa" type="number" step="any" value="' + esc(st.tasa) + '"></label></form>' +
      '<div id="simr"></div></div>';
    const f = $('#simf'), out = $('#simr');
    const calc = ev => {
      const g = k => f.elements[k].value, s = S.config.sitios.find(x => x.id === g('sitio'));
      if (ev && ev.target.name === 'sitio' && s) { f.elements.uf.value = ''; f.elements.clp.value = ''; }
      if (ev && ev.target.name === 'uf' && g('uf')) { f.elements.sitio.value = ''; f.elements.clp.value = ''; }
      if (ev && ev.target.name === 'clp' && g('clp')) { f.elements.sitio.value = ''; f.elements.uf.value = ''; }
      const s2 = S.config.sitios.find(x => x.id === g('sitio'));
      const pUF = s2 ? s2.uf : +g('uf') || (+g('clp') / P.uf) || 0;
      Object.assign(st, { sitio: g('sitio'), uf: g('uf'), clp: g('clp'), pie: g('pie'), n: g('n'), tasa: g('tasa') });
      if (!pUF || !+g('n')) { out.innerHTML = '<p class="hint">Elige un sitio o escribe un precio.</p>'; return; }
      const x = simular(pUF, +g('pie') || 0, +g('n'), +g('tasa') || 0, P.uf);
      const row = (t, u, c, cls) => '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + t + '</td><td>' + u + '</td><td>' + c + '</td></tr>';
      out.innerHTML = '<table class="tbl simt"><thead><tr><th></th><th>UF</th><th>Pesos (UF del día)</th></tr></thead><tbody>' +
        row('Precio' + (s2 ? ' sitio ' + esc(s2.id) : ''), fUF(x.precioUF, 2), fCLP(x.precioUF * P.uf)) +
        row('Pie ' + nf(g('pie'), 2) + '%', fUF(x.pieUF, 2), x.clp(x.pieUF)) +
        row('Capital financiado', fUF(x.cap, 2), x.clp(x.cap)) +
        row('Cuota mensual (' + g('n') + ')', '<b>' + fUF(x.c, 4) + '</b>', '<b>' + x.clp(x.c) + '</b>', 'dest') +
        row('Intereses totales', fUF(x.intereses, 2), x.clp(x.intereses)) +
        row('Total de las cuotas', fUF(x.total, 2), x.clp(x.total)) + '</tbody></table>' +
        '<p class="hint">Tasa anual ' + nf(g('tasa'), 2) + '% · mensual ' + nf(x.r * 100, 6) + '% · CAE estimada ' + nf(x.cae, 4) + '% (sin seguros ni gastos). Cada cuota se paga en pesos al valor de la UF de su vencimiento; los pesos de hoy son referenciales.</p>' +
        '<div class="row"><button class="btn sm" type="button" id="simcp">Copiar para WhatsApp</button></div>' +
        '<details class="qh"><summary>Ver las ' + x.filas.length + ' cuotas</summary><div class="tablewrap"><table class="tbl"><thead><tr><th>N°</th><th>Saldo inicial</th><th>Cuota</th><th>Capital</th><th>Interés</th><th>Saldo final</th></tr></thead><tbody>' +
        x.filas.map(r => '<tr><td>' + r[0] + '</td><td>' + nf(r[1], 4) + '</td><td>' + nf(r[2], 4) + '</td><td>' + nf(r[3], 4) + '</td><td>' + nf(r[4], 4) + '</td><td>' + nf(r[5], 4) + '</td></tr>').join('') + '</tbody></table></div></details>';
      $('#simcp').onclick = () => {
        const t = (s2 ? 'Sitio ' + s2.id + ' de ' + PRY().nombre + ': ' : 'Simulación: ') + fUF(x.precioUF, 2) + ' (' + fCLP(x.precioUF * P.uf) + ' con la UF de hoy).\n' +
          'Pie ' + nf(g('pie'), 2) + '%: ' + fUF(x.pieUF, 2) + ' (' + x.clp(x.pieUF) + ').\n' +
          g('n') + ' cuotas mensuales de ' + fUF(x.c, 2) + ' (unos ' + x.clp(x.c) + ' al mes), tasa anual ' + nf(g('tasa'), 2) + '%.\n' +
          'Las cuotas se pagan en pesos al valor de la UF de cada mes. Simulación referencial, sin seguros ni gastos.';
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Copiado: pégalo en WhatsApp'), () => { prompt('Copia el texto:', t); });
      };
    };
    f.addEventListener('input', calc); calc();
  }
  const qLink = (q, interno) => location.origin + '/cotizacion?n=' + q.id + '&k=' + q.token + (interno ? '&i=1' : '');
  function cuota(P, tasa, n) { const r = Math.pow(1 + tasa / 100, 1 / 12) - 1; if (!n) return 0; return r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n)); }
  function quoteModal(q, lead) {
    lead = lead || (q && byId(q.lead_id)); if (!lead) return toast('No tienes acceso a ese cliente');
    const editable = !q || ['borrador', 'por_aprobar'].indexOf(q.estado) > -1;
    const P = S.config.pago, c = q ? q.cond : P;
    const parts = (lead.nombre || '').split(' ');
    const cli = q ? q.cliente : { nombre: parts[0] || '', apellido: parts.slice(1).join(' '), rut: lead.rut || '', tel: lead.telefono || '', mail: lead.email || '' };
    const sitioSel = q ? q.sitio_id : (lead.sitio && S.config.sitios.some(s => s.id === lead.sitio) ? lead.sitio : (S.config.sitios.find(s => s.estado === 'disponible') || {}).id);
    const fld = (n, l, v, t, cls) => '<label>' + l + '<input name="' + n + '" value="' + esc(v == null ? '' : v) + '"' + (t ? ' type="' + t + '" step="any"' : '') + (editable ? '' : ' disabled') + (cls ? ' class="' + cls + '"' : '') + '></label>';
    const d = modal('<h2>' + (q ? 'Cotización ' + esc(q.num) + ' <span class="qe ' + q.estado + '">' + QE[q.estado] + '</span>' : 'Nueva cotización') + '</h2><p class="hint">' + esc(lead.nombre) + ' · una cotización por sitio, 2 páginas A4.' + (q && q.vistas && q.vistas.length ? ' El cliente la abrió ' + q.vistas.length + ' vez/veces, la última ' + fdate(q.vistas[q.vistas.length - 1]) + '.' : '') + '</p>' +
      '<form id="qf"><div class="qgrid"><div>' +
      '<h4>Sitio</h4><div class="lotes">' + S.config.sitios.map(s => '<label class="' + s.estado + '"><input type="radio" name="sitio_id" value="' + s.id + '"' + (s.id === sitioSel ? ' checked' : '') + (editable ? '' : ' disabled') + '> <b>' + s.id + '</b> <span>' + esc(s.sector) + ' · ' + nf(s.m2) + ' m²</span><span>' + fUF(s.uf) + '</span><em>' + SE[s.estado] + '</em></label>').join('') + '</div>' +
      '<h4>Cliente</h4><div class="f2">' + fld('c_nombre', 'Nombre', cli.nombre) + fld('c_apellido', 'Apellido', cli.apellido) + fld('c_rut', 'RUT', cli.rut) + fld('c_tel', 'Teléfono', cli.tel) + fld('c_mail', 'Email', cli.mail) + fld('fecha', 'Fecha', q ? q.fecha : today(), 'date') + '</div>' +
      '</div><div>' +
      '<h4>Precio y condiciones</h4><div class="f2">' + fld('precio_uf', 'Precio lista (UF)', q ? q.precio_uf : '', 'number') + fld('uf', 'Valor UF ($)', c.uf, 'number') + fld('validez', 'Validez (días)', c.validez, 'number') + fld('reserva', 'Reserva (UF)', c.reserva, 'number', 'sup') +
      fld('dcto', 'Dcto. contado (%)', c.dcto, 'number', 'sup') + fld('pieHip', 'Pie hipotecario (%)', c.pieHip, 'number', 'sup') + fld('tasaHip', 'Tasa hipotecaria (%)', c.tasaHip, 'number', 'sup') + fld('aniosHip', 'Plazo hipotecario (años)', c.aniosHip, 'number', 'sup') +
      fld('pieDir', 'Pie crédito directo (%)', c.pieDir, 'number', 'sup') + fld('cuotasDir', 'Cuotas crédito directo', c.cuotasDir, 'number', 'sup') + fld('tasaDir', 'Tasa crédito directo (%)', c.tasaDir, 'number', 'sup') + '<label class="chkl"><input type="checkbox" name="borrador"' + (c.borrador ? ' checked' : '') + (editable ? '' : ' disabled') + '> Marcar «condiciones por confirmar»</label></div>' +
      '<p class="hint">' + (can('aprobar') ? '' : 'Un descuento sobre ' + P.dctoMaxVendedor + '% o un precio bajo lista queda «por aprobar» por jefatura. ') + 'Los campos con borde naranjo son condiciones propuestas que la administración debe confirmar.</p>' +
      '<div class="qsum" id="qsum"></div></div></div>' +
      '<label>Notas internas<textarea name="notas" rows="2"' + (editable ? '' : ' disabled') + '>' + esc(q ? q.notas : '') + '</textarea></label>' +
      '<div class="row qact">' + (editable ? '<button class="btn" type="submit">' + (q ? 'Guardar cambios' : 'Crear cotización') + '</button>' : '') +
      (q ? '<a class="btn line" target="_blank" rel="noopener" href="' + qLink(q, true) + '">Ver / imprimir PDF</a>' : '') +
      (q && q.estado === 'por_aprobar' && can('aprobar') ? '<button class="btn dark" type="button" data-qs="borrador">Aprobar</button>' : '') +
      (q && ['borrador', 'enviada', 'vista'].indexOf(q.estado) > -1 && lead.telefono ? '<a class="btn wa" target="_blank" rel="noopener" id="qwa" href="#">Enviar por WhatsApp</a>' : '') +
      (q && ['borrador', 'enviada', 'vista'].indexOf(q.estado) > -1 && S.integraciones.email && (q.cliente.mail || lead.email) ? '<button class="btn line" type="button" id="qmail">Enviar por correo</button>' : '') +
      (q && ['enviada', 'vista'].indexOf(q.estado) > -1 ? '<button class="btn line" type="button" data-qs="aceptada">Aceptada (reserva)</button><button class="btn line" type="button" data-qs="rechazada">Rechazada</button>' : '') +
      (q && ['anulada', 'aceptada'].indexOf(q.estado) === -1 ? '<button class="lnk" type="button" data-qs="anulada">Anular</button>' : '') +
      (q && !editable ? '<button class="btn line" type="button" id="qcopy">Nueva versión</button>' : '') + '</div></form>' +
      (q ? '<details class="qh"><summary>Historial de la cotización</summary><ul class="hist">' + q.historial.slice().reverse().map(h => '<li>' + esc(h.txt) + '<small>' + fdate(h.t) + '</small></li>').join('') + '</ul></details>' : ''), true);
    const form = $('#qf', d);
    const val = n => form.elements[n] ? form.elements[n].value : '';
    function sumario() {
      const s = S.config.sitios.find(x => x.id === (form.querySelector('[name=sitio_id]:checked') || {}).value); if (!s) return;
      const pr = +val('precio_uf') || s.uf, uf = +val('uf') || 0, n = +val('aniosHip') * 12, nd = +val('cuotasDir');
      const cont = pr * (1 - (+val('dcto') || 0) / 100), pieH = pr * (+val('pieHip') || 0) / 100, pieD = pr * (+val('pieDir') || 0) / 100;
      const divH = cuota(pr - pieH, +val('tasaHip') || 0, n), cuoD = cuota(pr - pieD, +val('tasaDir') || 0, nd);
      $('#qsum').innerHTML = '<div><span>Contado</span><b>' + fUF(cont, 2) + '</b><small>' + fCLP(cont * uf) + '</small></div><div><span>Hipotecario: pie / dividendo</span><b>' + fUF(pieH, 2) + ' / ' + fUF(divH, 2) + '</b><small>' + fCLP(divH * uf) + ' al mes</small></div><div><span>Directo: pie / cuota</span><b>' + fUF(pieD, 2) + ' / ' + fUF(cuoD, 2) + '</b><small>' + nd + ' cuotas · ' + fCLP(cuoD * uf) + '</small></div>';
      if (!val('precio_uf') && form.elements.precio_uf) form.elements.precio_uf.placeholder = s.uf;
    }
    form.addEventListener('input', sumario); sumario();
    form.onsubmit = e => {
      e.preventDefault();
      const cond = {}; ['uf', 'validez', 'reserva', 'dcto', 'pieHip', 'tasaHip', 'aniosHip', 'pieDir', 'cuotasDir', 'tasaDir'].forEach(k => cond[k] = val(k)); cond.borrador = form.elements.borrador.checked;
      const sid = (form.querySelector('[name=sitio_id]:checked') || {}).value; if (!sid) return toast('Elige un sitio');
      api('quote_save', { id: q && q.id, lead_id: lead.id, sitio_id: sid, precio_uf: val('precio_uf'), fecha: val('fecha'), notas: val('notas'), cond, cliente: { nombre: val('c_nombre'), apellido: val('c_apellido'), rut: val('c_rut'), tel: val('c_tel'), mail: val('c_mail') } })
        .then(r => { if (!r.ok) return toast(r.error || 'No se pudo guardar'); merge(r); toast(r.quote.estado === 'por_aprobar' ? 'Guardada: espera aprobación de jefatura' : 'Cotización ' + r.quote.num + ' guardada'); quoteModal(r.quote, r.lead); });
    };
    const state = (estado, via) => api('quote_state', { id: q.id, estado, via }).then(r => { if (!r.ok) return toast(r.error || 'No se pudo'); merge(r); toast('Cotización: ' + QE[r.quote.estado]); quoteModal(r.quote, r.lead); });
    $$('[data-qs]', d).forEach(b => b.onclick = () => { if (b.dataset.qs === 'anulada' && !confirm('¿Anular la cotización ' + q.num + '?')) return; state(b.dataset.qs); });
    const wa = $('#qwa', d); if (wa) { const p = S.config.plantillas.find(x => x.id === 'wa_cotizacion'); wa.href = waLink(lead, fill(p ? p.texto : '{{link_cotizacion}}', lead, q)); wa.addEventListener('click', () => setTimeout(() => state('enviada', 'WhatsApp'), 300)); }
    const ml = $('#qmail', d); if (ml) ml.onclick = () => state('enviada', 'email');
    const cp = $('#qcopy', d); if (cp) cp.onclick = () => { const nq = JSON.parse(JSON.stringify(q)); delete nq.id; nq.estado = 'borrador'; quoteModal(null, lead); setTimeout(() => { const f = $('#qf'); Object.entries({ c_nombre: q.cliente.nombre, c_apellido: q.cliente.apellido, c_rut: q.cliente.rut, c_tel: q.cliente.tel, c_mail: q.cliente.mail, precio_uf: q.precio_uf }).forEach(([k, v]) => { if (f.elements[k]) f.elements[k].value = v; }); Object.keys(q.cond).forEach(k => { if (f.elements[k] && k !== 'borrador') f.elements[k].value = q.cond[k]; }); const r = f.querySelector('[value="' + q.sitio_id + '"]'); if (r) r.checked = true; f.dispatchEvent(new Event('input')); }, 0); };
  }

  // ---------- reportes ----------
  function reportes(m) {
    const per = F.per || '30', tab = F.rtab || (can('reportes') ? 'equipo' : 'yo');
    const from = per === 'todo' ? '' : new Date(Date.now() - (+per) * 864e5).toISOString();
    const inP = iso => iso && (!from || iso >= from);
    const L = S.leads.filter(l => inP(l.creado));
    const tabs = can('reportes') ? [['equipo', 'Equipo de ventas'], ['campanas', 'Campañas y canales'], ['embudo', 'Embudo']] : [['yo', 'Mi rendimiento'], ['embudo', 'Mi embudo']];
    let html = '<div class="tools">' + seg('rtab', tabs, tab) + '<span class="grow"></span>' + seg('per', [['7', '7 días'], ['30', '30 días'], ['90', '90 días'], ['365', '12 meses'], ['todo', 'Todo']], per) + '</div>';
    const ufv = S.config.pago.uf;
    const reached = (l, e) => !!(l.etapa_t && l.etapa_t[e]) || S.etapas.indexOf(l.etapa) >= S.etapas.indexOf(e) && l.etapa !== 'perdido';
    if (tab === 'equipo' || tab === 'yo') {
      const users = tab === 'yo' ? [S.me] : S.users.filter(u => u.activo || S.leads.some(l => l.responsable_id === u.id));
      const rows = users.map(u => {
        const mine = L.filter(l => l.responsable_id === u.id);
        const resp = mine.filter(l => l.primer_contacto).map(l => (new Date(l.primer_contacto) - new Date(l.asignado_t && l.asignado_t > l.creado ? l.asignado_t : l.creado)) / 36e5);
        let acts = 0; S.leads.forEach(l => (l.historial || []).forEach(h => { if (h.autor === u.nombre && inP(h.t) && ['actividad', 'whatsapp', 'email', 'llamada', 'nota', 'cotizacion'].indexOf(h.tipo) > -1) acts++; }));
        const tdone = S.leads.reduce((n, l) => n + (l.tareas || []).filter(t => t.hecha_por === u.id && inP(t.hecha_t)).length, 0);
        const late = S.leads.reduce((n, l) => n + openT(l).filter(t => t.asignado === u.id && t.fecha < today()).length, 0);
        const all = S.leads.filter(l => l.responsable_id === u.id);
        const vis = all.filter(l => inP(l.etapa_t && l.etapa_t.visito)).length;
        const cots = S.quotes.filter(q => (q.autor_id === u.id) && inP(q.creado)).length;
        const ven = all.filter(l => l.etapa === 'vendido' && inP(l.etapa_t && l.etapa_t.vendido));
        return { u, n: mine.length, cont: mine.filter(l => l.primer_contacto).length, resp: median(resp), acts, tdone, late, vis, cots, ven: ven.length, venUF: ven.reduce((s, l) => s + (+l.valor || 0), 0), act: all.filter(activo).length };
      });
      const T = k => rows.reduce((s, r) => s + (r[k] || 0), 0);
      html += '<div class="kpis">' + [['Leads nuevos', L.length], ['Contactados', pct(T('cont'), T('n'))], ['Respuesta mediana', hrs(median(rows.map(r => r.resp)))], ['Visitas', T('vis')], ['Cotizaciones', T('cots')], ['Ventas', T('ven') + (T('venUF') ? ' · ' + fUF(T('venUF')) : '')]].map(x => '<div class="kpi"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>').join('') + '</div>' +
        '<div class="tablewrap"><table class="tbl rep"><thead><tr><th>Vendedor</th><th>Leads asignados</th><th>Contactados</th><th>1ª respuesta (mediana)</th><th>Actividades</th><th>Tareas hechas</th><th>Tareas atrasadas</th><th>Visitas</th><th>Cotizaciones</th><th>Ventas</th><th>Conversión</th><th>Cartera activa</th></tr></thead><tbody>' +
        rows.sort((a, b) => b.ven - a.ven || b.vis - a.vis || b.n - a.n).map(r => '<tr><td><span class="av sm">' + initials(r.u.nombre) + '</span> ' + esc(r.u.nombre) + '<br><small>' + esc((S.roles[r.u.rol] || {}).n || '') + '</small></td><td>' + r.n + '</td><td>' + pct(r.cont, r.n) + '</td><td class="' + (r.resp > 2 ? 'red' : r.resp != null ? 'green' : '') + '">' + hrs(r.resp) + '</td><td>' + r.acts + '</td><td>' + r.tdone + '</td><td class="' + (r.late ? 'red' : '') + '">' + r.late + '</td><td>' + r.vis + '</td><td>' + r.cots + '</td><td><b>' + r.ven + '</b>' + (r.venUF ? '<br><small>' + fUF(r.venUF) + '</small>' : '') + '</td><td>' + pct(r.ven, r.n) + '</td><td>' + r.act + '</td></tr>').join('') + '</tbody></table></div>' +
        '<p class="hint">1ª respuesta: tiempo entre que el lead se asigna y el primer contacto registrado (WhatsApp, llamada, tarea hecha o cambio de etapa). Meta sugerida: menos de 1 hora. Actividades: WhatsApp, llamadas, correos, notas y cotizaciones registradas en el período.</p>';
    }
    if (tab === 'campanas') {
      const grp = (keyFn) => { const g = {}; L.forEach(l => { const k = keyFn(l) || '(sin dato)'; (g[k] = g[k] || []).push(l); }); return g; };
      const camp = S.config.campanas;
      const spend = k => camp.filter(c => c.utm === k || c.nombre === k).reduce((s, c) => s + (+c.inversion || 0), 0);
      const tbl = (title, g, withSpend) => '<div class="card"><h3>' + title + '</h3><div class="tablewrap"><table class="tbl rep"><thead><tr><th></th><th>Leads</th><th>🔥 Calientes</th><th>Contactados</th><th>Visitas</th><th>Cotizados</th><th>Ventas</th><th>Conv.</th>' + (withSpend ? '<th>Inversión</th><th>Costo por lead</th><th>Costo por visita</th><th>Costo por venta</th><th>Retorno</th>' : '') + '</tr></thead><tbody>' +
        Object.keys(g).sort((a, b) => g[b].length - g[a].length).map(k => {
          const a = g[k], v = a.filter(l => reached(l, 'visito')).length, ve = a.filter(l => l.etapa === 'vendido'), sp = withSpend ? spend(k) : 0, uf = ve.reduce((s, l) => s + (+l.valor || 0), 0) * ufv;
          return '<tr><td><b>' + esc(withSpend === 'canal' ? S.canales[k] || k : k) + '</b></td><td>' + a.length + '</td><td>' + pct(a.filter(l => l.temperatura === 'caliente').length, a.length) + '</td><td>' + pct(a.filter(l => l.primer_contacto).length, a.length) + '</td><td>' + v + '</td><td>' + a.filter(l => S.quotes.some(q => q.lead_id === l.id)).length + '</td><td>' + ve.length + '</td><td>' + pct(ve.length, a.length) + '</td>' +
            (withSpend === true ? '<td>' + (sp ? fCLP(sp) : '—') + '</td><td>' + (sp ? fCLP(sp / a.length) : '—') + '</td><td>' + (sp && v ? fCLP(sp / v) : '—') + '</td><td>' + (sp && ve.length ? fCLP(sp / ve.length) : '—') + '</td><td>' + (sp && uf ? Math.round(uf / sp) + 'x' : '—') + '</td>' : withSpend ? '<td colspan="5"></td>' : '') + '</tr>';
        }).join('') + '</tbody></table></div></div>';
      const totSp = camp.reduce((s, c) => s + (+c.inversion || 0), 0);
      html += '<div class="kpis">' + [['Leads', L.length], ['Inversión registrada', fCLP(totSp)], ['Costo por lead', totSp && L.length ? fCLP(totSp / L.length) : '—'], ['Calientes', pct(L.filter(l => l.temperatura === 'caliente').length, L.length)], ['Ventas', L.filter(l => l.etapa === 'vendido').length]].map(x => '<div class="kpi"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>').join('') + '</div>' +
        '<div class="card"><h3>Leads por semana y canal</h3>' + weekChart(L) + '</div>' +
        tbl('Por canal de entrada', grp(l => l.canal), 'canal') + tbl('Por campaña', grp(campOf), true) + tbl('Por fuente (utm_source)', grp(l => l.origen && l.origen.utm_source), false) +
        '<p class="hint">La inversión de cada campaña se registra en Configuración › Campañas (el nombre o el utm_campaign debe coincidir con el de los leads). Retorno = ventas en pesos ÷ inversión.</p>';
    }
    if (tab === 'embudo') {
      const st = S.etapas.filter(e => e !== 'perdido'), n0 = L.length;
      const counts = st.map(e => L.filter(l => reached(l, e)).length);
      const lost = L.filter(l => l.etapa === 'perdido'), mot = {}; lost.forEach(l => { const k = l.motivo_perdida || 'Sin motivo'; mot[k] = (mot[k] || 0) + 1; });
      const tAvg = (a, b) => median(L.filter(l => l.etapa_t && l.etapa_t[a] && l.etapa_t[b]).map(l => (new Date(l.etapa_t[b]) - new Date(l.etapa_t[a])) / 864e5));
      html += '<div class="grid2"><div class="card"><h3>Embudo de leads del período (' + n0 + ')</h3><div class="funnel">' + st.map((e, i) => '<div class="frow"><span>' + S.etapa_n[e] + '</span><div class="ftrack"><i style="width:' + (n0 ? counts[i] / n0 * 100 : 0) + '%"></i></div><b>' + counts[i] + '</b><small>' + (i ? pct(counts[i], counts[i - 1]) : '') + '</small></div>').join('') + '</div><p class="hint">Cada barra cuenta los leads que llegaron al menos a esa etapa; el % es la conversión desde la etapa anterior.</p></div>' +
        '<div class="card"><h3>Tiempos medianos</h3><ul class="mini"><li><span>Nuevo → visita</span><small>' + (tAvg('nuevo', 'visito') != null ? nf(tAvg('nuevo', 'visito'), 1) + ' días' : '—') + '</small></li><li><span>Visita → negociación</span><small>' + (tAvg('visito', 'negociacion') != null ? nf(tAvg('visito', 'negociacion'), 1) + ' días' : '—') + '</small></li><li><span>Nuevo → venta</span><small>' + (tAvg('nuevo', 'vendido') != null ? nf(tAvg('nuevo', 'vendido'), 1) + ' días' : '—') + '</small></li></ul>' +
        '<h3 style="margin-top:18px">Motivos de pérdida (' + lost.length + ')</h3><ul class="mini">' + (Object.keys(mot).sort((a, b) => mot[b] - mot[a]).map(k => '<li><span>' + esc(k) + '</span><small>' + mot[k] + '</small></li>').join('') || '<li class="empty">Sin perdidos</li>') + '</ul></div></div>';
    }
    m.innerHTML = html; bindSeg(m);
  }
  function weekChart(L) {
    const weeks = 12, now = new Date(), start = new Date(now); start.setDate(start.getDate() - ((now.getDay() + 6) % 7) - (weeks - 1) * 7); start.setHours(0, 0, 0, 0);
    const chs = Object.keys(S.canales).filter(c => S.leads.some(l => l.canal === c));
    const data = Array.from({ length: weeks }, (_, i) => { const a = new Date(start.getTime() + i * 7 * 864e5), b = new Date(a.getTime() + 7 * 864e5); const o = { a }; chs.forEach(c => o[c] = S.leads.filter(l => l.canal === c && new Date(l.creado) >= a && new Date(l.creado) < b).length); return o; });
    const max = Math.max(1, ...data.map(d => chs.reduce((s, c) => s + d[c], 0)));
    const W = 720, H = 200, bw = W / weeks;
    let svg = '<svg viewBox="0 0 ' + W + ' ' + (H + 30) + '" class="chart" role="img" aria-label="Leads por semana">';
    data.forEach((d, i) => { let y = H; chs.forEach((c, j) => { const h = d[c] / max * (H - 26); if (h) { y -= h; svg += '<rect x="' + (i * bw + 8) + '" y="' + y + '" width="' + (bw - 16) + '" height="' + h + '" fill="' + COLORS[j % COLORS.length] + '"><title>' + S.canales[c] + ': ' + d[c] + '</title></rect>'; } }); const tot = chs.reduce((s, c) => s + d[c], 0); if (tot) svg += '<text x="' + (i * bw + bw / 2) + '" y="' + (y - 4) + '" text-anchor="middle" class="cv">' + tot + '</text>'; svg += '<text x="' + (i * bw + bw / 2) + '" y="' + (H + 18) + '" text-anchor="middle" class="cl">' + d.a.getDate() + '/' + (d.a.getMonth() + 1) + '</text>'; });
    return svg + '</svg><div class="legend">' + chs.map((c, j) => '<span><i style="background:' + COLORS[j % COLORS.length] + '"></i>' + S.canales[c] + '</span>').join('') + '</div>';
  }

  // ---------- automatizaciones ----------
  function automatizaciones(m) {
    const A = S.config.automatizaciones, Pl = S.config.plantillas;
    const desc = r => { const t = S.triggers[r.trigger] + (r.trigger === 'etapa' ? ': ' + S.etapa_n[r.etapa] : '') + (r.dias ? ' (' + r.dias + ' días)' : ''); return t + ' → ' + r.pasos.map(p => (p.espera ? 'día ' + p.espera + ': ' : '') + (S.acciones[p.accion] || p.accion).replace(' con plantilla', '').replace(' (por turno)', '') + (p.plantilla ? ' «' + ((Pl.find(x => x.id === p.plantilla) || {}).nombre || p.plantilla) + '»' : '') + (p.si && S.condiciones && S.condiciones[p.si] ? ' (' + S.condiciones[p.si].replace('Solo si ', 'si ') + ')' : '')).join(', '); };
    const cola = S.leads.reduce((n, l) => n + (l.cola || []).length, 0);
    m.innerHTML = (can('automatizaciones') ? '<div class="card"><h3>Reglas de seguimiento <span><button class="btn sm" id="anew">+ Regla</button> <button class="btn sm line" id="arun">Ejecutar ahora</button></span></h3>' +
      '<p class="hint">Se revisan solas cada día a las 9:00 y cada vez que alguien abre el CRM. ' + cola + ' pasos programados en cola. Último ciclo: ' + fdate(S.ultimo_tick) + '.' + (S.integraciones.whatsapp ? '' : ' WhatsApp en modo asistido: cada mensaje queda como tarea con el texto listo para enviar.') + ' Ningún mensaje se repite: si ya se envió a mano o por otra vía (por ejemplo, el brochure), se omite.' + (S.integraciones.email ? '' : ' Correo: falta configurar Resend, los pasos de correo se omiten.') + '</p>' +
      '<ul class="rules">' + A.map((r, i) => '<li><label class="sw"><input type="checkbox" data-tog="' + i + '"' + (r.activa ? ' checked' : '') + '><i></i></label><div data-ed="' + i + '"><b>' + esc(r.nombre) + '</b><small>' + esc(desc(r)) + ((r.filtro.canal || []).length ? ' · solo ' + r.filtro.canal.map(c => S.canales[c]).join(', ') : '') + ((r.filtro.temperatura || []).length ? ' · ' + r.filtro.temperatura.join(', ') : '') + '</small></div><button class="lnk" data-ed="' + i + '">Editar</button></li>').join('') + '</ul></div>' : '') +
      (can('plantillas') ? '<div class="card" style="margin-top:16px"><h3>Plantillas de mensajes <button class="btn sm" id="pnew">+ Plantilla</button></h3><p class="hint">Variables: {{nombre}}, {{nombre_completo}}, {{vendedor}}, {{vendedor_tel}}, {{sitio}}, {{fecha_visita}}, {{hora_visita}}, {{brochure}}, {{mapa}}, {{link_cotizacion}}</p><div class="tplgrid">' +
        Pl.map((p, i) => '<div class="tpl" data-pe="' + i + '"><span class="tag">' + (p.canal === 'email' ? '✉ Correo' : 'WhatsApp') + (p.meta ? ' · Meta: ' + esc(p.meta) : '') + '</span><b>' + esc(p.nombre) + '</b><p>' + esc((p.asunto ? p.asunto + ' — ' : '') + p.texto).slice(0, 150) + '…</p></div>').join('') + '</div></div>' : '');
    const save = (key, value, msg) => api('config_save', { key, value }).then(r => { if (r.ok) { S.config = r.config; toast(msg || 'Guardado'); closeModal(); render(); } else toast(r.error || 'Error'); });
    $$('[data-tog]', m).forEach(c => c.onchange = () => { const A2 = JSON.parse(JSON.stringify(A)); A2[c.dataset.tog].activa = c.checked; save('automatizaciones', A2, c.checked ? 'Regla activada' : 'Regla pausada'); });
    $$('[data-ed]', m).forEach(b => b.onclick = () => ruleModal(+b.dataset.ed, save));
    if ($('#anew')) $('#anew').onclick = () => ruleModal(-1, save);
    if ($('#arun')) $('#arun').onclick = () => api('auto_run', {}).then(r => { toast(r.ok ? 'Listo: ' + r.cambios + ' leads con cambios, ' + r.envios + ' envíos' : r.error); refresh(true); });
    $$('[data-pe]', m).forEach(b => b.onclick = () => tplModal(+b.dataset.pe, save));
    if ($('#pnew')) $('#pnew').onclick = () => tplModal(-1, save);
  }
  function ruleModal(i, save) {
    const A = JSON.parse(JSON.stringify(S.config.automatizaciones));
    const r = i > -1 ? A[i] : { nombre: '', activa: true, trigger: 'lead_nuevo', filtro: { canal: [], temperatura: [] }, pasos: [{ espera: 0, accion: 'whatsapp', plantilla: 'wa_bienvenida' }], detener: true };
    r.filtro = r.filtro || {}; r.filtro.canal = r.filtro.canal || []; r.filtro.temperatura = r.filtro.temperatura || []; r.etapas = r.etapas || [];
    const opts = (o, cur) => Object.keys(o).map(k => '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(o[k]) + '</option>').join('');
    const pl = (canal, cur) => '<option value="">—</option>' + S.config.plantillas.filter(p => !canal || p.canal === canal).map(p => '<option value="' + p.id + '"' + (p.id === cur ? ' selected' : '') + '>' + esc(p.nombre) + '</option>').join('');
    const chks = (name, o, cur) => '<div class="chks">' + Object.keys(o).map(k => '<label><input type="checkbox" name="' + name + '" value="' + k + '"' + (cur.indexOf(k) > -1 ? ' checked' : '') + '> ' + esc(o[k]) + '</label>').join('') + '</div>';
    const stepRow = (p, j) => '<div class="step" data-j="' + j + '"><label>Esperar (días)<input type="number" min="0" name="espera" value="' + (p.espera || 0) + '"></label><label>Acción<select name="accion">' + opts(S.acciones, p.accion) + '</select></label>' +
      '<label class="pw">Plantilla<select name="plantilla">' + pl(p.accion === 'email' ? 'email' : p.accion === 'whatsapp' ? 'whatsapp' : '', p.plantilla) + '</select></label><label class="pt">Tarea<input name="txt" value="' + esc(p.txt || '') + '" placeholder="Ej: Llamar para cerrar"></label><label class="pt">Tipo<select name="tipo">' + opts(TT, p.tipo) + '</select></label><label class="pe">Etapa<select name="etapa">' + opts(S.etapa_n, p.etapa) + '</select></label><label>Condición<select name="si"><option value="">Siempre</option>' + Object.keys(S.condiciones || {}).map(k => '<option value="' + k + '"' + (p.si === k ? ' selected' : '') + '>' + esc(S.condiciones[k]) + '</option>').join('') + '</select></label><button type="button" class="lnk" data-rm="' + j + '">Quitar</button></div>';
    const d = modal('<h2>' + (i > -1 ? 'Editar regla' : 'Nueva regla') + '</h2><form id="rf"><label>Nombre<input name="nombre" value="' + esc(r.nombre) + '" required></label>' +
      '<div class="f3"><label>Cuándo<select name="trigger">' + opts(S.triggers, r.trigger) + '</select></label><label class="tE">Etapa<select name="etapa">' + opts(S.etapa_n, r.etapa) + '</select></label><label class="tD">Días<input type="number" min="1" name="dias" value="' + (r.dias || 3) + '"></label></div>' +
      '<div class="tI"><span class="lab">Solo si está en estas etapas</span>' + chks('etapas', S.etapa_n, r.etapas) + '</div>' +
      '<span class="lab">Solo leads de estos canales (vacío = todos)</span>' + chks('canal', S.canales, r.filtro.canal) + '<span class="lab">Temperatura (vacío = todas)</span>' + chks('temperatura', TEMP, r.filtro.temperatura) +
      '<h4>Pasos</h4><div id="steps">' + r.pasos.map(stepRow).join('') + '</div><button type="button" class="btn sm line" id="addst">+ Paso</button>' +
      '<label class="chkl"><input type="checkbox" name="detener"' + (r.detener ? ' checked' : '') + '> Detener los pasos pendientes si el lead cambia de etapa</label><label class="chkl"><input type="checkbox" name="activa"' + (r.activa ? ' checked' : '') + '> Regla activa</label>' +
      '<div class="row">' + (i > -1 ? '<button type="button" class="lnk red" id="rdel">Eliminar regla</button><span class="grow"></span>' : '') + '<button class="btn">Guardar</button></div></form>', true);
    const f = $('#rf', d);
    const sync = () => { const t = f.elements.trigger.value; $('.tE', d).hidden = t !== 'etapa'; $('.tD', d).hidden = ['inactividad', 'visita_antes', 'llamada_antes', 'brochure_enviado', 'visita_no_realizada'].indexOf(t) === -1; $('.tI', d).hidden = ['inactividad', 'brochure_enviado'].indexOf(t) === -1; $$('.step', d).forEach(s => { const a = $('[name=accion]', s).value; $('.pw', s).hidden = ['whatsapp', 'email'].indexOf(a) === -1; $$('.pt', s).forEach(x => x.hidden = a !== 'tarea'); $('.pe', s).hidden = a !== 'etapa'; }); };
    const readSteps = () => $$('.step', d).map(s => ({ espera: +$('[name=espera]', s).value || 0, accion: $('[name=accion]', s).value, plantilla: $('[name=plantilla]', s).value, txt: $('[name=txt]', s).value, tipo: $('[name=tipo]', s).value, etapa: $('[name=etapa]', s).value, si: $('[name=si]', s).value }));
    f.addEventListener('change', e => { if (e.target.name === 'accion') { const s = e.target.closest('.step'); const a = e.target.value; $('[name=plantilla]', s).innerHTML = pl(a === 'email' ? 'email' : 'whatsapp', ''); } sync(); });
    $('#addst', d).onclick = () => { const st = readSteps(); st.push({ espera: 1, accion: 'tarea', txt: 'Seguimiento', tipo: 'llamar' }); $('#steps').innerHTML = st.map(stepRow).join(''); bindRm(); sync(); };
    const bindRm = () => $$('[data-rm]', d).forEach(b => b.onclick = () => { const st = readSteps(); st.splice(+b.dataset.rm, 1); $('#steps').innerHTML = st.map(stepRow).join(''); bindRm(); sync(); });
    bindRm(); sync();
    if ($('#rdel', d)) $('#rdel', d).onclick = () => { if (confirm('¿Eliminar la regla?')) { A.splice(i, 1); save('automatizaciones', A, 'Regla eliminada'); } };
    f.onsubmit = e => {
      e.preventDefault();
      const vals = n => $$('[name=' + n + ']:checked', f).map(x => x.value);
      const nr = { id: r.id, nombre: f.elements.nombre.value, activa: f.elements.activa.checked, trigger: f.elements.trigger.value, etapa: f.elements.etapa.value, dias: +f.elements.dias.value, etapas: vals('etapas'), detener: f.elements.detener.checked, filtro: { canal: vals('canal'), temperatura: vals('temperatura') }, pasos: readSteps() };
      if (i > -1) A[i] = nr; else A.push(nr); save('automatizaciones', A, 'Regla guardada');
    };
  }
  function tplModal(i, save) {
    const P = JSON.parse(JSON.stringify(S.config.plantillas)), p = i > -1 ? P[i] : { canal: 'whatsapp', nombre: '', texto: '' };
    const d = modal('<h2>' + (i > -1 ? 'Editar plantilla' : 'Nueva plantilla') + '</h2><form id="tf"><div class="f2"><label>Nombre<input name="nombre" value="' + esc(p.nombre) + '" required></label><label>Canal<select name="canal"><option value="whatsapp"' + (p.canal !== 'email' ? ' selected' : '') + '>WhatsApp</option><option value="email"' + (p.canal === 'email' ? ' selected' : '') + '>Correo</option></select></label></div>' +
      '<label class="em">Asunto<input name="asunto" value="' + esc(p.asunto || '') + '"></label><label>Mensaje<textarea name="texto" rows="8">' + esc(p.texto) + '</textarea></label>' +
      '<label class="wm">Nombre de la plantilla aprobada en Meta (opcional)<input name="meta" value="' + esc(p.meta || '') + '" placeholder="ej: seguimiento_proyecto"></label><p class="hint wm">Con la API de WhatsApp Business, los mensajes automáticos fuera de una conversación abierta solo pueden ir con una plantilla aprobada por Meta. Si este campo está vacío, el CRM crea una tarea con el texto listo para que el vendedor lo envíe desde su WhatsApp.</p>' +
      '<div class="row">' + (i > -1 ? '<button type="button" class="lnk red" id="tdel">Eliminar</button><span class="grow"></span>' : '') + '<button class="btn">Guardar</button></div></form>', true);
    const f = $('#tf', d), sync = () => { const em = f.elements.canal.value === 'email'; $$('.em', d).forEach(x => x.hidden = !em); $$('.wm', d).forEach(x => x.hidden = em); };
    f.elements.canal.onchange = sync; sync();
    if ($('#tdel', d)) $('#tdel', d).onclick = () => { if (confirm('¿Eliminar la plantilla?')) { P.splice(i, 1); save('plantillas', P, 'Plantilla eliminada'); } };
    f.onsubmit = e => { e.preventDefault(); const np = { id: p.id, nombre: f.elements.nombre.value, canal: f.elements.canal.value, asunto: f.elements.asunto.value, texto: f.elements.texto.value, meta: f.elements.meta.value }; if (i > -1) P[i] = np; else P.push(np); save('plantillas', P, 'Plantilla guardada'); };
  }

  // ---------- configuración ----------
  function config(m) {
    const tab = F.ctab || (can('usuarios') ? 'usuarios' : 'cuenta');
    const tabs = [['cuenta', 'Mi cuenta']].concat(can('usuarios') ? [['usuarios', 'Usuarios y roles']] : []).concat(can('sitios') ? [['sitios', 'Sitios y precios'], ['pago', 'Condiciones de pago']] : []).concat(can('campanas') ? [['campanas', 'Campañas']] : []).concat(can('asignar') ? [['asignacion', 'Asignación']] : []).concat(can('config') ? [['integraciones', 'Integraciones']] : []);
    let h = '<div class="tools">' + seg('ctab', tabs, tab) + '</div>';
    const save = (key, value, msg) => api('config_save', { key, value }).then(r => { if (r.ok) { S.config = r.config; toast(msg || 'Guardado'); closeModal(); render(); } else toast(r.error || 'Error'); });
    if (tab === 'cuenta') h += '<div class="card narrow"><h3>Mi cuenta</h3><p>' + esc(S.me.nombre) + ' · ' + esc(S.me.email) + ' · ' + esc(S.roles[S.me.rol].n) + '</p><p class="hint">' + esc(S.roles[S.me.rol].d) + '</p><form id="pwf" class="f1"><label>Contraseña actual<input type="password" name="actual" required></label><label>Nueva contraseña (mín. 8)<input type="password" name="nueva" minlength="8" required></label><button class="btn sm">Cambiar contraseña</button></form></div>';
    if (tab === 'cuenta' && can('config')) { const A = S.config.autor || AUTOR; h += '<div class="card narrow" style="margin-top:16px"><h3>Firma del CRM</h3><p class="hint">Aparece en la entrada, al pie de cada pantalla y al cerrar sesión, con la invitación a seguirte en Instagram.</p><form id="autf" class="f1"><label>Nombre<input name="nombre" value="' + esc(A.nombre) + '"></label><label>Lema<input name="lema" value="' + esc(A.lema) + '"></label><label>Instagram (usuario, sin @)<input name="instagram" value="' + esc(A.instagram || '') + '" placeholder="tu_usuario"></label><button class="btn sm">Guardar firma</button></form></div>'; }
    if (tab === 'usuarios') h += '<div class="card"><h3>Usuarios <button class="btn sm" id="unew">+ Usuario</button></h3><div class="tablewrap"><table class="tbl"><thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th>WhatsApp</th><th>Estado</th><th>Leads activos</th><th>Último ingreso</th></tr></thead><tbody>' +
      S.users.map(u => '<tr data-user="' + u.id + '"><td><span class="av sm">' + initials(u.nombre) + '</span> ' + esc(u.nombre) + '</td><td>' + esc(u.email) + '</td><td>' + esc(S.roles[u.rol].n) + '</td><td>' + esc(u.telefono || '—') + '</td><td>' + (u.activo ? 'Activo' : '<span class="red">Inactivo</span>') + '</td><td>' + S.leads.filter(l => l.responsable_id === u.id && activo(l)).length + '</td><td>' + fdate(u.ultimo) + '</td></tr>').join('') + '</tbody></table></div></div>' +
      '<div class="card" style="margin-top:16px"><h3>Qué puede hacer cada rol</h3><div class="tablewrap"><table class="tbl perm"><thead><tr><th>Rol</th><th>Ve</th><th>Puede</th></tr></thead><tbody>' + Object.keys(S.roles).map(k => '<tr><td><b>' + S.roles[k].n + '</b></td><td>' + (S.roles[k].p.indexOf('*') > -1 || S.roles[k].p.indexOf('ver_todo') > -1 ? 'Todos los leads' : 'Solo sus leads') + '</td><td>' + esc(S.roles[k].d) + '</td></tr>').join('') + '</tbody></table></div></div>';
    if (tab === 'sitios') h += '<div class="card"><h3>Sitios, precios y disponibilidad</h3><p class="hint">Estos datos alimentan las cotizaciones y el inventario. Al aceptar una cotización el sitio pasa a Reservado, y al marcar el lead como Vendido, a Vendido.</p><div class="tablewrap"><table class="tbl edit" id="stbl"><thead><tr><th>Sitio</th><th>Sector</th><th>Superficie (m²)</th><th>Precio (UF)</th><th>Estado</th><th>Cliente</th></tr></thead><tbody>' +
      S.config.sitios.map((s, i) => '<tr data-i="' + i + '"><td><input name="id" value="' + esc(s.id) + '"></td><td><input name="sector" value="' + esc(s.sector) + '"></td><td><input name="m2" type="number" step="0.01" value="' + s.m2 + '"></td><td><input name="uf" type="number" step="1" value="' + s.uf + '"></td><td><select name="estado">' + Object.keys(SE).map(k => '<option value="' + k + '"' + (k === s.estado ? ' selected' : '') + '>' + SE[k] + '</option>').join('') + '</select></td><td>' + (s.lead_id && byId(s.lead_id) ? '<a data-lead="' + s.lead_id + '">' + esc(byId(s.lead_id).nombre) + '</a>' : '—') + '</td></tr>').join('') + '</tbody></table></div><div class="row"><button class="btn sm" id="ssave">Guardar sitios</button></div></div>';
    if (tab === 'pago') { const P = S.config.pago; const fl = (k, l) => '<label>' + l + '<input type="number" step="any" name="' + k + '" value="' + P[k] + '"></label>'; h += '<div class="card narrow"><h3>Condiciones de pago por defecto</h3><p class="hint">Se copian a cada cotización nueva (el vendedor puede ajustarlas). Siguen siendo una propuesta hasta que la administración las confirme: desmarca «por confirmar» cuando estén validadas.</p><form id="pf" class="f2">' + fl('uf', 'Valor UF ($)') + '<label class="chkl"><input type="checkbox" name="ufAuto"' + (P.ufAuto !== false ? ' checked' : '') + '> UF del día automática (' + esc(fFecha(P.uf_fecha)) + ')</label>' + fl('validez', 'Validez (días)') + fl('reserva', 'Reserva (UF)') + fl('dcto', 'Dcto. contado (%)') + fl('pieHip', 'Pie hipotecario (%)') + fl('tasaHip', 'Tasa hipotecaria (%)') + fl('aniosHip', 'Plazo hipotecario (años)') + fl('pieDir', 'Pie crédito directo (%)') + fl('cuotasDir', 'Cuotas crédito directo') + fl('tasaDir', 'Tasa crédito directo (%)') + fl('dctoMaxVendedor', 'Dcto. máximo sin aprobación (%)') + '<label class="chkl"><input type="checkbox" name="borrador"' + (P.borrador ? ' checked' : '') + '> Condiciones por confirmar</label><button class="btn sm">Guardar</button></form></div>'; }
    if (tab === 'campanas') h += '<div class="card"><h3>Campañas <button class="btn sm" id="cnew">+ Campaña</button></h3><p class="hint">Registra cada campaña con su inversión para medir costo por lead, por visita y por venta. Usa en «utm_campaign» el mismo nombre que va en el link de la campaña (…?utm_campaign=<b>verano-2027</b>) o el nombre de la campaña en Meta.</p><div class="tablewrap"><table class="tbl"><thead><tr><th>Campaña</th><th>Canal</th><th>utm_campaign</th><th>Desde</th><th>Hasta</th><th>Inversión</th><th>Leads</th><th>Link para anuncios</th></tr></thead><tbody>' +
      (S.config.campanas.map((c, i) => '<tr data-camp="' + i + '"><td><b>' + esc(c.nombre) + '</b></td><td>' + esc(S.canales[c.canal] || c.canal) + '</td><td>' + esc(c.utm) + '</td><td>' + fdate(c.inicio) + '</td><td>' + fdate(c.fin) + '</td><td>' + fCLP(c.inversion) + '</td><td>' + S.leads.filter(l => campOf(l) && (campOf(l) === c.utm || campOf(l) === c.nombre)).length + '</td><td><code>' + esc((PRY().web ? 'https://' + PRY().web + '/' : location.origin + '/') + '?utm_source=' + (c.canal === 'meta' ? 'facebook' : c.canal) + '&utm_campaign=' + encodeURIComponent(c.utm || c.nombre)) + '</code></td></tr>').join('') || '<tr><td colspan="8" class="empty">Sin campañas registradas</td></tr>') + '</tbody></table></div></div>';
    if (tab === 'asignacion') { const R = S.config.asignacion.roles || []; h += '<div class="card narrow"><h3>Asignación automática</h3><p class="hint">La regla «Lead nuevo» reparte los leads por turno entre los usuarios activos de estos roles:</p><form id="af">' + Object.keys(S.roles).map(k => '<label class="chkl"><input type="checkbox" name="roles" value="' + k + '"' + (R.indexOf(k) > -1 ? ' checked' : '') + '> ' + S.roles[k].n + ' (' + S.users.filter(u => u.rol === k && u.activo).length + ')</label>').join('') + '<button class="btn sm">Guardar</button></form></div>'; }
    if (tab === 'integraciones') h += '<div class="card"><h3>Integraciones</h3>' + integBox() + '<h4>Entradas de leads</h4><ul class="mini"><li><span>Formulario del sitio web</span><small><code>/api/lead</code> · activo</small></li><li><span>Formularios de Meta (Lead Ads)</span><small>Webhook <code>' + location.origin + '/api/hook?a=meta</code> · ' + (S.integraciones.meta_leads ? 'activo' : 'falta META_PAGE_TOKEN y META_VERIFY_TOKEN') + '</small></li><li><span>WhatsApp entrante</span><small>Webhook <code>' + location.origin + '/api/hook?a=wa</code> · ' + (S.integraciones.whatsapp ? 'activo' : 'requiere la API de WhatsApp Business') + '</small></li><li><span>Zapier, Make, portales</span><small><code>POST ' + location.origin + '/api/lead?fuente=externo</code> con cabecera x-api-key · ' + (S.integraciones.ingest ? 'activo' : 'falta INGEST_KEY') + '</small></li><li><span>Importar CSV</span><small>Contactos › Importar CSV · activo</small></li><li><span>Presencial y teléfono</span><small>Botón «+ Lead» · activo</small></li></ul><p class="hint">Los pasos para cada llave están en docs/crm.md del repositorio.</p>' + (S.integraciones.email ? '<button class="btn sm line" id="tmail">Enviarme un correo de prueba</button>' : '') + '</div>';
    m.innerHTML = h; bindSeg(m);
    const autf = $('#autf'); if (autf) autf.onsubmit = e => { e.preventDefault(); api('config_save', { key: 'autor', value: Object.fromEntries(new FormData(autf)) }).then(r => { if (r.ok) { S.config = r.config; AUTOR = r.config.autor; firma(); toast('Firma guardada'); } else toast(r.error || 'Error'); }); };
    const pwf = $('#pwf'); if (pwf) pwf.onsubmit = e => { e.preventDefault(); api('my_password', Object.fromEntries(new FormData(pwf))).then(r => { toast(r.ok ? 'Contraseña cambiada' : r.error); if (r.ok) pwf.reset(); }); };
    if ($('#unew')) $('#unew').onclick = () => userModal();
    $$('[data-user]', m).forEach(tr => tr.onclick = () => userModal(S.users.find(u => u.id === tr.dataset.user)));
    if ($('#ssave')) $('#ssave').onclick = () => save('sitios', $$('#stbl tbody tr').map(tr => { const s = S.config.sitios[+tr.dataset.i]; const g = n => $('[name=' + n + ']', tr).value; return Object.assign({}, s, { id: g('id'), sector: g('sector'), m2: +g('m2'), uf: +g('uf'), estado: g('estado') }, g('estado') === 'disponible' ? { lead_id: '' } : {}); }), 'Sitios guardados');
    const pf = $('#pf'); if (pf) pf.onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(pf)); v.borrador = pf.elements.borrador.checked; v.ufAuto = pf.elements.ufAuto.checked; save('pago', v, 'Condiciones guardadas'); };
    if ($('#cnew')) $('#cnew').onclick = () => campModal(-1, save);
    $$('[data-camp]', m).forEach(tr => tr.onclick = () => campModal(+tr.dataset.camp, save));
    const af = $('#af'); if (af) af.onsubmit = e => { e.preventDefault(); save('asignacion', { roles: $$('[name=roles]:checked', af).map(x => x.value) }, 'Asignación guardada'); };
    if ($('#tmail')) $('#tmail').onclick = () => api('test_email', {}).then(r => toast(r.ok ? 'Correo enviado a ' + S.me.email : r.error));
  }
  function userModal(u) {
    const d = modal('<h2>' + (u ? 'Editar usuario' : 'Nuevo usuario') + '</h2><form id="uf" class="f1"><label>Nombre<input name="nombre" value="' + esc(u ? u.nombre : '') + '" required></label><label>Email (para entrar)<input type="email" name="email" value="' + esc(u ? u.email : '') + '" required></label>' +
      '<label>Rol<select name="rol">' + Object.keys(S.roles).map(k => '<option value="' + k + '"' + (u && u.rol === k || !u && k === 'vendedor' ? ' selected' : '') + '>' + S.roles[k].n + '</option>').join('') + '</select></label><p class="hint" id="rdesc"></p>' +
      '<label>WhatsApp (aparece en mensajes y cotizaciones)<input name="telefono" value="' + esc(u ? u.telefono : '') + '" placeholder="+56 9 …"></label>' +
      '<label>' + (u ? 'Nueva contraseña (dejar vacío para no cambiarla)' : 'Contraseña inicial (mín. 8)') + '<input type="text" name="password" minlength="8"' + (u ? '' : ' required') + ' autocomplete="new-password"></label>' +
      (u ? '<label class="chkl"><input type="checkbox" name="activo"' + (u.activo ? ' checked' : '') + '> Activo (desmarcar bloquea el acceso)</label>' : '') + '<div class="row"><button class="btn">Guardar</button></div></form>');
    const f = $('#uf', d), rd = () => $('#rdesc').textContent = S.roles[f.elements.rol.value].d; f.elements.rol.onchange = rd; rd();
    f.onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); v.id = u && u.id; v.activo = u ? f.elements.activo.checked : true; api('user_save', v).then(r => { if (!r.ok) return toast(r.error); S.users = r.users; toast('Usuario guardado' + (u ? '' : '. Pásale su email y contraseña: entra en ' + location.origin + '/crm'), 6000); closeModal(); render(); }); };
  }
  function campModal(i, save) {
    const C = JSON.parse(JSON.stringify(S.config.campanas)), c = i > -1 ? C[i] : { nombre: '', canal: 'meta', utm: '', inversion: 0 };
    const d = modal('<h2>' + (i > -1 ? 'Editar campaña' : 'Nueva campaña') + '</h2><form id="cf" class="f2"><label>Nombre<input name="nombre" value="' + esc(c.nombre) + '" required></label><label>Canal<select name="canal">' + Object.keys(S.canales).map(k => '<option value="' + k + '"' + (k === c.canal ? ' selected' : '') + '>' + S.canales[k] + '</option>').join('') + '</select></label>' +
      '<label>utm_campaign / nombre en Meta<input name="utm" value="' + esc(c.utm) + '" placeholder="verano-2027"></label><label>Inversión total ($)<input type="number" name="inversion" value="' + (c.inversion || 0) + '"></label><label>Desde<input type="date" name="inicio" value="' + esc(c.inicio || '') + '"></label><label>Hasta<input type="date" name="fin" value="' + esc(c.fin || '') + '"></label><label style="grid-column:1/-1">Notas<input name="notas" value="' + esc(c.notas || '') + '"></label>' +
      '<div class="row" style="grid-column:1/-1">' + (i > -1 ? '<button type="button" class="lnk red" id="cdel">Eliminar</button><span class="grow"></span>' : '') + '<button class="btn">Guardar</button></div></form>');
    const f = $('#cf', d);
    if ($('#cdel', d)) $('#cdel', d).onclick = () => { if (confirm('¿Eliminar la campaña?')) { C.splice(i, 1); save('campanas', C, 'Campaña eliminada'); } };
    f.onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); v.id = c.id; if (i > -1) C[i] = v; else C.push(v); save('campanas', C, 'Campaña guardada'); };
  }

  // ---------- asistente de ventas ----------
  // Prioridad calculada en el servidor: S.prioridad[leadId] = { p, razones, siguiente }
  // Jefatura y dueños ven el equipo por defecto si no tienen leads propios.
  const pteam = () => can('ver_todo') && (F.pteam ? F.pteam === 'todos' : !S.leads.some(l => l.responsable_id === S.me.id && activo(l)));
  function priorList(n) {
    const P = S.prioridad || {}, team = pteam();
    return S.leads.filter(l => P[l.id] && (team || l.responsable_id === S.me.id)).sort((a, b) => P[b.id].p - P[a.id].p).slice(0, n || 8);
  }
  function pautaCard() {
    const P = S.prioridad || {}, L = priorList(8), pa = S.pauta, fresh = pa && pa.fecha === today();
    return '<div class="card pauta"><h3>✦ Tu pauta de hoy' + (can('ver_todo') ? seg('pteam', [['mios', 'Mis leads'], ['todos', 'Equipo']], pteam() ? 'todos' : 'mios') : '') + '</h3>' +
      '<div class="grid2 pgrid"><div><h4>Atiende primero</h4><ol class="prio">' + (L.map(l => {
        const p = P[l.id];
        return '<li data-lead="' + l.id + '"><span class="pn" title="Prioridad">' + p.p + '</span><div><b>' + esc(l.nombre) + '</b> <span class="tag ' + l.temperatura + '">' + (TEMP[l.temperatura] || '') + '</span>' +
          '<small>' + esc(p.razones.join(' · ') || S.etapa_n[l.etapa]) + '</small><small class="sig">→ ' + esc(p.siguiente) + '</small>' +
          '<small class="ct">' + [l.telefono ? '☎ ' + esc(l.telefono) : '<span class="red">falta teléfono</span>', l.email ? '✉ ' + esc(l.email) : '<span class="red">falta email</span>'].join(' · ') + '</small></div>' +
          (l.telefono ? '<a class="btn sm line" href="tel:' + esc(l.telefono) + '" title="Llamar">☎</a>' : '') + '</li>';
      }).join('') || '<li class="empty">No tienes leads activos asignados</li>') + '</ol></div>' +
      '<div><h4>El asistente dice</h4><div class="aibox" id="pautaTxt">' + (fresh ? md(pa.txt) : '<p class="hint">' + (S.integraciones.ia ? 'Pídele al asistente tu pauta: a quién llamar primero, qué decirle y qué ofrecer según el manual de ventas.' : 'El asistente con IA se activa con la llave ANTHROPIC_API_KEY en Vercel. Mientras tanto, la lista ya ordena tus leads según el manual.') + '</p>') + '</div>' +
      '<div class="fend"><small class="hint">' + (fresh ? 'Generada ' + fdate(pa.t) : '') + '</small>' + (S.integraciones.ia ? '<button class="btn sm ai" id="bpauta">' + (fresh ? 'Actualizar pauta' : 'Pedir mi pauta') + '</button>' : '') + '<a class="btn sm line" href="#/asistente">Preguntar</a></div></div></div>' +
      '<p class="hint">Al cumplir cada tarea, márcala como hecha (✓) con una nota corta. Las que no se marquen pasan a mañana y le llegan al dueño.</p></div>';
  }
  function bindPauta(m) {
    bindSeg(m); bindCopy(m);
    const b = $('#bpauta', m); if (!b) return;
    b.onclick = () => {
      b.disabled = true; $('#pautaTxt').innerHTML = '<p class="hint thinking">El asistente está revisando tus leads…</p>';
      api('coach_pauta', { equipo: pteam() }).then(r => {
        b.disabled = false;
        if (!r.ok) { $('#pautaTxt').innerHTML = '<p class="red">' + esc(r.error || 'No se pudo generar') + '</p>'; return; }
        S.pauta = { fecha: today(), t: r.t, txt: r.txt }; $('#pautaTxt').innerHTML = md(r.txt); bindCopy($('#pautaTxt'));
      }).catch(() => { b.disabled = false; });
    };
  }
  // Markdown mínimo y seguro: negritas, listas, títulos y citas (">") como mensajes con botón Copiar.
  function md(txt) {
    const out = []; let list = null;
    const inl = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
    const close = () => { if (list) { out.push('</' + list + '>'); list = null; } };
    esc(txt || '').split('\n').forEach(ln => {
      let m;
      if (/^\s*$/.test(ln)) return close();
      if ((m = /^#{1,4}\s+(.*)/.exec(ln))) { close(); return out.push('<h5>' + inl(m[1]) + '</h5>'); }
      if ((m = /^\s*&gt;\s?(.*)/.exec(ln))) { close(); return out.push('<blockquote class="msg">' + inl(m[1]) + '<button type="button" class="cp">Copiar</button></blockquote>'); }
      if ((m = /^\s*[-•*]\s+(.*)/.exec(ln))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } return out.push('<li>' + inl(m[1]) + '</li>'); }
      if ((m = /^\s*\d+[.)]\s+(.*)/.exec(ln))) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } return out.push('<li>' + inl(m[1]) + '</li>'); }
      close(); out.push('<p>' + inl(ln) + '</p>');
    });
    close(); return out.join('');
  }
  function bindCopy(root) {
    $$('.cp', root).forEach(b => b.onclick = e => {
      e.stopPropagation(); const q = b.parentNode.cloneNode(true); q.querySelector('.cp').remove();
      const txt = q.textContent.trim().replace(/^["“]|["”]$/g, '');
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Mensaje copiado')).catch(() => toast('No se pudo copiar'));
    });
  }
  const CHAT = {};
  function chatUI(box, l) {
    const H = CHAT[l ? l.id : '_'] = CHAT[l ? l.id : '_'] || [], first = l ? esc(l.nombre.split(' ')[0]) : '';
    const sug = l ? ['¿Qué hago ahora con ' + l.nombre.split(' ')[0] + '?', 'Redáctame el próximo WhatsApp', '¿Cómo respondo si dice que está caro?', '¿Cómo le ofrezco la reserva?']
      : ['¿A quién llamo primero hoy?', 'Dame un guion para la primera llamada', '¿Cómo respondo "lo voy a pensar"?', 'Mensaje para pedir un referido'];
    box.innerHTML = '<div class="chat"><div class="chatlog"></div>' +
      (S.integraciones.ia ? '<div class="chips csug">' + sug.map(x => '<button type="button" class="chip">' + esc(x) + '</button>').join('') + '</div>' +
        '<form class="chatf"><textarea name="q" rows="2" placeholder="Pregúntale al asistente' + (l ? ' sobre ' + first : '') + '… o toca 🎙 y habla"></textarea><button type="button" class="btn line mic" title="Hablar">🎙</button><button class="btn ai">Enviar</button></form>' +
        '<div class="vozrow"><label class="chkl voz"><input type="checkbox"' + (VOZ.on() ? ' checked' : '') + '> 🔊 Leer las respuestas en voz alta</label><select class="vozsel" title="Voz" hidden></select></div>'
        : '<p class="hint">El chat con IA se activa con la llave ANTHROPIC_API_KEY en Vercel (ver docs/asistente-ventas.md).</p>') + '</div>';
    const log = $('.chatlog', box), f = $('.chatf', box);
    const paint = () => {
      log.innerHTML = H.map((m, i) => '<div class="cm ' + m.role + (m.wait ? ' thinking' : '') + '">' + (m.role === 'assistant' ? md(m.content) + (m.wait || m.err || !VOZ.ok ? '' : '<button type="button" class="oir" data-i="' + i + '" title="Escuchar">🔊 Escuchar</button>') : esc(m.content)) + '</div>').join('') ||
        '<p class="hint">' + (l ? 'Conozco la ficha de ' + esc(l.nombre) + ': respuestas del formulario, tareas, notas, historial y cotizaciones.' : (pteam() ? 'Conozco los leads del equipo' : 'Conozco tus leads') + ' en Contactos (nombre, teléfono, email, etapa, tareas y visitas), el manual de ventas, los sitios y las condiciones de pago.') + '</p>';
      bindCopy(log); $$('.oir', log).forEach(b => b.onclick = () => VOZ.decir(H[+b.dataset.i].content, true)); log.scrollTop = log.scrollHeight;
    };
    paint(); if (!f) return;
    const vz = $('.voz input', box), vs = $('.vozsel', box); vz.onchange = () => { VOZ.set(vz.checked); if (vz.checked) VOZ.unlock(); else VOZ.callar(); };
    if (vs && VOZ.ok) { VOZ.fillSel(vs); vs.onchange = () => VOZ.elegir(vs.value); }
    VOZ.mic($('.mic', box), f.q, txt => send(txt));
    const send = q => {
      q = (q || '').trim(); if (!q || $('button.ai', f).disabled) return;
      VOZ.callar(); if (VOZ.on()) VOZ.unlock();
      const hist = H.filter(m => !m.err).map(m => ({ role: m.role, content: m.content }));
      H.push({ role: 'user', content: q }); const ans = { role: 'assistant', content: 'Pensando…', wait: true }; H.push(ans); paint();
      f.q.value = ''; $('button.ai', f).disabled = true;
      const end = (txt, err) => { ans.content = txt; ans.wait = false; if (err) { ans.err = true; H[H.length - 2].err = true; } $('button.ai', f).disabled = false; paint(); if (!err && VOZ.on()) VOZ.decir(txt); };
      api('coach_ask', { pregunta: q, lead_id: l ? l.id : '', hist, equipo: pteam() }).then(r => r.ok ? end(r.txt) : end('⚠️ ' + (r.error || 'No se pudo responder'), true)).catch(() => end('⚠️ Sin conexión', true));
    };
    f.onsubmit = e => { e.preventDefault(); send(f.q.value); };
    f.q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 700) { e.preventDefault(); send(f.q.value); } });
    $$('.csug .chip', box).forEach(c => c.onclick = () => send(c.textContent));
  }
  // Voz: dictado con el reconocimiento del navegador (Safari iPhone y Chrome) y lectura con la síntesis del sistema. Sin costo.
  const VOZ = (() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition, syn = window.speechSynthesis;
    const K = 'chg_voz', get = () => { try { return localStorage.getItem(K) === '1'; } catch (e) { return false; } };
    let rec = null, voz = null;
    // Elige la voz en español más natural del dispositivo: Premium/Mejorada (Apple), Google o Natural (Chrome/Edge),
    // y prefiere acento chileno o latino. Descarta las voces de efecto (Eloquence) que suenan robóticas.
    const ROBOT = /eloquence|eddy|flo|grandma|grandpa|abuel|reed|rocko|sandy|shelley|bells|bubbles|cellos|jester|organ|trinoids|whisper|zarvox|albert|bad news|boing|good news|superstar|wobble|junior|ralph|kathy|fred/i;
    const score = v => {
      const n = v.name || '', l = String(v.lang || '').replace('_', '-');
      let p = /premium/i.test(n) ? 60 : /enhanced|mejorad|optimiz/i.test(n) ? 50 : /natural|neural|online/i.test(n) ? 45 : /google/i.test(n) ? 40 : /siri/i.test(n) ? 35 : 0;
      p += /es-CL/i.test(l) ? 20 : /es-(419|US|MX|AR|CO|PE)/i.test(l) ? 12 : /es-ES/i.test(l) ? 4 : 0;
      if (/paulina|francisca|m[oó]nica|isabela|sabina|marisol|jorge|juan|diego|carlos|camila|helena|elvira|dalia|lorenzo|catalina/i.test(n)) p += 6;
      if (ROBOT.test(n)) p -= 100;
      return p;
    };
    const VK = 'chg_voz_n', esVoces = () => syn ? syn.getVoices().filter(v => /^es/i.test(v.lang) && !ROBOT.test(v.name)) : [];
    const pick = () => { const vs = esVoces(); let elegida = ''; try { elegida = localStorage.getItem(VK) || ''; } catch (e) {} return vs.find(v => v.name === elegida) || vs.sort((a, b) => score(b) - score(a))[0] || null; };
    if (syn) { voz = pick(); syn.onvoiceschanged = () => { voz = pick(); document.querySelectorAll('select.vozsel').forEach(fillSel); }; }
    const fillSel = sel => { const vs = esVoces().sort((a, b) => score(b) - score(a)); sel.innerHTML = vs.map(v => '<option value="' + esc(v.name) + '"' + (voz && v.name === voz.name ? ' selected' : '') + '>' + esc(v.name + ' · ' + v.lang) + '</option>').join(''); sel.hidden = vs.length < 2; };
    const elegir = name => { try { localStorage.setItem(VK, name); } catch (e) {} voz = pick(); decir('Hola, así sueno. ¿A quién llamamos primero hoy?', true); };
    const plano = t => String(t || '').split('\n').map(x => x.replace(/^\s*#+\s*/, '').replace(/^\s*>\s?/, 'Mensaje: ').replace(/^\s*[-•*]\s+/, '').replace(/\*\*|`|\*/g, '').replace(/https?:\/\/\S+/g, 'el enlace').replace(/(?:US)?\$\s?(\d[\d.,]*)(\s*millones)?(\s*de pesos(?:\s*chilenos)?)?/gi, (m, n, mil, dp, i, all) => n + (mil ? ' millones de pesos' : /^\s*(?:y|a|o|-)\s*\$?\s?\d[\d.,]*\s*millones/i.test(all.slice(i + m.length)) ? '' : ' pesos'))).filter(x => x.trim()).map(x => /[.!?:]$/.test(x.trim()) ? x.trim() : x.trim() + '.').join(' ');
    const callar = () => { if (syn) syn.cancel(); };
    const decir = (t, forzar) => {
      if (!syn || (!forzar && !get())) return; callar();
      // Trozos cortos: Safari corta los textos largos.
      (plano(t).match(/[^.!?]+[.!?]*/g) || []).reduce((acc, f) => { if (acc.length && (acc[acc.length - 1] + f).length < 220) acc[acc.length - 1] += f; else acc.push(f); return acc; }, []).forEach(f => {
        const u = new SpeechSynthesisUtterance(f.trim()); u.lang = voz ? voz.lang : 'es-CL'; if (voz) u.voice = voz; u.rate = 1.02; syn.speak(u);
      });
    };
    // El iPhone solo deja hablar después de un toque: se "desbloquea" con un enunciado mudo dentro del gesto.
    const unlock = () => { if (syn && !syn.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; syn.speak(u); } };
    const mic = (btn, ta, enviar) => {
      if (!btn) return;
      if (!SR) { btn.onclick = () => toast('Este navegador no permite dictar aquí. En el iPhone usa el micrófono del teclado.', 5000); return; }
      btn.onclick = () => {
        if (rec) { rec.stop(); return; }
        callar(); if (get()) unlock();
        rec = new SR(); rec.lang = 'es-CL'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
        const base = ta.value ? ta.value.trim() + ' ' : '', ph = ta.placeholder; let fin = '';
        rec.onresult = e => { let tmp = ''; fin = ''; for (let i = 0; i < e.results.length; i++) { if (e.results[i].isFinal) fin += e.results[i][0].transcript; else tmp += e.results[i][0].transcript; } ta.value = base + fin + tmp; };
        rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Permite el micrófono para este sitio (en el iPhone: Ajustes › Safari › Micrófono).', 6000); else if (e.error !== 'no-speech' && e.error !== 'aborted') toast('No te escuché bien, intenta otra vez'); };
        rec.onend = () => { btn.classList.remove('rec'); btn.textContent = '🎙'; ta.placeholder = ph; rec = null; const q = ta.value.trim(); if (fin.trim() && q) enviar(q); };
        btn.classList.add('rec'); btn.textContent = '■'; ta.value = base; ta.placeholder = 'Te escucho…';
        try { rec.start(); } catch (e) { btn.classList.remove('rec'); btn.textContent = '🎙'; ta.placeholder = ph; rec = null; }
      };
    };
    return { ok: !!syn, on: get, set: v => { try { localStorage.setItem(K, v ? '1' : '0'); } catch (e) {} }, decir, callar, unlock, mic, fillSel, elegir };
  })();
  function chatModal(l) { const b = modal('<h2>✦ Asistente · ' + esc(l.nombre) + '</h2><div class="cbox"></div>', true); chatUI($('.cbox', b), l); }
  const MANUAL = () => PRY().manual || [];

  // El manual y el entrenamiento solo los ven el dueño, administración y jefatura; los vendedores ven el chat con las recomendaciones.
  const verManual = () => ['admin', 'dueno', 'jefatura'].indexOf(S.me.rol) > -1;
  function asistente(m) {
    if (!verManual()) {
      m.innerHTML = '<div class="card asis1"><h3>✦ Pregúntale al asistente</h3><p class="hint">Recomendaciones de ' + esc(PRY().dueno) + ' para tus clientes: a quién llamar primero, qué decirle y cómo avanzar hacia la visita y la reserva.</p><div class="cbox"></div></div>';
      return chatUI($('.cbox', m), null);
    }
    m.innerHTML = '<div class="grid2 asis"><div class="card"><h3>✦ Pregúntale al asistente</h3><div class="cbox"></div></div>' +
      '<div class="card"><h3>El manual de ventas' + (can('automatizaciones') ? ' <a href="#/automatizaciones">editar reglas</a>' : '') + '</h3><dl class="manual">' + MANUAL().map(x => '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>').join('') + '</dl>' +
      '<p class="hint">La cadencia corre sola: el CRM crea cada día las tareas con el WhatsApp listo para enviar.</p>' +
      '<p class="hint">Solo tú, administración y jefatura ven el manual y el entrenamiento. Los vendedores solo ven las recomendaciones, presentadas como consejos de Eduardo.</p>' +
      (verManual() ? '<h4>Entrena al asistente</h4><p class="hint">Escribe aquí, con tus palabras, lo que el asistente debe saber o hacer siempre: frases que te gustan, objeciones típicas y cómo responderlas, promociones vigentes, lo que nunca debe decir. Se aplica de inmediato en la pauta y en los consejos de todo el equipo.</p>' +
        '<form id="coachf" class="f1"><textarea name="n" rows="7" maxlength="6000" placeholder="Ej.: Nunca ofrecer descuento sin consultarme. Si dicen que está lejos, recordar que son 2,5 horas de Santiago y que la visita ideal es un fin de semana al atardecer.">' + esc(S.config.coach_notas || '') + '</textarea><div class="fend"><button class="btn sm">Guardar instrucciones</button></div></form>' : '') +
      '</div></div>';
    chatUI($('.cbox', m), null);
    const cf = $('#coachf', m); if (cf) cf.onsubmit = e => { e.preventDefault(); api('config_save', { key: 'coach', value: cf.n.value }).then(r => { if (r.ok) { S.config = r.config; toast('Instrucciones guardadas: el asistente ya las usa'); } else toast(r.error || 'Error'); }); };
  }

  // ---------- ficha del lead ----------
  $('#shade').onclick = closeLead;
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#dlg').open) closeLead(); });
  function closeLead() { $('#drawer').classList.remove('on'); $('#shade').classList.remove('on'); if (/^#[0-9]{8}-/.test(location.hash)) history.replaceState(null, '', '#/' + view); render(); }
  function waLink(l, txt) { return 'https://wa.me/' + String(l.telefono || '').replace(/\D/g, '') + (txt ? '?text=' + encodeURIComponent(txt) : ''); }
  function fill(txt, l, q) {
    const v = S.users.find(u => u.id === l.responsable_id) || S.me;
    q = q || S.quotes.filter(x => x.lead_id === l.id && x.estado !== 'anulada').slice(-1)[0];
    const V = { nombre: (l.nombre || '').split(' ')[0], nombre_completo: l.nombre, vendedor: v.nombre, vendedor_tel: v.telefono || S.config.empresa.wa, sitio: q ? q.sitio_id : l.sitio || '', fecha_visita: l.visita_fecha ? new Date(l.visita_fecha + 'T12:00').toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }) : '[día]', hora_visita: l.visita_hora || '[hora]', brochure: S.brk && S.brk[l.id] ? location.origin + '/api/brochure?id=' + l.id + '&k=' + S.brk[l.id] : location.origin + (PRY().brochure || '/api/brochure'), mapa: (PRY().mapa || MAPS_DEF), link_cotizacion: q ? qLink(q) : '' };
    return String(txt || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => V[k] == null ? '' : V[k]);
  }
  function gcal(l) {
    if (!l.visita_fecha) return '';
    const h = (l.visita_hora || '11:00').replace(':', ''), d = l.visita_fecha.replace(/-/g, ''), end = String(Math.min(2359, +h + 100)).padStart(4, '0');
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('Visita ' + PRY().corto + ' · ' + l.nombre) + '&dates=' + d + 'T' + h + '00/' + d + 'T' + end + '00&ctz=America/Santiago&location=' + encodeURIComponent(PRY().sala || '') + '&details=' + encodeURIComponent(l.telefono + ' · ' + l.email);
  }
  function openLead(id) {
    const l = byId(id); if (!l) return toast('Ese lead no existe o no está asignado a ti');
    if (location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id);
    const ed = can('editar') && (can('ver_todo') || l.responsable_id === S.me.id);
    const idx = S.etapas.indexOf(l.etapa), o = l.origen || {}, t = today();
    const Q = S.quotes.filter(q => q.lead_id === l.id).sort((a, b) => b.creado.localeCompare(a.creado));
    const wa = S.config.plantillas.filter(p => p.canal === 'whatsapp'), em = S.config.plantillas.filter(p => p.canal === 'email');
    const opt = (o2, cur) => Object.keys(o2).map(k => '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(o2[k]) + '</option>').join('');
    const inp = (n, lab, v, type) => '<label>' + lab + '<input name="' + n + '" value="' + esc(v || '') + '"' + (type ? ' type="' + type + '"' : '') + (ed ? '' : ' disabled') + '></label>';
    const selF = (n, lab, o2, v) => '<label>' + lab + '<select name="' + n + '"' + (ed ? '' : ' disabled') + '><option value="">—</option>' + opt(o2, v) + '</select></label>';
    $('#dr').innerHTML =
      '<div class="dh"><button class="x" id="dx" aria-label="Cerrar">×</button><h2>' + esc(l.nombre) + '</h2>' +
      '<div class="meta">' + (l.telefono ? '<a href="tel:' + esc(l.telefono) + '">' + esc(l.telefono) + '</a>' : '') + (l.email ? ' · <a href="mailto:' + esc(l.email) + '">' + esc(l.email) + '</a>' : '') + '<br>' + (TEMP[l.temperatura] || '') + ' · ' + (l.puntaje || 0) + ' pts · ' + esc(S.canales[l.canal] || l.canal) + (l.reingresos ? ' · volvió ' + l.reingresos + ' vez/veces' : '') + ' · ingresó ' + fdate(l.creado) + '<br>Responsable: <b>' + esc(uName(l.responsable_id) || 'sin asignar') + '</b>' + (l.primer_contacto ? ' · 1er contacto en ' + hrs((new Date(l.primer_contacto) - new Date(l.creado)) / 36e5) : '') + '</div>' +
      '<div class="stagebar">' + S.etapas.map((e, i) => '<button data-st="' + e + '" class="' + (i < idx && l.etapa !== 'perdido' ? 'done' : '') + (e === l.etapa ? ' cur' : '') + '" title="' + S.etapa_n[e] + '"' + (ed ? '' : ' disabled') + '>' + S.etapa_n[e] + '</button>').join('') + '</div></div>' +
      (ed ? '<div class="ds"><div class="acts">' +
        (l.telefono ? '<div class="dd"><button class="btn sm wa" type="button">WhatsApp ▾</button><div class="ddm">' + wa.map(p => '<a target="_blank" rel="noopener" data-wa="' + p.id + '" href="' + waLink(l, fill(p.texto, l)) + '">' + esc(p.nombre) + '</a>').join('') + '<a target="_blank" rel="noopener" data-wa="" href="' + waLink(l) + '">Chat sin plantilla</a></div></div><a class="btn sm line" href="tel:' + esc(l.telefono) + '" id="call">Llamar</a>' : '') +
        (l.email ? '<div class="dd"><button class="btn sm line" type="button">Correo ▾</button><div class="ddm">' + em.map(p => '<a data-em="' + p.id + '" href="mailto:' + esc(l.email) + '?subject=' + encodeURIComponent(fill(p.asunto, l)) + '&body=' + encodeURIComponent(fill(p.texto, l)) + '">' + esc(p.nombre) + '</a>').join('') + '</div></div>' : '') +
        '<button class="btn sm ai" id="bai">✦ Consejo</button><button class="btn sm line" id="bact">Registrar actividad</button><button class="btn sm line" id="btask">+ Tarea</button>' + (can('cotizar') ? '<button class="btn sm dark" id="bcot">Cotizar</button>' : '') + (S.integraciones.whatsapp && l.telefono ? '<button class="btn sm line" id="wapi">Brochure por API</button>' : '') + '</div></div>' : '') +
      '<div class="ds"><h3>Tareas pendientes</h3>' + taskList(openT(l).map(x => [l, x]), false) + '</div>' +
      (Q.length ? '<div class="ds"><h3>Cotizaciones</h3><ul class="mini">' + Q.map(q => '<li data-quote="' + q.id + '"><span><b>' + esc(q.num) + '</b> · sitio ' + esc(q.sitio_id) + ' · ' + fUF(q.precio_uf) + '</span><small><span class="qe ' + q.estado + '">' + QE[q.estado] + '</span>' + ((q.vistas || []).length ? ' · 👁 ' + q.vistas.length : '') + '</small></li>').join('') + '</ul></div>' : '') +
      '<div class="ds"><h3>Datos y visita</h3><form id="fu" class="f2">' + inp('nombre', 'Nombre', l.nombre) + inp('telefono', 'Teléfono', l.telefono, 'tel') + inp('email', 'Email', l.email, 'email') + inp('rut', 'RUT', l.rut) +
      selF('canal', 'Canal', S.canales, l.canal) + inp('campana', 'Campaña', campOf(l)) +
      (can('asignar') ? '<label>Responsable<select name="responsable_id"><option value="">Sin asignar</option>' + sellers().map(u => '<option value="' + u.id + '"' + (u.id === l.responsable_id ? ' selected' : '') + '>' + esc(u.nombre) + '</option>').join('') + '</select></label>' : '') +
      '<label>Sitio de interés<select name="sitio"' + (ed ? '' : ' disabled') + '><option value="">—</option>' + S.config.sitios.map(s => '<option value="' + s.id + '"' + (s.id === l.sitio ? ' selected' : '') + '>' + s.id + ' · ' + SE[s.estado] + '</option>').join('') + '</select></label>' +
      inp('visita_fecha', 'Fecha de visita', l.visita_fecha, 'date') + inp('visita_hora', 'Hora de visita', l.visita_hora, 'time') +
      inp('valor', 'Valor del negocio (UF)', l.valor) + (l.etapa === 'perdido' ? '<label>Motivo de pérdida<select name="motivo_perdida"' + (ed ? '' : ' disabled') + '>' + S.config.motivos.map(x => '<option' + (x === l.motivo_perdida ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></label>' : '') +
      selF('uso', 'Uso', S.labels.uso, l.uso) + selF('plazo', 'Plazo', S.labels.plazo, l.plazo) + selF('pago', 'Forma de pago', S.labels.pago, l.pago) + selF('presupuesto', 'Presupuesto', S.labels.presupuesto, l.presupuesto) +
      (ed ? '<div class="fend">' + (l.visita_fecha ? '<a class="btn sm line" target="_blank" rel="noopener" href="' + gcal(l) + '">Google Calendar</a>' : '') + '<button class="btn sm">Guardar</button></div>' : '') + '</form></div>' +
      (Object.keys(PRY().preguntas || {}).some(k => l[k]) || l.visita || l.respuestas || l.mensaje ? '<div class="ds"><h3>Lo que respondió</h3><div class="qual">' + Object.keys(PRY().preguntas || {}).filter(k => l[k]).map(k => '<div><span>' + esc(PRY().preguntas[k]) + '</span><br>' + lb(k, l[k]) + '</div>').join('') + (l.visita ? '<div><span>Quiere visitar</span><br>' + lb('visita', l.visita) + '</div>' : '') + Object.entries(l.respuestas || {}).map(e => '<div><span>' + esc(e[0].replace(/_/g, ' ')) + '</span><br>' + esc(e[1]) + '</div>').join('') + (l.mensaje ? '<div style="grid-column:1/-1"><span>Mensaje</span><br>' + esc(l.mensaje) + '</div>' : '') + '<div><span>Origen</span><br>' + esc(o.utm_source || 'directo') + (o.utm_medium ? ' / ' + esc(o.utm_medium) : '') + (o.utm_content ? ' · ' + esc(o.utm_content) : '') + '</div></div></div>' : '') +
      '<div class="ds"><h3>Notas</h3><form id="fn" class="f1"><textarea name="nota" rows="3" placeholder="Qué conversaron, objeciones, próximos pasos…"></textarea><div class="fend"><button class="btn sm dark">Agregar nota</button></div></form></div>' +
      '<div class="ds"><h3>Historial</h3><ul class="hist">' + (l.historial || []).slice().reverse().map(h => '<li class="' + esc(h.tipo) + '">' + esc(h.txt) + '<small>' + fdate(h.t) + (h.autor ? ' · ' + esc(h.autor) : h.auto ? ' · automático' : '') + '</small></li>').join('') + '</ul>' + (can('eliminar') ? '<p><button class="lnk red" id="ldel">Eliminar este lead</button></p>' : '') + '</div>';
    $('#drawer').classList.add('on'); $('#shade').classList.add('on'); $('#drawer').scrollTop = 0;
    $('#dx').onclick = closeLead;
    bindTasks($('#dr'));
    $$('[data-st]').forEach(b => b.onclick = () => setStage(l, b.dataset.st));
    $$('.dd > button').forEach(b => b.onclick = e => { e.stopPropagation(); const open = b.parentNode.classList.contains('on'); $$('.dd').forEach(x => x.classList.remove('on')); if (!open) b.parentNode.classList.add('on'); });
    $$('[data-wa]').forEach(a => a.addEventListener('click', () => { $$('.dd').forEach(x => x.classList.remove('on')); const p = wa.find(x => x.id === a.dataset.wa); setTimeout(() => update(l.id, { evento: { tipo: 'whatsapp', txt: 'WhatsApp: ' + (p ? p.nombre : 'chat'), plantilla: p ? p.id : '' } }, l.etapa === 'nuevo' ? 'Pasó a Contactado' : 'WhatsApp registrado'), 300); }));
    $$('[data-em]').forEach(a => a.addEventListener('click', () => { const p = em.find(x => x.id === a.dataset.em); setTimeout(() => update(l.id, { evento: { tipo: 'email', txt: 'Correo: ' + (p ? p.nombre : '') } }, 'Correo registrado'), 300); }));
    const call = $('#call'); if (call) call.addEventListener('click', () => setTimeout(() => actModal(l, 'llamada'), 400));
    if ($('#bact')) $('#bact').onclick = () => actModal(l);
    if ($('#bai')) $('#bai').onclick = () => chatModal(l);
    const pr = S.prioridad && S.prioridad[l.id];
    if (pr && pr.siguiente) { const ds = $('#dr .ds'); if (ds) ds.insertAdjacentHTML('afterbegin', '<p class="nextstep"><b>Siguiente paso:</b> ' + esc(pr.siguiente) + (pr.razones.length ? ' <small>· ' + esc(pr.razones.join(' · ')) + '</small>' : '') + '</p>'); }
    if ($('#btask')) $('#btask').onclick = () => taskModal(l);
    if ($('#bcot')) $('#bcot').onclick = () => quoteModal(null, l);
    if ($('#ldel')) $('#ldel').onclick = () => { if (confirm('¿Eliminar a ' + l.nombre + ' y sus cotizaciones? No se puede deshacer.')) api('lead_delete', { id: l.id }).then(r => { if (r.ok) { S.leads = S.leads.filter(x => x.id !== l.id); closeLead(); toast('Lead eliminado'); } }); };
    $('#fu').onsubmit = e => { e.preventDefault(); const p = Object.fromEntries(new FormData(e.target).entries()); update(l.id, { patch: p }, p.visita_fecha && !l.visita_fecha && ['nuevo', 'contactado'].indexOf(l.etapa) > -1 ? 'Visita agendada' : 'Guardado'); };
    $('#fn').onsubmit = e => { e.preventDefault(); const n = e.target.nota.value.trim(); if (n) update(l.id, { nota: n }, 'Nota agregada'); };
    const wb = $('#wapi'); if (wb) wb.onclick = () => { wb.disabled = true; api('wa_send', { id: l.id }).then(r => { if (r.ok) { merge(r); toast('Brochure enviado por WhatsApp'); } else toast(r.error || 'No se pudo enviar'); wb.disabled = false; }); };
  }
  document.addEventListener('click', e => { if (!e.target.closest('.dd')) $$('.dd').forEach(x => x.classList.remove('on')); });
  function actModal(l, tipo) {
    const d = modal('<h2>Registrar actividad</h2><p class="hint">' + esc(l.nombre) + '</p><form id="af2" class="f1"><div class="seg wide" id="atype">' + [['llamada', 'Llamada'], ['whatsapp', 'WhatsApp'], ['email', 'Correo'], ['visita', 'Visita'], ['reunion', 'Reunión'], ['otro', 'Otro']].map(x => '<button type="button" data-val="' + x[0] + '" class="' + (x[0] === (tipo || 'llamada') ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
      '<label>Resultado<select name="resultado"><option>Conversamos</option><option>Interesado, quiere visitar</option><option>Pidió más información</option><option>Pidió cotización</option><option>No contesta</option><option>Volver a llamar</option><option>No le interesa</option></select></label>' +
      '<label>Detalle<textarea name="txt" rows="3" placeholder="Opcional"></textarea></label><div class="f2"><label>Próxima tarea<input name="next" placeholder="Ej: Llamar de nuevo"></label><label>Para el<input type="date" name="nfecha" value="' + addD(today(), 2) + '"></label></div><div class="row"><button class="btn">Guardar</button></div></form>');
    let tp = tipo || 'llamada'; $$('#atype button', d).forEach(b => b.onclick = () => { tp = b.dataset.val; $$('#atype button', d).forEach(x => x.classList.toggle('on', x === b)); });
    $('#af2', d).onsubmit = e => { e.preventDefault(); const f = e.target; const data = { actividad: { tipo: tp, resultado: f.resultado.value, txt: f.txt.value } }; if (f.next.value.trim()) data.tarea = { txt: f.next.value, fecha: f.nfecha.value, tipo: tp === 'llamada' ? 'llamar' : tp === 'whatsapp' ? 'whatsapp' : 'otro' }; closeModal(); update(l.id, data, 'Actividad registrada').then(() => { if (f.resultado.value === 'No le interesa' && confirm('¿Marcar como perdido?')) setStage(byId(l.id), 'perdido'); }); };
  }
  function taskModal(l) {
    const d = modal('<h2>Nueva tarea</h2><p class="hint">' + esc(l.nombre) + '</p><form id="tk" class="f2"><label style="grid-column:1/-1">Qué hay que hacer<input name="txt" required placeholder="Ej: Enviar fotos del sitio 81-04"></label><label>Tipo<select name="tipo">' + Object.keys(TT).map(k => '<option value="' + k + '">' + TT[k] + '</option>').join('') + '</select></label><label>Fecha<input type="date" name="fecha" value="' + today() + '"></label><label>Hora<input type="time" name="hora"></label>' +
      (can('asignar') ? '<label>Para<select name="asignado">' + sellers().map(u => '<option value="' + u.id + '"' + (u.id === (l.responsable_id || S.me.id) ? ' selected' : '') + '>' + esc(u.nombre) + '</option>').join('') + '</select></label>' : '') + '<div class="row" style="grid-column:1/-1"><button class="btn">Crear tarea</button></div></form>');
    $('#tk', d).onsubmit = e => { e.preventDefault(); closeModal(); update(l.id, { tarea: Object.fromEntries(new FormData(e.target)) }, 'Tarea creada'); };
  }
  function merge(r) {
    if (r.lead) { const i = S.leads.findIndex(x => x.id === r.lead.id); if (i > -1) S.leads[i] = r.lead; else S.leads.unshift(r.lead); }
    if (r.quote) { const i = S.quotes.findIndex(x => x.id === r.quote.id); if (i > -1) S.quotes[i] = r.quote; else S.quotes.push(r.quote); }
    if (r.lead && r.quote) { const s = S.config.sitios.find(x => x.id === r.quote.sitio_id); if (s && r.quote.estado === 'aceptada' && s.estado === 'disponible') { s.estado = 'reservado'; s.lead_id = r.lead.id; } }
    buildNav();
  }
  function update(id, data, msg) {
    data.id = id;
    return api('lead_update', data).then(r => {
      if (!r.ok) return toast(r.error || 'No se pudo guardar');
      merge(r); if (msg) toast(msg);
      if ($('#drawer').classList.contains('on') && location.hash.slice(1) === id) openLead(id); else render();
      setTimeout(() => refresh(), 1500);
    });
  }
  function setStage(l, e) {
    if (e === 'perdido') {
      const d = modal('<h2>Marcar como perdido</h2><p class="hint">' + esc(l.nombre) + '</p><form id="pl" class="f1"><label>Motivo<select name="m">' + S.config.motivos.map(x => '<option>' + esc(x) + '</option>').join('') + '</select></label><label>Comentario<input name="c"></label><div class="row"><button class="btn">Confirmar</button></div></form>');
      $('#pl', d).onsubmit = ev => { ev.preventDefault(); closeModal(); update(l.id, { patch: { etapa: 'perdido', motivo_perdida: ev.target.m.value }, nota: ev.target.c.value ? 'Perdido: ' + ev.target.c.value : '' }, 'Marcado como perdido'); };
      return;
    }
    if (e === 'visita_agendada' && !l.visita_fecha) { toast('Pon la fecha y hora de la visita en la ficha'); openLead(l.id); setTimeout(() => { const i = $('[name=visita_fecha]'); if (i) { i.focus(); i.scrollIntoView({ block: 'center' }); } }, 100); }
    if (e === 'vendido' && !l.sitio) toast('Recuerda indicar el sitio vendido en la ficha', 4000);
    update(l.id, { patch: { etapa: e } }, 'Etapa: ' + S.etapa_n[e]);
  }

  // ---------- nuevo lead (presencial, teléfono, WhatsApp, etc.) ----------
  $('#nuevo').onclick = () => {
    if (!can('crear')) return toast('Tu rol no puede crear leads');
    const chs = [['presencial', 'Presencial'], ['telefono', 'Teléfono'], ['whatsapp', 'WhatsApp'], ['meta', 'Formulario Meta'], ['web', 'Formulario web'], ['referido', 'Referido'], ['instagram', 'Instagram'], ['portal', 'Portal'], ['evento', 'Evento'], ['otro', 'Otro']];
    const d = modal('<h2>Nuevo lead</h2><form id="fNew" class="f2"><div class="seg wide" id="nch" style="grid-column:1/-1">' + chs.map((x, i) => '<button type="button" data-val="' + x[0] + '" class="' + (i ? '' : 'on') + '">' + x[1] + '</button>').join('') + '</div>' +
      '<label style="grid-column:1/-1">Nombre<input name="nombre" required autofocus></label><label>WhatsApp / teléfono<input name="telefono" inputmode="tel" placeholder="9 1234 5678"></label><label>Email<input name="email" type="email"></label>' +
      '<label>Uso<select name="uso"><option value="">—</option>' + Object.keys(S.labels.uso).map(k => '<option value="' + k + '">' + S.labels.uso[k] + '</option>').join('') + '</select></label><label>Forma de pago<select name="pago"><option value="">—</option>' + Object.keys(S.labels.pago).map(k => '<option value="' + k + '">' + S.labels.pago[k] + '</option>').join('') + '</select></label>' +
      '<label>Plazo<select name="plazo"><option value="">—</option>' + Object.keys(S.labels.plazo).map(k => '<option value="' + k + '">' + S.labels.plazo[k] + '</option>').join('') + '</select></label><label>Presupuesto<select name="presupuesto"><option value="">—</option>' + Object.keys(S.labels.presupuesto).map(k => '<option value="' + k + '">' + S.labels.presupuesto[k] + '</option>').join('') + '</select></label>' +
      '<label>Campaña (opcional)<input name="campana" list="camps"><datalist id="camps">' + S.config.campanas.map(c => '<option value="' + esc(c.utm || c.nombre) + '">').join('') + '</datalist></label>' +
      (can('asignar') ? '<label>Responsable<select name="responsable_id"><option value="">Asignar por turno</option>' + sellers().map(u => '<option value="' + u.id + '"' + (u.id === S.me.id && u.rol === 'vendedor' ? ' selected' : '') + '>' + esc(u.nombre) + '</option>').join('') + '</select></label>' : '<span></span>') +
      '<label style="grid-column:1/-1">Nota<textarea name="nota" rows="2" placeholder="Qué busca, cómo llegó, qué sitio le gustó…"></textarea></label><p class="hint" style="grid-column:1/-1" id="nhint"></p><div class="row" style="grid-column:1/-1"><button class="btn">Crear lead</button></div></form>');
    let canal = 'presencial';
    const hint = () => $('#nhint').textContent = { presencial: 'Quedará en etapa «Visitó» con el primer contacto registrado.', telefono: 'Quedará en etapa «Contactado».', whatsapp: 'Quedará en etapa «Contactado».' }[canal] || 'Quedará en etapa «Nuevo» y se activan las automatizaciones de lead nuevo.';
    $$('#nch button', d).forEach(b => b.onclick = () => { canal = b.dataset.val; $$('#nch button', d).forEach(x => x.classList.toggle('on', x === b)); hint(); }); hint();
    $('#fNew', d).onsubmit = e => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); v.canal = canal;
      api('lead_create', v).then(r => { if (!r.ok) return toast(r.error || 'No se pudo crear', 5000); closeModal(); merge(r); toast(r.nuevo ? 'Lead creado' : 'Ya existía: se sumó el contacto a su ficha', 4000); openLead(r.lead.id); setTimeout(() => refresh(true), 1200); });
    };
  };

  boot();
})();

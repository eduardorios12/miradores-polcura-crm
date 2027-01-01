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
    mensajes: 'M4 3h16a1 1 0 011 1v12a1 1 0 01-1 1H9l-5 4v-4a1 1 0 01-1-1V4a1 1 0 011-1zm3 4v1.8h10V7zm0 4v1.8h7V11z', inicio: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', pipeline: 'M3 4h5v16H3zM10 4h5v10h-5zM17 4h4v6h-4z', contactos: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9a8 8 0 0116 0z',
    tareas: 'M4 5h16v2H4zm0 6h10v2H4zm0 6h7v2H4zm13-4l2 2 4-4 1.4 1.4L19 17.8l-3.4-3.4z', agenda: 'M5 4h2V2h2v2h6V2h2v2h2a1 1 0 011 1v15a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zm0 6v10h14V10z',
    cotizaciones: 'M6 2h9l5 5v15H6zm8 1.5V8h4.5M9 12h8v1.6H9zm0 4h8v1.6H9z', simulador: 'M6 2h12a1 1 0 011 1v18a1 1 0 01-1 1H6a1 1 0 01-1-1V3a1 1 0 011-1zm1 2v5h10V4zm0 7v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2zm-8 4v2h2v-2zm4 0v2h2v-2zm4 0v6h2v-6zm-8 4v2h2v-2zm4 0v2h2v-2z', reportes: 'M4 20V10h3v10zm6 0V4h3v16zm6 0v-7h3v7z', marketing: 'M3 17l5-5 4 4 7-8 2 2-9 10-4-4-3.6 3.6zM3 21h18v-2H3z',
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
      buildNav(); route(); pushSync(); if (view !== 'mensajes') dmCargar(); if (r.migrados && !ls.get('migr')) { toast(r.migrados + ' leads del CRM anterior quedaron cargados'); ls.set('migr', 1); }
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
    ['inicio', 'Inicio'], ['asistente', 'Asistente'], ['mensajes', 'Mensajes'], ['pipeline', 'Pipeline'], ['contactos', 'Contactos'], ['tareas', 'Tareas'], ['agenda', 'Agenda'], ['cotizaciones', 'Cotizaciones'], ['simulador', 'Simulador'],
    ['reportes', 'Reportes'], ['marketing', 'Análisis de marketing', () => can('reportes')], ['automatizaciones', 'Automatización', () => can('automatizaciones') || can('plantillas')], ['config', 'Configuración'],
  ];
  function buildNav() {
    const t = today(), mine = S.leads.reduce((n, l) => n + openT(l).filter(x => x.asignado === S.me.id && (x.fecha <= t || x.atrasos)).length, 0);
    $('#nav').innerHTML = VIEWS.filter(v => !v[2] || v[2]()).map(v => '<a href="#/' + v[0] + '" data-v="' + v[0] + '" class="' + (v[0] === view ? 'on' : '') + '">' + ico(v[0]) + '<span>' + v[1] + '</span>' + (v[0] === 'mensajes' && dmPend() ? '<b class="badge">' + dmPend() + '</b>' : '') + (v[0] === 'tareas' && mine ? '<b class="badge">' + mine + '</b>' : '') + '</a>').join('');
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
  // ---------- avisos push de clientes nuevos (en este dispositivo) ----------
  // Cada usuario los activa en cada celular o computador. En iPhone solo funcionan con el CRM agregado a la pantalla de inicio (iOS 16.4+).
  const PUSH = {
    ios: /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1),
    soporta: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
    reg: () => navigator.serviceWorker.getRegistration('/crm').then(r => r || navigator.serviceWorker.register('/crm-sw.js', { scope: '/crm' })),
    disp: () => { const ua = navigator.userAgent; const so = /iphone/i.test(ua) ? 'iPhone' : /ipad/i.test(ua) || PUSH.ios ? 'iPad' : /android/i.test(ua) ? 'Android' : /mac/i.test(ua) ? 'Mac' : /windows/i.test(ua) ? 'Windows' : 'Computador'; const nav = /edg\//i.test(ua) ? 'Edge' : /firefox/i.test(ua) ? 'Firefox' : /chrome|crios/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : ''; return so + (APP_INST ? ' (app)' : nav ? ' · ' + nav : ''); },
  };
  // Estado: 'activo' | 'inactivo' | 'bloqueado' | 'instalar' (iPhone fuera de la app) | 'nosoporta'
  function pushEstado() {
    if (!PUSH.soporta()) return Promise.resolve(PUSH.ios && !APP_INST ? 'instalar' : 'nosoporta');
    if (Notification.permission === 'denied') return Promise.resolve('bloqueado');
    return PUSH.reg().then(r => r.pushManager.getSubscription()).then(s => s && Notification.permission === 'granted' ? 'activo' : 'inactivo').catch(() => 'inactivo');
  }
  const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  function pushActivar() {
    if (!PUSH.soporta()) { if (PUSH.ios && !APP_INST) avisosIphone(); else toast('Este navegador no permite avisos. Usa Chrome, Edge o Safari actualizados.', 5000); return Promise.resolve(false); }
    // El permiso se pide primero, directo desde el toque (Safari lo exige).
    return Notification.requestPermission().then(p => {
      if (p !== 'granted') { toast(p === 'denied' ? 'Bloqueaste los avisos. Para activarlos, permítelos en los ajustes del navegador o del iPhone.' : 'No se activaron los avisos', 6000); return false; }
      return Promise.all([PUSH.reg().then(r => navigator.serviceWorker.ready.then(() => r)), api('push_info')]).then(([reg, info]) => {
        if (!info.ok) throw new Error(info.error || 'Error');
        return reg.pushManager.getSubscription().then(s => s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(info.key) }));
      }).then(sub => api('push_sub', { sub: sub.toJSON(), disp: PUSH.disp() })).then(r => {
        if (!r.ok) throw new Error(r.error || 'Error');
        ls.set('push_no', 0); toast('Listo: en este dispositivo te avisaremos de cada cliente nuevo', 5000); return true;
      });
    }).catch(e => { toast('No se pudieron activar los avisos: ' + (e.message || e), 6000); return false; });
  }
  function pushDesactivar() {
    return PUSH.reg().then(r => r.pushManager.getSubscription()).then(s => s ? api('push_unsub', { endpoint: s.endpoint }).then(() => s.unsubscribe()) : null)
      .then(() => toast('Avisos desactivados en este dispositivo')).catch(() => toast('No se pudo desactivar'));
  }
  // Si ya están activos, vuelve a mandar la suscripción al CRM (por si cambió o se borró).
  // Al tocar un aviso con el CRM ya abierto, el service worker pide abrir la ficha del cliente.
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { const h = e.data && e.data.ir; if (typeof h === 'string' && h) { if (location.hash === h) route(); else location.hash = h; } });
  function pushSync() {
    if (!PUSH.soporta() || Notification.permission !== 'granted') return;
    PUSH.reg().then(r => r.pushManager.getSubscription()).then(s => { if (s) api('push_sub', { sub: s.toJSON(), disp: PUSH.disp() }); }).catch(() => {});
  }
  function avisosIphone() {
    const d = modal('<h2>🔔 Avisos en el iPhone</h2><p>El iPhone solo deja recibir avisos cuando el CRM está <b>agregado a la pantalla de inicio</b> (como una app) y el iPhone tiene <b>iOS 16.4 o más nuevo</b>. Desde Safari normal no se puede: es una regla de Apple.</p>' +
      '<ol class="ipasos"><li>En Safari toca <b>Compartir</b> (el cuadrado con la flecha) y luego <b>Agregar a inicio</b>.</li><li>Abre el CRM desde el <b>ícono de ' + esc(PRY().corto) + '</b> en tu pantalla de inicio y entra con tu email.</li><li>Ve a <b>Inicio</b> (o Configuración › Mi cuenta) y toca <b>Activar avisos</b>. Acepta cuando el iPhone pregunte.</li></ol>' +
      '<p class="hint">Si ya lo tienes en la pantalla de inicio y no ves el botón, revisa en Ajustes › General › Información que el iPhone tenga iOS 16.4 o superior.</p><p><button class="btn sm" id="avInst">Ver cómo instalar</button></p>');
    $('#avInst', d).onclick = () => instalarModal();
  }
  const PUSH_TXT = { activo: '✅ Activos en este dispositivo', inactivo: 'Apagados en este dispositivo', bloqueado: '⛔ Bloqueados en este navegador: permítelos en los ajustes del navegador (o del iPhone: Ajustes › Notificaciones › ' + 'Polcura)', instalar: 'En iPhone: primero agrega el CRM a la pantalla de inicio', nosoporta: 'Este navegador no permite avisos' };
  // Tarjeta en Configuración › Mi cuenta.
  function pushCard(box) {
    if (!box) return;
    pushEstado().then(st => {
      box.innerHTML = '<h3>🔔 Avisos de clientes nuevos</h3><p>Cuando entra un lead (Meta, formulario del sitio o WhatsApp) te llega un aviso: <b>«Nuevo cliente para ' + esc(PRY().nombre) + '» · Atender: nombre del cliente</b>. Al tocarlo se abre su ficha.</p>' +
        '<p><b>' + PUSH_TXT[st] + '</b></p>' +
        (st === 'activo' ? '<p><button class="btn sm" id="pkTest">Enviarme un aviso de prueba</button> <button class="lnk" id="pkOff">Desactivar aquí</button></p>' :
          st === 'inactivo' ? '<p><button class="btn sm" id="pkOn">Activar avisos en este dispositivo</button></p>' :
          st === 'instalar' ? '<p><button class="btn sm" id="pkIos">Cómo activarlos en el iPhone</button></p>' : '') +
        '<p class="hint">Se activan en cada dispositivo por separado: hazlo en tu celular y en tu computador. En iPhone solo funcionan con el CRM agregado a la pantalla de inicio (iOS 16.4 o más nuevo). Cada vendedor recibe los avisos de los leads que puede ver.</p><ul class="mini" id="pkList"></ul>';
      const re = () => pushCard(box);
      if ($('#pkOn', box)) $('#pkOn', box).onclick = () => pushActivar().then(re);
      if ($('#pkOff', box)) $('#pkOff', box).onclick = () => pushDesactivar().then(re);
      if ($('#pkIos', box)) $('#pkIos', box).onclick = avisosIphone;
      if ($('#pkTest', box)) $('#pkTest', box).onclick = () => api('push_test', {}).then(r => toast(r.ok ? 'Aviso enviado a ' + r.enviados + ' dispositivo' + (r.enviados > 1 ? 's' : '') : r.error || 'No se pudo enviar', 5000));
      api('push_info').then(r => { const l = $('#pkList', box); if (l && r.ok && r.dispositivos.length) l.innerHTML = '<li><small>Tus dispositivos con avisos:</small></li>' + r.dispositivos.map(x => '<li><span>' + esc(x.disp) + '</span><small>desde ' + fdate(x.creado) + '</small></li>').join(''); }).catch(() => {});
    });
  }
  // Franja en Inicio mientras los avisos no estén activos en este dispositivo (se puede cerrar).
  function pushBanner(m) {
    const box = $('#pushBan', m); if (!box || ls.get('push_no')) return;
    pushEstado().then(st => {
      if (st === 'activo' || st === 'nosoporta' || st === 'bloqueado') return;
      box.innerHTML = '<div class="pushban"><span class="pbi">🔔</span><div><b>Activa los avisos de clientes nuevos</b><small>' + (st === 'instalar' ? 'En iPhone funcionan con el CRM en la pantalla de inicio. Te mostramos cómo.' : 'Te llega «Nuevo cliente para ' + esc(PRY().nombre) + ' · Atender» apenas entra un lead.') + '</small></div><button class="btn sm" id="pbOn">' + (st === 'instalar' ? 'Ver cómo' : 'Activar') + '</button><button class="x" id="pbNo" aria-label="Ahora no">×</button></div>';
      $('#pbOn', box).onclick = () => st === 'instalar' ? avisosIphone() : pushActivar().then(ok => { if (ok) box.innerHTML = ''; });
      $('#pbNo', box).onclick = () => { ls.set('push_no', 1); box.innerHTML = ''; toast('Puedes activarlos cuando quieras en Configuración › Mi cuenta', 4000); };
    });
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
    const fn = { inicio, mensajes, asistente, pipeline, contactos, tareas, agenda, cotizaciones, simulador, reportes, marketing, automatizaciones, config }[view] || inicio;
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
      '<p class="hello">Hola ' + esc(S.me.nombre.split(' ')[0]) + '. ' + (misT.length ? 'Tienes <b>' + misT.length + '</b> tarea' + (misT.length > 1 ? 's' : '') + ' para hoy.' : 'Estás al día con tus tareas.') + '</p>' + '<div id="pushBan"></div>' +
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
    bindTasks(m); bindPauta(m); pushBanner(m);
  }
  function integBox() {
    const I = S.integraciones;
    return '<div class="integ">' + [['almacenamiento', 'Base de datos en Vercel'], ['sheets', 'Copia en Google Sheets'], ['chat', 'Aviso en Google Chat'], ['email', 'Correos automáticos (Resend)'], ['whatsapp', 'WhatsApp Business API'], ['meta_leads', 'Formularios Meta'], ['ingest', 'Entrada Zapier / Make'], ['mensajes', 'Instagram y Messenger (Zernio)']]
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

  // ---------- mensajes directos (Instagram y Messenger, vía Zernio) ----------
  // Las conversaciones se leen en vivo; en el CRM solo queda con qué cliente está vinculada cada una.
  const DM = { lista: null, t: 0, avisos: [], error: '', cargando: false, hilos: {}, filtro: 'todas', q: '', borr: {}, idem: {} };
  const DM_RED = { instagram: 'Instagram', facebook: 'Messenger' };
  const dmKey = () => { const p = location.hash.split('/'); return p[1] === 'mensajes' && p[2] ? decodeURIComponent(p[2]) : ''; };
  const dmDe = key => (DM.lista || []).find(c => c.key === key);
  const dmPend = () => (DM.lista || []).filter(c => c.pendiente).length;
  const dmHora = iso => { if (!iso) return ''; const d = new Date(iso); return dkey(d) === today() ? d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }); };
  const dmPinta = () => { if (S) buildNav(); if (view === 'mensajes' && !$('#dlg').open) render(); };
  function dmCargar() {
    if (!S || !S.integraciones.mensajes || DM.cargando) return Promise.resolve();
    DM.cargando = true;
    return api('dm_list', {}).then(r => {
      DM.t = Date.now(); DM.error = r.ok ? '' : r.error || 'No se pudieron leer los mensajes';
      if (r.ok) { DM.lista = r.conversaciones; DM.avisos = r.avisos || []; }
    }).catch(() => { DM.t = Date.now(); DM.error = 'Sin conexión con el CRM'; }).then(() => { DM.cargando = false; dmPinta(); });
  }
  function dmHiloCargar(key) {
    const c = dmDe(key); if (!c) return Promise.resolve();
    const h = DM.hilos[key] = DM.hilos[key] || {}; if (h.cargando) return Promise.resolve(); h.cargando = true;
    return api('dm_hilo', { key, conv: c.id }).then(r => { if (r.ok) Object.assign(h, r, { error: '', de: c.t }); else Object.assign(h, { error: r.error || 'No se pudo abrir', de: c.t }); })
      .catch(() => Object.assign(h, { error: 'Sin conexión con el CRM', de: c.t })).then(() => { h.cargando = false; if (dmKey() === key) dmPinta(); });
  }
  setInterval(() => { if (S && !document.hidden && (view === 'mensajes' ? Date.now() - DM.t > 55e3 : Date.now() - DM.t > 10 * 6e4)) dmCargar(); }, 30000);

  function mensajes(m) {
    if (!S.integraciones.mensajes) {
      m.innerHTML = '<div class="card narrow"><h3>Mensajes de Instagram y Messenger</h3><p>Aquí verás y responderás los mensajes directos de <b>@' + esc(PRY().instagram) + '</b> y de la página de Facebook, unidos a la ficha de cada cliente.</p>' +
        (can('config') ? '<p><b>Falta un paso:</b> la clave de Zernio, que es quien conecta Instagram y Facebook.</p><ol class="ipasos"><li>Entra a <a href="https://zernio.com/dashboard/api-keys" target="_blank" rel="noopener">Zernio › API keys</a>, toca <b>Create API key</b> y copia la clave (empieza con <code>sk_</code>; se muestra una sola vez).</li><li>En Vercel, proyecto del CRM › Settings › Environment Variables, agrega <code>ZERNIO_API_KEY</code> con esa clave.</li><li>Vuelve a publicar (Deployments › Redeploy) y abre esta pestaña.</li></ol>' : '<p class="hint">Falta que un administrador conecte la clave de Zernio.</p>') + '</div>';
      return;
    }
    const key = dmKey(); if (/^#\/mensajes/.test(location.hash)) DM.sel = key;
    const c = dmDe(key), foco = document.activeElement && document.activeElement.id, lst = $('#dmL', m), y = lst ? lst.scrollTop : 0, log0 = $('#dmLog', m);
    const abajo = !log0 || log0.dataset.k !== key || log0.scrollHeight - log0.scrollTop - log0.clientHeight < 40, yLog = log0 ? log0.scrollTop : 0;
    if (Date.now() - DM.t > 45e3) dmCargar();
    const q = DM.q.toLowerCase(), L = (DM.lista || []).filter(x => (DM.filtro === 'pend' ? x.pendiente : DM.filtro === 'todas' || x.red === DM.filtro) && (!q || [x.nombre, x.usuario, x.ultimo, (byId(x.lead_id) || {}).nombre].join(' ').toLowerCase().indexOf(q) > -1));
    const filtros = [['todas', 'Todas'], ['pend', 'Por responder' + (dmPend() ? ' (' + dmPend() + ')' : '')], ['instagram', 'Instagram'], ['facebook', 'Messenger']];
    const au = S.config.dm_auto || {};
    m.innerHTML = (can('automatizaciones') ? '<div class="dmauto"><span>Respuestas automáticas: <b>' + (au.activo ? 'encendidas' : 'apagadas') + '</b></span><button class="btn sm line" id="dmAuto">' + (au.activo ? 'Ver y editar' : 'Revisar y encender') + '</button></div>' : '') + (DM.error ? '<p class="dmav">' + esc(DM.error) + '</p>' : '') + DM.avisos.map(a => '<p class="dmav">' + esc(a) + '</p>').join('') +
      '<div class="dm' + (c ? ' abierta' : '') + '"><div class="dml"><div class="dmf"><input type="search" id="dmQ" placeholder="Buscar en mensajes" value="' + esc(DM.q) + '"><div class="cz-q">' + filtros.map(f => '<button type="button" data-dmf="' + f[0] + '" class="' + (DM.filtro === f[0] ? 'on' : '') + '">' + f[1] + '</button>').join('') + '</div></div>' +
      '<div id="dmL" class="dmlist">' + (!DM.lista ? '<p class="empty">' + (DM.error ? 'No se pudieron leer los mensajes.' : 'Leyendo mensajes…') + '</p>' : L.map(x => {
        const l = byId(x.lead_id);
        return '<a href="#/mensajes/' + encodeURIComponent(x.key) + '" class="dmi' + (x.key === key ? ' on' : '') + (x.pendiente ? ' pend' : '') + '"><span class="av">' + initials(x.nombre.replace(/[._]/g, ' ')) + '</span><div><b>' + esc(l ? l.nombre : x.nombre) + '</b><p>' + esc(x.ultimo === '[Attachment]' ? 'Foto, video o archivo' : x.ultimo) + '</p><small>' + DM_RED[x.red] + (l ? ' · ' + S.etapa_n[l.etapa] : '') + (x.pendiente ? ' · <b class="red">' + (x.soloAuto ? 'Solo respuesta automática' : 'Por responder') + '</b>' : '') + '</small></div><time>' + dmHora(x.t) + '</time></a>';
      }).join('') || '<p class="empty">No hay conversaciones con ese filtro.</p>') + '</div></div><div class="dmh">' + (c ? dmHiloHtml(c) : key && DM.lista ? '<p class="empty">Esa conversación no está disponible. <a href="#/mensajes">Ver todas</a></p>' : '<p class="empty">Elige una conversación para leerla.</p>') + '</div></div>';
    $('#dmL', m).scrollTop = y;
    $$('[data-dmf]', m).forEach(b => b.onclick = () => { DM.filtro = b.dataset.dmf; render(); });
    $('#dmQ', m).oninput = e => { DM.q = e.target.value; const p = e.target.selectionStart; render(); const i = $('#dmQ'); i.focus(); try { i.setSelectionRange(p, p); } catch (x) {} };
    if ($('#dmAuto', m)) $('#dmAuto', m).onclick = dmAutoModal;
    if (!c) return;
    const h = DM.hilos[key]; if (!h || (!h.cargando && h.de !== c.t)) dmHiloCargar(key);
    const log = $('#dmLog', m); if (log) log.scrollTop = abajo ? log.scrollHeight : yLog;
    const tx = $('#dmTxt', m);
    if (tx) { tx.oninput = () => { DM.borr[key] = tx.value; delete DM.idem[key]; $('#dmN', m).textContent = tx.value.length > 800 ? tx.value.length + ' de 1.000' : ''; }; if (foco === 'dmTxt') { tx.focus(); tx.setSelectionRange(tx.value.length, tx.value.length); } }
    const f = $('#dmForm', m); if (f) f.onsubmit = e => { e.preventDefault(); dmEnviar(c, tx.value.trim()); };
    const on = (id, fn) => { const b = $(id, m); if (b) b.onclick = fn; };
    on('#dmOk', () => api('dm_ok', { key }).then(r => { if (!r.ok) return toast(r.error || 'No se pudo guardar'); c.pendiente = false; toast('Marcada como atendida'); dmPinta(); }));
    on('#dmNew', () => dmCrear(c, h));
    on('#dmVin', () => dmVincularModal(c));
    on('#dmSug', () => dmUnir(c, h.sugerido));
    on('#dmQuit', () => { if (confirm('¿Separar esta conversación de la ficha del cliente?')) api('dm_vincular', { key, lead_id: c.lead_id, quitar: true }).then(r => { if (!r.ok) return toast(r.error || 'No se pudo separar'); merge(r); c.lead_id = ''; render(); }); });
  }
  function dmHiloHtml(c) {
    const h = DM.hilos[c.key] || {}, l = byId(c.lead_id), ed = can('editar'), s = byId(h.sugerido);
    const fuera = c.url || (c.red === 'facebook' ? 'https://business.facebook.com/latest/inbox/messenger' : 'https://www.instagram.com/direct/inbox/');
    const adj = a => { const n = { image: 'Foto', video: 'Video', audio: 'Audio', share: 'Publicación compartida', story_mention: 'Mención en historia', ig_reel: 'Reel' }[a.tipo] || 'Archivo'; return a.url ? '<a href="' + esc(a.url) + '" target="_blank" rel="noopener">' + (a.tipo === 'image' ? '<img src="' + esc(a.url) + '" alt="Foto enviada" loading="lazy">' : 'Ver ' + n.toLowerCase()) + '</a>' : '<em>' + n + '</em>'; };
    let dia = '';
    const msgs = (h.mensajes || []).map(x => {
      const d = x.t ? dkey(new Date(x.t)) : '', sep = d && d !== dia ? '<div class="dmd">' + fdia(d) + '</div>' : ''; dia = d || dia;
      const txt = x.borrado ? '<em>Mensaje eliminado</em>' : (x.txt && x.txt !== '[Attachment]' ? esc(x.txt).replace(/\n/g, '<br>') : '');
      return sep + '<div class="dmm' + (x.mio ? ' mio' : '') + '">' + (x.historia ? '<em>Te mencionó en su historia</em> ' : '') + txt + x.adj.map(adj).join('') + (!txt && !x.adj.length && !x.historia ? '<em>Foto, video o archivo: ábrelo en ' + DM_RED[c.red] + '</em>' : '') + '<small>' + (x.t ? new Date(x.t).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) : '') + (x.auto ? ' · automático' : '') + '</small></div>';
    }).join('');
    const v = h.ventana && h.ventana.estado;
    return '<div class="dmt"><a href="#/mensajes" class="dmback" aria-label="Volver a las conversaciones">←</a><div><b>' + esc(c.nombre) + '</b><small>' + DM_RED[c.red] + ' · <a href="' + esc(fuera) + '" target="_blank" rel="noopener">abrir en ' + DM_RED[c.red] + '</a></small></div>' +
      (ed && c.pendiente ? '<button class="btn sm line" id="dmOk">Marcar atendida</button>' : '') + '</div>' +
      '<div class="dmc">' + (l ? '<span>Cliente: <b>' + esc(l.nombre) + '</b> · ' + S.etapa_n[l.etapa] + '</span><button class="btn sm dark" data-lead="' + l.id + '">Ver ficha</button>' + (ed ? '<button class="lnk" id="dmQuit">Separar</button>' : '') :
        s ? '<span>Parece ser <b>' + esc(s.nombre) + '</b>: escribió el mismo teléfono o correo.</span><button class="btn sm" id="dmSug">Unir a su ficha</button><button class="lnk" id="dmVin">Es otra persona</button>' :
        '<span>Todavía no es cliente en el CRM.</span>' + (can('crear') ? '<button class="btn sm" id="dmNew">Crear cliente</button>' : '') + (ed ? '<button class="btn sm line" id="dmVin">Unir a uno existente</button>' : '')) + '</div>' +
      '<div class="dmlog" id="dmLog" data-k="' + esc(c.key) + '">' + (h.error ? '<p class="dmav">' + esc(h.error) + '</p>' : '') + (h.mensajes ? msgs || '<p class="empty">Sin mensajes.</p>' : h.error ? '' : '<p class="empty">Abriendo conversación…</p>') + '</div>' +
      (!ed || !h.mensajes ? '' : v === 'cerrada' ? '<p class="dmcer">Pasaron más de 7 días desde su último mensaje. Meta no permite responder por aquí hasta que vuelva a escribir' + (l && l.telefono ? ', pero puedes escribirle por <a href="' + waLink(l) + '" target="_blank" rel="noopener">WhatsApp</a>.' : '.') + '</p>' :
        '<form id="dmForm" class="dmform"><textarea id="dmTxt" rows="2" maxlength="1000" placeholder="Escribe tu respuesta" aria-label="Tu respuesta">' + esc(DM.borr[c.key] || '') + '</textarea><button class="btn"' + (h.enviando ? ' disabled' : '') + '>' + (h.enviando ? 'Enviando…' : 'Enviar') + '</button><small id="dmN"></small></form>');
  }
  function dmEnviar(c, txt) {
    const h = DM.hilos[c.key]; if (!txt || h.enviando) return;
    h.enviando = true; DM.borr[c.key] = txt; DM.idem[c.key] = DM.idem[c.key] || crypto.randomUUID(); render();
    api('dm_enviar', { key: c.key, conv: c.id, txt, idem: DM.idem[c.key] }).then(r => {
      h.enviando = false; if (!r.ok) { toast(r.error || 'No se pudo enviar', 7000); return dmPinta(); }
      DM.borr[c.key] = ''; delete DM.idem[c.key]; if (r.lead) merge(r);
      h.mensajes.push({ mio: true, txt, t: new Date().toISOString(), adj: [] }); c.pendiente = false; c.ultimo = txt; c.t = h.de = new Date().toISOString();
      toast('Mensaje enviado por ' + DM_RED[c.red]); dmPinta(); setTimeout(() => dmCargar(), 4000);
    }).catch(() => { h.enviando = false; toast('No hubo respuesta del CRM. Revisa la conversación antes de reenviar.', 7000); dmPinta(); });
  }
  // Respuestas automáticas: interruptor, textos y un simulador que no envía nada.
  function dmAutoModal() {
    api('dm_auto', {}).then(r => {
      if (!r.ok) return toast(r.error || 'No se pudieron abrir');
      const d = modal('<h2>Respuestas automáticas</h2><p class="hint">Contestan solas en Instagram y Messenger. Callan si una persona del equipo escribió en las últimas 24 horas, y la conversación sigue «Por responder» hasta que alguien la atienda.</p>' +
        '<div class="dmsw"><label class="sw"><input type="checkbox" id="daOn"' + (r.activo ? ' checked' : '') + '><i></i></label><b id="daSt"></b></div>' +
        '<form id="daP" class="dmprueba"><label>Prueba: escribe como si fueras un cliente<input id="daTxt" placeholder="Hola, ¿cuánto cuesta?" maxlength="500"></label><div class="row"><label class="chkl"><input type="checkbox" id="daPri" checked> Es su primer mensaje</label><button class="btn sm dark">Probar</button></div><div id="daR" aria-live="polite"></div></form>' +
        '<h3>Textos</h3><p class="hint">Lo que está entre llaves se completa solo: {desde_uf}, {desde_pesos} (con la UF del día), {link_whatsapp} y {brochure}.</p>' +
        r.msgs.map(x => '<details class="dmtx" data-id="' + x.id + '"><summary><span><b>' + esc(x.n) + '</b><small>' + esc(x.cuando) + '</small></span><small class="off">' + (x.on ? '' : 'apagado') + '</small></summary><label class="chkl"><input type="checkbox"' + (x.on ? ' checked' : '') + '> Usar este mensaje</label><textarea rows="7" maxlength="900" aria-label="Texto: ' + esc(x.n) + '">' + esc(x.txt) + '</textarea><button type="button" class="lnk">Volver al texto original</button></details>').join('') +
        '<label class="chkl"><input type="checkbox" id="daCrear"' + (r.crear ? ' checked' : '') + '> Crear el cliente en el CRM cuando deje su teléfono o correo</label><div class="row"><button class="btn" id="daG" type="button">Guardar textos</button></div>', true);
      const estado = on => { $('#daSt', d).textContent = on ? 'Encendidas' : 'Apagadas'; S.config.dm_auto = { ...S.config.dm_auto, activo: on }; }; estado(r.activo);
      const leer = () => Object.fromEntries($$('.dmtx', d).map(x => [x.dataset.id, { on: $('input', x).checked, txt: $('textarea', x).value }]));
      const guardar = () => api('dm_auto_guardar', { msgs: leer(), crear: $('#daCrear', d).checked });
      $$('.dmtx', d).forEach(x => { $('.lnk', x).onclick = () => { $('textarea', x).value = r.msgs.find(y => y.id === x.dataset.id).original; }; $('input', x).onchange = e => { $('.off', x).textContent = e.target.checked ? '' : 'apagado'; }; });
      $('#daP', d).onsubmit = e => { e.preventDefault(); const txt = $('#daTxt', d).value.trim(); if (!txt) return; api('dm_auto_probar', { txt, primero: $('#daPri', d).checked, msgs: leer() }).then(p => { $('#daR', d).innerHTML = !p.ok ? '<p class="red">' + esc(p.error || 'No se pudo probar') + '</p>' : p.texto ? '<div class="dmm mio">' + esc(p.texto).replace(/\n/g, '<br>') + '</div><div class="dmbt">' + p.botones.map(b => '<span>' + esc(b) + '</span>').join('') + '</div>' : '<p class="hint">No contesta. ' + esc(p.motivo) + '.</p>'; }).catch(() => toast('Sin conexión con el CRM')); };
      $('#daG', d).onclick = e => { e.target.disabled = true; guardar().then(p => toast(p.ok ? 'Textos guardados' : p.error || 'No se pudo guardar')).catch(() => toast('Sin conexión con el CRM')).then(() => { e.target.disabled = false; }); };
      $('#daOn', d).onchange = e => {
        const el = e.target, on = el.checked; el.disabled = true; $('#daSt', d).textContent = on ? 'Conectando con Zernio…' : 'Apagando…';
        guardar().then(p => { if (!p.ok) throw new Error(p.error); return api('dm_auto_activar', { activo: on }); }).then(p => { el.checked = !!p.activo; estado(!!p.activo); toast(p.ok ? (on ? 'Encendidas: ya contestan solas' : 'Apagadas') : p.error || 'No se pudo cambiar', 6000); })
          .catch(x => { el.checked = !on; estado(!on); toast((x && x.message) || 'No se pudo cambiar', 6000); }).then(() => { el.disabled = false; });
      };
    }).catch(() => toast('Sin conexión con el CRM'));
  }
  function dmUnir(c, id) {
    return api('dm_vincular', { key: c.key, lead_id: id, nombre: c.nombre, usuario: c.usuario }).then(r => {
      if (!r.ok) return toast(r.error || 'No se pudo unir');
      S.leads.forEach(x => { if (x.dm) x.dm = x.dm.filter(y => y.key !== c.key); }); merge(r); c.lead_id = id; toast('Conversación unida a ' + r.lead.nombre); if ($('#dlg').open) closeModal(); else render();
    });
  }
  function dmVincularModal(c) {
    const d = modal('<h2>Unir a un cliente</h2><p class="hint">Conversación de ' + esc(c.nombre) + '</p><input type="search" id="dvQ" placeholder="Nombre, teléfono o correo" autofocus><ul class="mini" id="dvL"></ul>');
    const pinta = () => { const q = $('#dvQ', d).value.trim().toLowerCase(); $('#dvL', d).innerHTML = S.leads.filter(l => q.length < 2 || [l.nombre, l.telefono, l.email].join(' ').toLowerCase().indexOf(q) > -1).slice(0, 8).map(l => '<li><span><b>' + esc(l.nombre) + '</b><br><small>' + esc(l.telefono || l.email) + '</small></span><button class="btn sm line" type="button" data-unir="' + l.id + '">Unir</button></li>').join('') || '<li>No hay clientes con ese dato.</li>'; $$('[data-unir]', d).forEach(b => b.onclick = () => dmUnir(c, b.dataset.unir)); };
    $('#dvQ', d).oninput = pinta; pinta();
  }
  function dmCrear(c, h) {
    const e = (h && h.escritos) || {};
    const d = modal('<h2>Crear cliente</h2><p class="hint">Desde ' + DM_RED[c.red] + ': ' + esc(c.nombre) + (e.telefono || e.email ? '. El teléfono o correo salió de lo que escribió en el chat: revísalo.' : '. Si aún no te da su teléfono, puedes crearlo igual y agregarlo después.') + '</p><form id="dmCF" class="f2"><label style="grid-column:1/-1">Nombre<input name="nombre" required value="' + esc(c.red === 'facebook' ? c.nombre : '') + '" placeholder="' + esc(c.nombre) + '"></label><label>Teléfono<input name="telefono" inputmode="tel" value="' + esc(e.telefono || '') + '"></label><label>Email<input name="email" type="email" value="' + esc(e.email || '') + '"></label>' +
      (can('asignar') ? '<label>Responsable<select name="responsable_id"><option value="">Asignar por turno</option>' + sellers().map(u => '<option value="' + u.id + '">' + esc(u.nombre) + '</option>').join('') + '</select></label>' : '') + '<p class="hint" style="grid-column:1/-1">Queda en etapa «Nuevo» y se activan las automatizaciones de cliente nuevo.</p><div class="row" style="grid-column:1/-1"><button class="btn">Crear cliente</button></div></form>');
    $('#dmCF', d).onsubmit = ev => {
      ev.preventDefault(); const b = $('button.btn', ev.target); b.disabled = true; const v = Object.fromEntries(new FormData(ev.target));
      v.canal = c.red === 'facebook' ? 'messenger' : 'instagram'; v.dm = { key: c.key, nombre: c.nombre, usuario: c.usuario };
      api('lead_create', v).then(r => { b.disabled = false; if (!r.ok) return toast(r.error || 'No se pudo crear', 5000); merge(r); c.lead_id = r.lead.id; toast(r.nuevo ? 'Cliente creado' : 'Ya existía: se unió a su ficha', 4000); closeModal(); setTimeout(() => refresh(true), 1200); }).catch(() => { b.disabled = false; toast('Sin conexión con el CRM'); });
    };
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
  // Arriba, el cotizador (elegir sitio → forma de pago → descuentos y pie, con el resultado al instante).
  // Abajo, las cotizaciones guardadas con sus filtros.
  let CZ = null; // estado del cotizador de la pestaña (sobrevive a los refrescos de pantalla)
  function cotizaciones(m) {
    const f = F.cot || '';
    const Q = S.quotes.filter(q => !f || q.estado === f).slice().sort((a, b) => b.creado.localeCompare(a.creado));
    const sum = e => S.quotes.filter(q => e.indexOf(q.estado) > -1);
    if (!CZ) CZ = cotEstado(null, null);
    m.innerHTML = (can('cotizar') ? '<div id="czv"></div>' : '') +
      '<h3 class="cz-tit">Cotizaciones guardadas</h3>' +
      '<div class="tools">' + seg('cot', [['', 'Todas (' + S.quotes.length + ')'], ['borrador', 'Borradores'], ['por_aprobar', 'Por aprobar (' + sum(['por_aprobar']).length + ')'], ['enviada', 'Enviadas'], ['vista', 'Vistas'], ['aceptada', 'Aceptadas'], ['rechazada', 'Rechazadas'], ['vencida', 'Vencidas']], f) + '</div>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>N°</th><th>Fecha</th><th>Cliente</th><th>Sitio</th><th>Precio</th><th>Pago</th><th>Estado</th><th>Vistas</th><th>Vence</th><th>Ejecutivo</th></tr></thead><tbody>' +
      (Q.map(q => '<tr data-quote="' + q.id + '"><td><b>' + esc(q.num) + '</b></td><td>' + fdate(q.fecha) + '</td><td>' + esc(q.cliente.nombre + ' ' + q.cliente.apellido) + '</td><td>' + esc(q.sitio_id) + '</td><td>' + fUF(q.precio_uf) + (q.sitio && q.sitio.uf > q.precio_uf ? '<br><small>lista ' + fUF(q.sitio.uf) + '</small>' : '') + '</td><td>' + (FORMA[q.cond.forma] || 'Todas') + (q.cond.dcto ? '<br><small>contado −' + n1(q.cond.dcto) + '%</small>' : '') + '</td><td><span class="qe ' + q.estado + '">' + QE[q.estado] + '</span></td><td>' + ((q.vistas || []).length || '—') + '</td><td>' + fdate(q.vence) + '</td><td>' + esc(q.ejecutivo.nombre) + '</td></tr>').join('') || '<tr><td colspan="10" class="empty">Todavía no hay cotizaciones</td></tr>') + '</tbody></table></div>';
    bindSeg(m);
    if (can('cotizar')) cotizador($('#czv', m), CZ, { editable: true, picker: true });
  }

  // ---------- cotizador (se usa en la pestaña Cotizaciones y en la ficha «Cotizar») ----------
  const FORMA = { contado: 'Contado', directo: 'Crédito directo', hipotecario: 'Crédito hipotecario' };
  const r2 = v => Math.round(v * 100) / 100, n1 = v => Number(v || 0).toLocaleString('es-CL', { maximumFractionDigits: 1 });
  const DTOPE = () => +S.config.pago.dctoTope || 10; // tope de los deslizadores de descuento · PROPUESTA, la gerencia define el rango
  function cotEstado(q, lead) {
    const P = S.config.pago, c = q ? q.cond : P;
    const disp = s => s && s.estado === 'disponible';
    const sid = q ? q.sitio_id : (lead && disp(S.config.sitios.find(s => s.id === lead.sitio)) ? lead.sitio : '');
    const lista = q ? ((q.sitio && q.sitio.uf) || q.precio_uf) : 0;
    const fLead = lead && { contado: 'contado', credito_hipotecario: 'hipotecario', financiamiento_directo: 'directo' }[lead.pago];
    return {
      sitio: sid, tramo: ((S.config.sitios.find(s => s.id === sid) || {}).sector) || '', min: 0, max: 0, todos: false, forma: (q && c.forma) || fLead || 'directo',
      dLista: q && lista > q.precio_uf ? r2((1 - q.precio_uf / lista) * 100) : 0,
      dcto: +c.dcto || 0, pieDir: +c.pieDir || 20, cuotasDir: +c.cuotasDir || 48, tasaDir: +c.tasaDir || 0,
      pieHip: +c.pieHip || 20, aniosHip: +c.aniosHip || 20, tasaHip: +c.tasaHip || 0,
      reserva: +c.reserva || 0, validez: +c.validez || 15, uf: +c.uf || P.uf, borrador: !!c.borrador, cli: '',
    };
  }
  function cotCalc(st) {
    const s = S.config.sitios.find(x => x.id === st.sitio); if (!s) return null;
    const lista = s.uf, precio = r2(lista * (1 - st.dLista / 100));
    const contado = precio * (1 - st.dcto / 100);
    const pieD = precio * st.pieDir / 100, capD = precio - pieD, cuoD = cuota(capD, st.tasaDir, st.cuotasDir);
    const pieH = precio * st.pieHip / 100, credH = precio - pieH, divH = cuota(credH, st.tasaHip, st.aniosHip * 12);
    return { s, lista, precio, contado, pieD, capD, cuoD, totD: cuoD * st.cuotasDir, intD: cuoD * st.cuotasDir - capD, pieH, credH, divH };
  }
  const czAprob = st => !can('aprobar') && (st.dLista > (+S.config.pago.dctoMaxVendedor || 0) + 0.01 || st.dcto > (+S.config.pago.dctoMaxVendedor || 0) + 1e-9);
  function cotizador(root, st, o) {
    const P = S.config.pago, dis = o.editable ? '' : ' disabled';
    const vend = S.config.sitios.filter(s => s.estado !== 'bloqueado' && s.uf);
    const lo = Math.floor(Math.min.apply(null, vend.map(s => s.uf)) / 10) * 10, hi = Math.ceil(Math.max.apply(null, vend.map(s => s.uf)) / 10) * 10;
    if (!st.min || st.min < lo) st.min = lo; if (!st.max || st.max > hi) st.max = hi;
    const tramos = Array.from(new Set(vend.slice().sort((a, b) => a.uf - b.uf).map(s => s.sector)));
    const sl = (k, label, min, max, step, suf, quick) => '<div class="cz-sl"><div class="cz-slh"><span>' + label + '</span><output data-o="' + k + '"></output></div>' +
      '<input type="range" data-z="' + k + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + st[k] + '"' + dis + '>' +
      (quick ? '<div class="cz-q">' + quick.map(v => '<button type="button" data-zq="' + k + '" data-v="' + v + '"' + dis + '>' + n1(v) + suf + '</button>').join('') + '</div>' : '') + '</div>';
    const opts = (k, label, vals, suf) => '<div class="cz-sl"><div class="cz-slh"><span>' + label + '</span></div><div class="cz-q big">' + vals.map(v => '<button type="button" data-zq="' + k + '" data-v="' + v + '"' + dis + '>' + v + suf + '</button>').join('') + '</div></div>';
    const numf = (k, label, step) => '<label>' + label + '<input type="number" step="' + (step || 'any') + '" data-z="' + k + '" value="' + esc(st[k]) + '"' + dis + '></label>';
    root.innerHTML = '<div class="cotz' + (o.editable ? '' : ' ro') + '"><div class="cz-in">' +
      '<section class="cz-step"><h4><i>1</i>Elige el sitio</h4>' +
        '<div class="cz-f"><div class="cz-q tr">' + [['', 'Todos']].concat(tramos.map(t => [t, t])).map(t => '<button type="button" data-zt="' + esc(t[0]) + '"' + dis + '>' + esc(t[1]) + '</button>').join('') + '</div>' +
        '<label class="cz-chk"><input type="checkbox" data-z="todos"' + (st.todos ? ' checked' : '') + dis + '> Ver reservados y vendidos</label></div>' +
        '<div class="cz-sl"><div class="cz-slh"><span>Rango de precio</span><output data-o="rango"></output></div><div class="dual"><input type="range" data-z="min" min="' + lo + '" max="' + hi + '" step="10" value="' + st.min + '"' + dis + '><input type="range" data-z="max" min="' + lo + '" max="' + hi + '" step="10" value="' + st.max + '"' + dis + '></div></div>' +
        '<div class="cz-sitios" data-o="sitios"></div>' +
        '<label class="cz-selw">o búscalo en la lista<select data-z="sitio"' + dis + '><option value="">Elige un sitio…</option>' + S.config.sitios.filter(s => s.estado !== 'bloqueado').map(s => '<option value="' + esc(s.id) + '"' + (s.id === st.sitio ? ' selected' : '') + '>Sitio ' + esc(s.id) + ' · ' + fUF(s.uf) + ' · ' + esc(s.sector) + (s.estado !== 'disponible' ? ' · ' + SE[s.estado] : '') + '</option>').join('') + '</select></label>' +
      '</section>' +
      '<section class="cz-step"><h4><i>2</i>¿Cómo paga?</h4><div class="cz-formas">' +
        [['contado', 'Contado', 'Sin crédito'], ['directo', 'Crédito directo', 'Pie + ' + st.cuotasDir + ' cuotas en UF'], ['hipotecario', 'Crédito hipotecario', 'Pie + banco']].map(x => '<button type="button" data-zf="' + x[0] + '"' + dis + '><b>' + x[1] + '</b><small' + (x[0] === 'directo' ? ' data-o="sub"' : '') + '>' + x[2] + '</small></button>').join('') + '</div></section>' +
      '<section class="cz-step"><h4><i>3</i>Descuentos y pie</h4>' +
        sl('dLista', 'Descuento sobre precio lista', 0, DTOPE(), 0.5, '%', [0, 2, 3, 5, 8, 10].filter(v => v <= DTOPE())) +
        '<div data-fz="contado">' + sl('dcto', 'Descuento por pago contado', 0, DTOPE(), 0.5, '%', [0, 3, 5, 8, 10].filter(v => v <= DTOPE())) + '</div>' +
        '<div data-fz="directo">' + sl('pieDir', 'Pie', 10, 60, 5, '%', [20, 30, 40, 50]) + opts('cuotasDir', 'Número de cuotas', [12, 24, 36, 48], '') + '</div>' +
        '<div data-fz="hipotecario">' + sl('pieHip', 'Pie', 10, 50, 5, '%', [10, 20, 30]) + opts('aniosHip', 'Plazo del crédito', [10, 15, 20, 25, 30], ' años') + '</div>' +
        '<details class="cz-mas"><summary>Más ajustes: tasas, reserva, validez y UF</summary><div class="f2">' +
          numf('tasaDir', 'Tasa crédito directo (% anual)') + numf('tasaHip', 'Tasa hipotecaria referencial (%)') + numf('reserva', 'Reserva (UF)') + numf('validez', 'Validez (días)', 1) + numf('uf', 'Valor UF ($)') +
          '<label class="chkl"><input type="checkbox" data-z="borrador"' + (st.borrador ? ' checked' : '') + dis + '> Marcar «condiciones por confirmar»</label></div></details>' +
      '</section></div>' +
      '<aside class="cz-out" data-o="out"></aside></div>';

    const out = $('[data-o=out]', root);
    const paint = () => {
      const x = cotCalc(st), maxV = +P.dctoMaxVendedor || 0;
      // sitios
      const vis = vend.filter(s => (st.todos || s.estado === 'disponible' || s.id === st.sitio) && (!st.tramo || s.sector === st.tramo || s.id === st.sitio) && ((s.uf >= st.min && s.uf <= st.max) || s.id === st.sitio));
      $('[data-o=sitios]', root).innerHTML = vis.length ? vis.map(s => '<button type="button" data-zs="' + esc(s.id) + '" class="' + s.estado + (s.id === st.sitio ? ' on' : '') + '"' + (o.editable && s.estado === 'disponible' ? '' : (s.id === st.sitio ? '' : ' disabled')) + '><b>' + esc(s.id) + '</b><span>' + nf(s.uf) + '</span>' + (s.estado !== 'disponible' ? '<em>' + SE[s.estado] + '</em>' : '') + '</button>').join('') : '<p class="empty">Ningún sitio en ese rango</p>';
      $('[data-o=rango]', root).textContent = fUF(st.min) + ' a ' + fUF(st.max) + ' · ' + vis.filter(s => s.estado === 'disponible').length + ' disponibles';
      $$('[data-zt]', root).forEach(b => b.classList.toggle('on', b.dataset.zt === st.tramo));
      $$('[data-zf]', root).forEach(b => b.classList.toggle('on', b.dataset.zf === st.forma));
      $$('[data-fz]', root).forEach(d => d.hidden = d.dataset.fz !== st.forma);
      $$('[data-zq]', root).forEach(b => b.classList.toggle('on', +b.dataset.v === +st[b.dataset.zq]));
      $$('input[type=range][data-z]', root).forEach(i => { if (+i.value !== +st[i.dataset.z]) i.value = st[i.dataset.z]; });
      const sel = $('select[data-z=sitio]', root); if (sel.value !== st.sitio) sel.value = st.sitio;
      $('[data-o=sub]', root).textContent = 'Pie + ' + st.cuotasDir + ' cuotas en UF';
      const lbl = { dLista: n1(st.dLista) + '%' + (x && st.dLista ? ' · −' + fUF(x.lista - x.precio, 2) : ''), dcto: n1(st.dcto) + '%' + (x && st.dcto ? ' · −' + fUF(x.precio - x.contado, 2) : ''), pieDir: nf(st.pieDir) + '%' + (x ? ' · ' + fUF(x.pieD, 2) : ''), pieHip: nf(st.pieHip) + '%' + (x ? ' · ' + fUF(x.pieH, 2) : '') };
      Object.keys(lbl).forEach(k => { const e = $('[data-o=' + k + ']', root); if (e) { e.textContent = lbl[k]; e.className = (k === 'dLista' || k === 'dcto') && st[k] > maxV && !can('aprobar') ? 'warn' : ''; } });
      // resultado
      if (!x) { out.innerHTML = '<div class="cz-empty"><b>Elige un sitio</b><p>Toca un sitio de la lista o búscalo en el menú. El resultado aparece aquí al instante, en UF y en pesos.</p></div>'; return; }
      const u = st.uf, $c = v => fCLP(v * u), fila = (t, a, b, cls) => '<div class="cz-r' + (cls ? ' ' + cls : '') + '"><span>' + t + '</span><b>' + a + '</b><small>' + (b || '') + '</small></div>';
      let big = '';
      if (st.forma === 'contado') big = fila('Paga al contado', fUF(x.contado, 2), $c(x.contado), 'big') + fila('Reserva (se descuenta)', fUF(st.reserva), $c(st.reserva)) + fila('Saldo a la escritura', fUF(x.contado - st.reserva, 2), $c(x.contado - st.reserva)) + (x.lista - x.contado > 0.005 ? fila('Ahorro total vs. lista', fUF(x.lista - x.contado, 2), $c(x.lista - x.contado), 'ok') : '');
      if (st.forma === 'directo') big = fila(st.cuotasDir + ' cuotas mensuales de', fUF(x.cuoD, 2), '≈ ' + $c(x.cuoD) + ' al mes', 'big') + fila('Pie ' + nf(st.pieDir) + '% (incluye reserva de ' + fUF(st.reserva) + ')', fUF(x.pieD, 2), $c(x.pieD)) + fila('Saldo financiado', fUF(x.capD, 2), $c(x.capD)) + fila('Total de las cuotas', fUF(x.totD, 2), 'intereses ' + fUF(x.intD, 2) + ' · tasa ' + nf(st.tasaDir, 2) + '%');
      if (st.forma === 'hipotecario') big = fila('Dividendo aprox. (' + st.aniosHip + ' años)', fUF(x.divH, 2), '≈ ' + $c(x.divH) + ' al mes', 'big') + fila('Pie ' + nf(st.pieHip) + '% (incluye reserva de ' + fUF(st.reserva) + ')', fUF(x.pieH, 2), $c(x.pieH)) + fila('Crédito del banco', fUF(x.credH, 2), $c(x.credH) + ' · tasa ref. ' + nf(st.tasaHip, 2) + '%');
      out.innerHTML = '<div class="cz-sh"><div><small>' + esc(x.s.sector) + ' · ' + nf(x.s.m2) + ' m²</small><h3>Sitio ' + esc(x.s.id) + '</h3></div><span class="qe ' + (x.s.estado === 'disponible' ? 'aceptada' : 'vencida') + '">' + SE[x.s.estado] + '</span></div>' +
        '<div class="cz-pr">' + fila('Precio lista', fUF(x.lista), $c(x.lista), st.dLista ? 'tach' : '') + (st.dLista ? fila('Descuento ' + n1(st.dLista) + '%', '− ' + fUF(x.lista - x.precio, 2), '− ' + $c(x.lista - x.precio)) + fila('Precio con descuento', fUF(x.precio, 2), $c(x.precio), 'fin') : '') + '</div>' +
        '<div class="cz-forma"><h5>' + FORMA[st.forma] + '</h5>' + big + '</div>' +
        '<div class="cz-cmp">' + [['contado', 'Contado', fUF(x.contado, 0)], ['directo', 'Directo', fUF(x.cuoD, 1) + '/mes'], ['hipotecario', 'Hipotecario', fUF(x.divH, 1) + '/mes']].map(c => '<button type="button" data-zf="' + c[0] + '" class="' + (c[0] === st.forma ? 'on' : '') + '"' + dis + '><small>' + c[1] + '</small><b>' + c[2] + '</b></button>').join('') + '</div>' +
        (czAprob(st) ? '<p class="cz-warn">Con descuento ' + (maxV ? 'sobre ' + n1(maxV) + '%' : '') + ' la cotización queda «por aprobar» por jefatura antes de enviarse.</p>' : '') +
        '<p class="hint">UF usada: $' + nf(u, 2) + (u === S.config.pago.uf ? ' (' + ufTxt().split(':')[0] + ')' : '') + '. Pesos referenciales: cada pago se hace a la UF del día de pago. ' + (st.forma === 'hipotecario' ? 'El dividendo lo fija el banco. ' : '') + (st.borrador ? 'Condiciones marcadas «por confirmar».' : '') + '</p>' +
        '<div class="cz-act"><button type="button" class="btn sm line" data-za="copiar">Copiar para WhatsApp</button>' + (o.picker ? '<span class="cz-cli"><input list="czL" data-z="cli" placeholder="Cliente: escribe nombre o teléfono" value="' + esc(st.cli) + '"><datalist id="czL">' + S.leads.filter(activo).map(l => '<option value="' + esc(l.nombre + ' · ' + (l.telefono || l.email || '')) + '">').join('') + '</datalist></span><button type="button" class="btn sm" data-za="crear">Crear cotización</button>' : '') + '</div>';
      $$('[data-zf]', out).forEach(b => b.onclick = () => { st.forma = b.dataset.zf; paint(); });
      $('[data-za=copiar]', out).onclick = () => {
        const t = 'Sitio ' + x.s.id + ' de ' + PRY().nombre + ' (' + nf(x.s.m2) + ' m²): ' + (st.dLista ? 'precio lista ' + fUF(x.lista) + ', con ' + n1(st.dLista) + '% de descuento queda en ' : '') + fUF(x.precio, 2) + ' (' + $c(x.precio) + ' con la UF de hoy).\n' +
          (st.forma === 'contado' ? 'Pagando al contado' + (st.dcto ? ' (' + n1(st.dcto) + '% de descuento)' : '') + ': ' + fUF(x.contado, 2) + ' (' + $c(x.contado) + ').\n' : '') +
          (st.forma === 'directo' ? 'Pie ' + nf(st.pieDir) + '%: ' + fUF(x.pieD, 2) + ' (' + $c(x.pieD) + ').\n' + st.cuotasDir + ' cuotas mensuales de ' + fUF(x.cuoD, 2) + ' (unos ' + $c(x.cuoD) + ' al mes), tasa anual ' + nf(st.tasaDir, 2) + '%.\n' : '') +
          (st.forma === 'hipotecario' ? 'Pie ' + nf(st.pieHip) + '%: ' + fUF(x.pieH, 2) + ' (' + $c(x.pieH) + '). Crédito hipotecario por ' + fUF(x.credH, 2) + ', dividendo aprox. ' + fUF(x.divH, 2) + ' (unos ' + $c(x.divH) + ' al mes, ' + st.aniosHip + ' años; lo fija el banco).\n' : '') +
          'Reserva: ' + fUF(st.reserva) + '. Los pagos se hacen en pesos al valor de la UF de cada fecha. Simulación referencial.';
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Copiado: pégalo en WhatsApp'), () => { prompt('Copia el texto:', t); });
      };
      const cr = $('[data-za=crear]', out); if (cr) cr.onclick = () => {
        const l = S.leads.find(l => (l.nombre + ' · ' + (l.telefono || l.email || '')) === st.cli) || S.leads.find(l => st.cli && l.nombre.toLowerCase() === st.cli.trim().toLowerCase());
        if (!l) { toast('Elige al cliente de la lista (si es nuevo, créalo con «+ Lead»)'); const i = $('[data-z=cli]', out); if (i) i.focus(); return; }
        const p = (l.nombre || '').split(' ');
        cr.disabled = true;
        api('quote_save', Object.assign(czPayload(st), { lead_id: l.id, fecha: today(), cliente: { nombre: p[0] || '', apellido: p.slice(1).join(' '), rut: l.rut || '', tel: l.telefono || '', mail: l.email || '' } }))
          .then(r => { cr.disabled = false; if (!r.ok) return toast(r.error || 'No se pudo guardar'); merge(r); st.cli = ''; toast(r.quote.estado === 'por_aprobar' ? 'Guardada: espera aprobación de jefatura' : 'Cotización ' + r.quote.num + ' lista para enviar'); quoteModal(r.quote, r.lead); });
      };
      const ci = $('[data-z=cli]', out); if (ci) ci.oninput = () => { st.cli = ci.value; };
    };
    if (!o.editable) { paint(); return; }
    root.addEventListener('input', e => {
      const k = e.target.dataset.z; if (!k || k === 'cli') return;
      if (k === 'todos' || k === 'borrador') st[k] = e.target.checked;
      else if (k === 'sitio') st.sitio = e.target.value;
      else st[k] = +e.target.value || 0;
      if (k === 'min' && st.min > st.max) st.max = st.min;
      if (k === 'max' && st.max < st.min) st.min = st.max;
      paint();
    });
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled || !root.contains(b)) return;
      if (b.dataset.zs != null) { st.sitio = b.dataset.zs; paint(); if (matchMedia('(max-width: 900px)').matches) out.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      else if (b.dataset.zt != null) { st.tramo = b.dataset.zt; paint(); }
      else if (b.dataset.zq) { st[b.dataset.zq] = +b.dataset.v; paint(); }
      else if (b.dataset.zf && !out.contains(b)) { st.forma = b.dataset.zf; paint(); }
    });
    paint();
  }
  // Lo que se guarda: precio con descuento (o vacío = precio lista) y las condiciones con la forma de pago elegida.
  function czPayload(st) {
    const x = cotCalc(st);
    return { sitio_id: st.sitio, precio_uf: x && st.dLista ? x.precio : '', cond: { uf: st.uf, validez: st.validez, reserva: st.reserva, dcto: st.dcto, pieHip: st.pieHip, tasaHip: st.tasaHip, aniosHip: st.aniosHip, pieDir: st.pieDir, cuotasDir: st.cuotasDir, tasaDir: st.tasaDir, borrador: st.borrador, forma: st.forma } };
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
  // base: al crear una «Nueva versión», la cotización anterior de la que se copian sitio, condiciones y cliente.
  function quoteModal(q, lead, base) {
    lead = lead || (q && byId(q.lead_id)); if (!lead) return toast('No tienes acceso a ese cliente');
    const editable = !q || ['borrador', 'por_aprobar'].indexOf(q.estado) > -1;
    const parts = (lead.nombre || '').split(' ');
    const src = q || base;
    const cli = src ? src.cliente : { nombre: parts[0] || '', apellido: parts.slice(1).join(' '), rut: lead.rut || '', tel: lead.telefono || '', mail: lead.email || '' };
    const st = cotEstado(src, lead);
    const fld = (n, l, v, t) => '<label>' + l + '<input name="' + n + '" value="' + esc(v == null ? '' : v) + '"' + (t ? ' type="' + t + '"' : '') + (editable ? '' : ' disabled') + '></label>';
    const d = modal('<h2>' + (q ? 'Cotización ' + esc(q.num) + ' <span class="qe ' + q.estado + '">' + QE[q.estado] + '</span>' : 'Cotizar a ' + esc(lead.nombre)) + '</h2><p class="hint">' + (q ? esc(lead.nombre) + ' · ' : '') + 'Una cotización por sitio, 2 páginas A4.' + (q && q.vistas && q.vistas.length ? ' El cliente la abrió ' + q.vistas.length + ' vez/veces, la última ' + fdate(q.vistas[q.vistas.length - 1]) + '.' : '') + '</p>' +
      '<form id="qf"><div id="qcz"></div>' +
      '<details class="cz-mas qcli"' + (cli.nombre && cli.tel ? '' : ' open') + '><summary>Datos del cliente: ' + esc((cli.nombre + ' ' + cli.apellido).trim() || 'sin nombre') + (cli.rut ? ' · RUT ' + esc(cli.rut) : ' · sin RUT') + '</summary><div class="f2">' + fld('c_nombre', 'Nombre', cli.nombre) + fld('c_apellido', 'Apellido', cli.apellido) + fld('c_rut', 'RUT', cli.rut) + fld('c_tel', 'Teléfono', cli.tel) + fld('c_mail', 'Email', cli.mail) + fld('fecha', 'Fecha', q ? q.fecha : today(), 'date') + '</div>' +
      '<label>Notas internas<textarea name="notas" rows="2"' + (editable ? '' : ' disabled') + '>' + esc(src ? src.notas : '') + '</textarea></label></details>' +
      '<div class="row qact">' + (editable ? '<button class="btn" type="submit">' + (q ? 'Guardar cambios' : 'Crear cotización') + '</button>' : '') +
      (q ? '<a class="btn line" target="_blank" rel="noopener" href="' + qLink(q, true) + '">Ver / imprimir PDF</a>' : '') +
      (q && q.estado === 'por_aprobar' && can('aprobar') ? '<button class="btn dark" type="button" data-qs="borrador">Aprobar</button>' : '') +
      (q && ['borrador', 'enviada', 'vista'].indexOf(q.estado) > -1 && lead.telefono ? '<a class="btn wa" target="_blank" rel="noopener" id="qwa" href="#">Enviar por WhatsApp</a>' : '') +
      (q && ['borrador', 'enviada', 'vista'].indexOf(q.estado) > -1 && S.integraciones.email && (q.cliente.mail || lead.email) ? '<button class="btn line" type="button" id="qmail">Enviar por correo</button>' : '') +
      (q && ['enviada', 'vista'].indexOf(q.estado) > -1 ? '<button class="btn line" type="button" data-qs="aceptada">Aceptada (reserva)</button><button class="btn line" type="button" data-qs="rechazada">Rechazada</button>' : '') +
      (q && ['anulada', 'aceptada'].indexOf(q.estado) === -1 ? '<button class="lnk" type="button" data-qs="anulada">Anular</button>' : '') +
      (q && !editable ? '<button class="btn line" type="button" id="qcopy">Nueva versión</button>' : '') + '</div></form>' +
      (q ? '<details class="qh"><summary>Historial de la cotización</summary><ul class="hist">' + q.historial.slice().reverse().map(h => '<li>' + esc(h.txt) + '<small>' + fdate(h.t) + '</small></li>').join('') + '</ul></details>' : ''), true);
    cotizador($('#qcz', d), st, { editable });
    const form = $('#qf', d);
    const val = n => form.elements[n] ? form.elements[n].value : '';
    form.onsubmit = e => {
      e.preventDefault();
      if (!st.sitio) return toast('Elige un sitio');
      const b = $('button[type=submit]', form); if (b) b.disabled = true;
      api('quote_save', Object.assign(czPayload(st), { id: q && q.id, lead_id: lead.id, fecha: val('fecha'), notas: val('notas'), cliente: { nombre: val('c_nombre'), apellido: val('c_apellido'), rut: val('c_rut'), tel: val('c_tel'), mail: val('c_mail') } }))
        .then(r => { if (b) b.disabled = false; if (!r.ok) return toast(r.error || 'No se pudo guardar'); merge(r); toast(r.quote.estado === 'por_aprobar' ? 'Guardada: espera aprobación de jefatura' : 'Cotización ' + r.quote.num + ' guardada'); quoteModal(r.quote, r.lead); });
    };
    const state = (estado, via) => api('quote_state', { id: q.id, estado, via }).then(r => { if (!r.ok) return toast(r.error || 'No se pudo'); merge(r); toast('Cotización: ' + QE[r.quote.estado]); quoteModal(r.quote, r.lead); });
    $$('[data-qs]', d).forEach(b => b.onclick = () => { if (b.dataset.qs === 'anulada' && !confirm('¿Anular la cotización ' + q.num + '?')) return; state(b.dataset.qs); });
    const wa = $('#qwa', d); if (wa) { const p = S.config.plantillas.find(x => x.id === 'wa_cotizacion'); wa.href = waLink(lead, fill(p ? p.texto : '{{link_cotizacion}}', lead, q)); wa.addEventListener('click', () => setTimeout(() => state('enviada', 'WhatsApp'), 300)); }
    const ml = $('#qmail', d); if (ml) ml.onclick = () => state('enviada', 'email');
    const cp = $('#qcopy', d); if (cp) cp.onclick = () => quoteModal(null, lead, q);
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

  // ---------- análisis de marketing ----------
  // Junta lo que cuesta atraer a cada lead (Meta / Google Ads), lo que pasa en el sitio (GA4, Clarity) y lo que pasa después
  // en el CRM (contacto, visita, reserva, venta). Los datos de anuncios y web se cargan a mano, por CSV o llegan solos
  // desde los conectores (ver api/_marketing.js). Lo del CRM sale siempre de los leads.
  const MK = () => Object.assign({ ads: [], web: [], clarity: [], sync: {}, conectores: {} }, S.marketing || {});
  const normTx = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  const ddiff = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5) + 1;
  const reachedE = (l, e) => !!(l.etapa_t && l.etapa_t[e]) || S.etapas.indexOf(l.etapa) >= S.etapas.indexOf(e) && l.etapa !== 'perdido';
  const ldia = l => l.creado ? dkey(new Date(l.creado)) : '';
  const META_CH = ['meta', 'instagram', 'messenger'];
  const MDIM = {
    anuncio: { n: 'Anuncio', row: r => r.anuncio, lead: l => (l.origen && l.origen.utm_content) || '' },
    conjunto: { n: 'Conjunto', row: r => r.conjunto, lead: l => (l.origen && l.origen.utm_term) || '' },
    campana: { n: 'Campaña', row: r => r.campana, lead: l => campOf(l) },
  };
  const MF = {
    ads: [['fecha', 'Fecha (día)'], ['fecha_fin', 'Hasta (si es un total de varios días)'], ['plataforma', 'Plataforma'], ['campana', 'Campaña'], ['conjunto', 'Conjunto de anuncios'], ['anuncio', 'Anuncio'], ['gasto', 'Gasto ($)'], ['impresiones', 'Impresiones'], ['alcance', 'Alcance'], ['clics', 'Clics (todos)'], ['clics_enlace', 'Clics en el enlace'], ['leads', 'Leads según la plataforma']],
    web: [['fecha', 'Fecha'], ['fuente', 'Fuente (o fuente / medio)'], ['medio', 'Medio'], ['campana', 'Campaña'], ['sesiones', 'Sesiones'], ['usuarios', 'Usuarios'], ['nuevos', 'Usuarios nuevos'], ['sesiones_interaccion', 'Sesiones con interacción'], ['conversiones', 'Conversiones / eventos clave'], ['vistas', 'Vistas de página']],
    clarity: [['fecha', 'Fecha'], ['dispositivo', 'Dispositivo'], ['sesiones', 'Sesiones'], ['usuarios', 'Usuarios'], ['paginas_sesion', 'Páginas por sesión'], ['scroll_prom', 'Scroll promedio (%)'], ['tiempo_activo', 'Tiempo activo (seg)'], ['rabia_pct', '% sesiones con clics de rabia'], ['muertos_pct', '% sesiones con clics muertos'], ['quickback_pct', '% sesiones con vuelta rápida']],
  };
  // Encabezados típicos de las exportaciones de Meta (español e inglés), GA4 y Clarity, en orden de preferencia.
  const MGUESS = {
    fecha: [/^d[ií]a$/i, /^day$/i, /^fecha$/i, /^date$/i, /inicio del informe/i, /reporting starts/i],
    fecha_fin: [/fin del informe/i, /reporting ends/i, /^hasta$/i, /^fecha fin/i],
    plataforma: [/^plataforma$/i, /^platform$/i],
    campana: [/nombre de la campa/i, /^campaign name$/i, /^campa[nñ]a$/i, /campaign$/i],
    conjunto: [/conjunto de anuncios/i, /^ad set name$/i, /^conjunto$/i],
    anuncio: [/nombre del anuncio/i, /^ad name$/i, /^anuncio$/i],
    gasto: [/importe gastado/i, /amount spent/i, /^gasto/i, /^inversi[oó]n/i, /^cost(o)?$/i],
    impresiones: [/^impresiones$/i, /^impressions$/i],
    alcance: [/^alcance$/i, /^reach$/i],
    clics: [/^clics \(todos\)$/i, /^clicks \(all\)$/i, /^clics$/i, /^clicks$/i],
    clics_enlace: [/clics en el enlace/i, /link clicks/i],
    leads: [/^leads/i, /clientes potenciales/i, /^resultados$/i, /^results$/i],
    fuente: [/fuente.*medio/i, /source.*medium/i, /fuente/i, /source/i],
    medio: [/^medio/i, /^medium/i, /sesi[oó]n.*medio$/i],
    sesiones: [/^sesiones$/i, /^sessions$/i, /^sesiones totales/i],
    usuarios: [/^usuarios totales/i, /^total users$/i, /^usuarios$/i, /^users$/i],
    nuevos: [/usuarios nuevos/i, /new users/i],
    sesiones_interaccion: [/sesiones con interacci/i, /engaged sessions/i],
    conversiones: [/eventos clave/i, /key events/i, /conversiones/i, /conversions/i],
    vistas: [/^vistas/i, /^views/i],
    dispositivo: [/dispositivo/i, /device/i],
    paginas_sesion: [/p[aá]ginas por sesi/i, /pages per session/i],
    scroll_prom: [/scroll/i, /desplazamiento/i],
    tiempo_activo: [/tiempo activo/i, /active time/i, /tiempo de interacci/i, /engagement time/i],
    rabia_pct: [/rabia/i, /rage/i],
    muertos_pct: [/muertos/i, /dead/i],
    quickback_pct: [/quick ?back/i, /vuelta r[aá]pida/i, /retroceso/i],
  };
  function mkPer() {
    const p = F.mper || '30', t = today();
    if (p === 'todo') return { a: '2000-01-01', b: t, p };
    if (p === 'mes') return { a: t.slice(0, 8) + '01', b: t, p };
    return { a: addD(t, 1 - (+p)), b: t, p };
  }
  // Parte de una fila que cae dentro del período (si la fila es un total de varios días, se prorratea por días).
  const mFrac = (r, P) => { const fin = r.fecha_fin || r.fecha, a = r.fecha > P.a ? r.fecha : P.a, b = fin < P.b ? fin : P.b; return a > b ? 0 : ddiff(a, b) / ddiff(r.fecha, fin); };
  const mSum = (rows, P, keys) => { const o = {}; keys.forEach(k => { o[k] = 0; }); rows.forEach(r => { const f = mFrac(r, P); if (f) keys.forEach(k => { o[k] += (+r[k] || 0) * f; }); }); return o; };
  const ADK = ['gasto', 'impresiones', 'alcance', 'clics', 'clics_enlace', 'leads'];
  function lMet(a) {
    return {
      n: a.length, cal: a.filter(l => l.temperatura === 'caliente').length,
      cont: a.filter(l => l.primer_contacto || reachedE(l, 'contactado')).length, ag: a.filter(l => reachedE(l, 'visita_agendada')).length,
      vis: a.filter(l => reachedE(l, 'visito')).length, res: a.filter(l => reachedE(l, 'reserva')).length, ven: a.filter(l => l.etapa === 'vendido').length,
      top: a.filter(l => l.pago === 'contado' && ['0-3', '3-6'].indexOf(l.plazo) > -1).length,
    };
  }
  const cpx = (sp, n) => sp && n ? fCLP(sp / n) : '—';
  const kpiH = arr => '<div class="kpis">' + arr.map(x => '<div class="kpi"><b>' + x[1] + '</b><span>' + x[0] + '</span>' + (x[2] ? '<small>' + x[2] + '</small>' : '') + '</div>').join('') + '</div>';
  function funH(steps) {
    const max = Math.max(1, steps[0][1]);
    return '<div class="funnel">' + steps.map((s, i) => '<div class="frow"><span>' + s[0] + '</span><div class="ftrack"><i style="width:' + Math.max(s[1] ? 1.5 : 0, s[1] / max * 100) + '%"></i></div><b>' + nf(s[1]) + '</b><small>' + (i && steps[i - 1][1] ? pct(s[1], steps[i - 1][1]) : '') + '</small></div>' + (s[2] ? '<div class="fcost">' + s[2] + '</div>' : '')).join('') + '</div>';
  }
  // Barras (inversión) + puntos y línea (leads) por día o por semana.
  function mkChart(P, ads, L) {
    const span = ddiff(P.a, P.b), sem = span > 92, out = [];
    let a0 = P.a; if (P.p === 'todo') { const f = [ads.map(r => r.fecha).sort()[0], L.map(ldia).sort()[0]].filter(Boolean).sort()[0]; a0 = f || addD(P.b, -29); }
    if (sem) { const d = new Date(a0 + 'T12:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); a0 = dkey(d); }
    for (let x = a0; x <= P.b; x = addD(x, sem ? 7 : 1)) { const b = sem ? addD(x, 6) : x, Q = { a: x, b }; out.push({ x, sp: mSum(ads, Q, ['gasto']).gasto, n: L.filter(l => { const d = ldia(l); return d >= x && d <= b; }).length }); }
    if (out.length > 120) out.splice(0, out.length - 120);
    const W = 720, H = 190, bw = W / Math.max(1, out.length), ms = Math.max(1, ...out.map(o => o.sp)), mn = Math.max(1, ...out.map(o => o.n));
    let svg = '<svg viewBox="0 0 ' + W + ' ' + (H + 30) + '" class="chart" role="img" aria-label="Inversión y leads ' + (sem ? 'por semana' : 'por día') + '">';
    const step = Math.ceil(out.length / 12);
    out.forEach((o, i) => {
      const h = o.sp / ms * (H - 30); if (h) svg += '<rect x="' + (i * bw + bw * .15) + '" y="' + (H - h) + '" width="' + (bw * .7) + '" height="' + h + '" fill="#7EC8F3"><title>' + fdate(o.x) + ': ' + fCLP(o.sp) + '</title></rect>';
      if (i % step === 0) svg += '<text x="' + (i * bw + bw / 2) + '" y="' + (H + 18) + '" text-anchor="middle" class="cl">' + (+o.x.slice(8)) + '/' + (+o.x.slice(5, 7)) + '</text>';
    });
    const pts = out.map((o, i) => [(i * bw + bw / 2), H - o.n / mn * (H - 30)]);
    svg += '<polyline fill="none" stroke="#B8875A" stroke-width="2" points="' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '"/>';
    out.forEach((o, i) => { if (o.n) svg += '<circle cx="' + pts[i][0].toFixed(1) + '" cy="' + pts[i][1].toFixed(1) + '" r="3.5" fill="#B8875A"><title>' + fdate(o.x) + ': ' + o.n + ' leads</title></circle>' + (out.length <= 45 ? '<text x="' + pts[i][0].toFixed(1) + '" y="' + (pts[i][1] - 7).toFixed(1) + '" text-anchor="middle" class="cv">' + o.n + '</text>' : ''); });
    return svg + '</svg><div class="legend"><span><i style="background:#7EC8F3"></i>Inversión en anuncios</span><span><i style="background:#B8875A"></i>Leads que entraron al CRM</span><span>' + (sem ? 'Por semana' : 'Por día') + '</span></div>';
  }

  function marketing(m) {
    const D = MK(), P = mkPer(), tab = F.mtab || 'resumen';
    const tabs = [['resumen', 'Resumen'], ['anuncios', 'Anuncios'], ['web', 'Sitio web'], ['comportamiento', 'Comportamiento'], ['datos', 'Datos y conexiones']];
    let h = '<div class="tools">' + seg('mtab', tabs, tab) + '<span class="grow"></span>' + (tab === 'datos' ? '' : seg('mper', [['7', '7 días'], ['30', '30 días'], ['90', '90 días'], ['mes', 'Este mes'], ['todo', 'Todo']], P.p)) + '</div>';
    const ads = D.ads.filter(r => mFrac(r, P) > 0), web = D.web.filter(r => mFrac(r, P) > 0), cla = D.clarity.filter(r => mFrac(r, P) > 0);
    const L = S.leads.filter(l => { const d = ldia(l); return d >= P.a && d <= P.b; });
    const A = mSum(ads, P, ADK), sp = A.gasto, Lp = L.filter(l => META_CH.indexOf(l.canal) > -1), M = lMet(L), Mp = lMet(Lp);
    const sinAds = !D.ads.length;
    const aviso = t => '<div class="card mnote"><p>' + t + '</p></div>';
    const irDatos = '<a href="#" data-mgo="datos">Datos y conexiones</a>';

    if (tab === 'resumen') {
      const Wb = mSum(web, P, ['sesiones', 'conversiones']);
      if (sinAds) h += aviso('Todavía no hay datos de gasto de anuncios: el embudo del CRM ya funciona, y el costo por lead, por visita y por reserva aparece apenas cargues el CSV de Meta en ' + irDatos + '.');
      h += kpiH([
        ['Inversión', sp ? fCLP(sp) : '—', ads.length ? 'Anuncios del período' : 'Sin datos de gasto'],
        ['Leads en el CRM', M.n, Lp.length + ' de Meta'],
        ['Costo por lead', cpx(sp, Lp.length || M.n), sp ? 'Meta: ' + cpx(sp, Lp.length) : ''],
        ['Contactados', pct(M.cont, M.n), M.cont + ' leads'],
        ['Visitas', M.vis, sp ? 'Costo: ' + cpx(sp, Mp.vis) : M.ag + ' agendadas'],
        ['Reservas', M.res, sp ? 'Costo: ' + cpx(sp, Mp.res) : M.ven + ' ventas'],
        ['Contado y ≤ 6 meses', M.top, pct(M.top, M.n) + ' de los leads'],
      ].concat(web.length ? [['Sesiones web', nf(Wb.sesiones), nf(Wb.conversiones) + ' conversiones']] : []));
      const fa = [['Impresiones', Math.round(A.impresiones)], ['Clics en el enlace', Math.round(A.clics_enlace || A.clics), A.impresiones ? 'CTR ' + nf((A.clics_enlace || A.clics) / A.impresiones * 100, 2) + '% · CPC ' + cpx(sp, A.clics_enlace || A.clics) : ''], ['Leads (según Meta)', Math.round(A.leads), sp && A.leads ? 'Costo por lead en Meta: ' + cpx(sp, A.leads) : ''], ['Leads de Meta en el CRM', Lp.length, A.leads ? pct(Lp.length, Math.round(A.leads)) + ' de los que reporta Meta llegaron al CRM' : '']];
      const fc = [['Leads', M.n], ['Contactados', M.cont], ['Visita agendada', M.ag], ['Visitó', M.vis], ['Reserva', M.res], ['Vendido', M.ven]];
      h += '<div class="grid2"><div class="card"><h3>Embudo de anuncios (Meta)</h3>' + (ads.length ? funH(fa) : '<p class="empty">Sin datos de anuncios en el período. Cárgalos en ' + irDatos + '.</p>') + '</div>' +
        '<div class="card"><h3>Embudo de ventas (CRM)</h3>' + funH(fc) + '<p class="hint">Cuenta los leads que entraron en el período y llegaron al menos a cada etapa; el % es contra la etapa anterior.</p></div></div>';
      h += '<div class="card" style="margin-top:16px"><h3>Inversión y leads en el tiempo</h3>' + mkChart(P, ads, L) + '</div>';
      // calidad de los leads
      const dist = (k, arr) => { const g = {}; arr.forEach(l => { const v = l[k] || ''; g[v] = (g[v] || 0) + 1; }); return Object.keys(g).sort((a, b) => g[b] - g[a]).map(v => '<li><span>' + esc(v ? lb(k, v) : 'Sin dato') + '</span><small>' + g[v] + ' · ' + pct(g[v], arr.length) + '</small></li>').join(''); };
      h += '<div class="grid3" style="margin-top:16px"><div class="card"><h3>Cómo pagarían</h3><ul class="mini">' + (dist('pago', L) || '<li class="empty">Sin leads</li>') + '</ul></div>' +
        '<div class="card"><h3>Cuándo comprarían</h3><ul class="mini">' + (dist('plazo', L) || '<li class="empty">Sin leads</li>') + '</ul></div>' +
        '<div class="card"><h3>Lectura rápida</h3><ul class="mini">' + mkInsights(D, P, ads, L).map(t => '<li><span>' + t + '</span></li>').join('') + '</ul><p class="hint">Se calcula sola con los datos del período. Es una ayuda para priorizar, no una recomendación cerrada.</p></div></div>';
    }

    if (tab === 'anuncios') {
      const dim = MDIM[F.mdim] ? F.mdim : 'anuncio', Dm = MDIM[dim];
      const g = {}, nm = {};
      const slot = (name) => { const k = normTx(name) || '~'; if (!g[k]) { g[k] = { rows: [], leads: [] }; nm[k] = name || '(sin dato de ' + Dm.n.toLowerCase() + ')'; } return g[k]; };
      ads.forEach(r => slot(Dm.row(r)).rows.push(r));
      L.filter(l => META_CH.indexOf(l.canal) > -1 || Dm.lead(l)).forEach(l => slot(Dm.lead(l)).leads.push(l));
      const rows = Object.keys(g).map(k => { const s = mSum(g[k].rows, P, ADK); return { k, name: nm[k], s, m: lMet(g[k].leads) }; }).sort((a, b) => b.s.gasto - a.s.gasto || b.m.n - a.m.n);
      const tot = { s: mSum(ads, P, ADK), m: lMet(rows.reduce((x, r) => x.concat(g[r.k].leads), [])) };
      const tr = (r, b) => { const s = r.s, m = r.m, cl = s.clics_enlace || s.clics; return '<tr' + (b ? ' class="tot"' : '') + '><td><b>' + esc(r.name) + '</b></td><td>' + (s.gasto ? fCLP(s.gasto) : '—') + '</td><td>' + (s.impresiones ? nf(s.impresiones) : '—') + '</td><td>' + (s.impresiones ? nf(cl / s.impresiones * 100, 2) + '%' : '—') + '</td><td>' + (cl ? nf(cl) : '—') + '</td><td>' + cpx(s.gasto, cl) + '</td><td>' + (s.leads ? nf(s.leads) : '—') + '</td><td><b>' + m.n + '</b>' + (tot.m.n && !b ? '<br><small>' + pct(m.n, tot.m.n) + '</small>' : '') + '</td><td>' + cpx(s.gasto, m.n) + '</td><td>' + pct(m.cal, m.n) + '</td><td>' + m.top + '</td><td>' + pct(m.cont, m.n) + '</td><td>' + m.vis + '</td><td>' + m.res + '</td><td>' + cpx(s.gasto, m.vis) + '</td></tr>'; };
      h += '<div class="tools">' + seg('mdim', [['anuncio', 'Por anuncio'], ['conjunto', 'Por conjunto'], ['campana', 'Por campaña']], dim) + '</div>' +
        (sinAds ? aviso('Sin datos de gasto todavía: la tabla ya muestra cuántos leads trajo cada ' + Dm.n.toLowerCase() + ' y qué pasó con ellos en el CRM. El gasto, el CTR y los costos aparecen al cargar el CSV de Meta en ' + irDatos + '.') : '') +
        '<div class="tablewrap"><table class="tbl rep"><thead><tr><th>' + Dm.n + '</th><th>Gasto</th><th>Impresiones</th><th>CTR</th><th>Clics</th><th>CPC</th><th>Leads Meta</th><th>Leads CRM</th><th>Costo por lead</th><th>🔥 Calientes</th><th>Contado ≤ 6 m</th><th>Contactados</th><th>Visitas</th><th>Reservas</th><th>Costo por visita</th></tr></thead><tbody>' +
        (rows.map(r => tr(r)).join('') || '<tr><td colspan="15" class="empty">Sin anuncios ni leads de Meta en el período</td></tr>') + (rows.length > 1 ? tr({ name: 'Total', s: tot.s, m: tot.m }, true) : '') + '</tbody></table></div>' +
        '<p class="hint">Leads CRM: leads de Meta cuyo anuncio (utm_content), conjunto (utm_term) o campaña coincide con el nombre del anuncio en Meta. «Contado ≤ 6 m»: pagaría al contado y compraría en los próximos 6 meses. CTR y CPC usan los clics en el enlace si vienen en el archivo.</p>';
    }

    if (tab === 'web') {
      h += '<div class="card rt" id="mrt"><h3>En este momento <small id="mrtT"></small></h3>' + ((D.conectores || {}).ga4_api ? '<p class="hint">Cargando visitas en tiempo real…</p>' : '<p>Para ver quién está en el sitio ahora mismo (Google Analytics en tiempo real), falta conectar GA4 desde Vercel. Los pasos están en ' + irDatos + '.</p>') + '</div>';
      if (!D.web.length) h += aviso('Todavía no hay datos de Google Analytics. El sitio tiene GA4 (propiedad 565820563). Dos caminos: exportar el informe «Adquisición de tráfico» como CSV y subirlo en ' + irDatos + ', o dejar la conexión automática (ver la misma pestaña).');
      else {
        const W = mSum(web, P, ['sesiones', 'usuarios', 'nuevos', 'sesiones_interaccion', 'conversiones', 'vistas']);
        const Lw = L.filter(l => l.canal === 'web');
        h += kpiH([['Sesiones', nf(W.sesiones)], ['Usuarios', nf(W.usuarios), nf(W.nuevos) + ' nuevos'], ['Con interacción', pct(W.sesiones_interaccion, W.sesiones)], ['Conversiones', nf(W.conversiones), 'Tasa ' + (W.sesiones ? nf(W.conversiones / W.sesiones * 100, 1) + '%' : '—')], ['Leads web en el CRM', Lw.length, W.sesiones ? nf(Lw.length / W.sesiones * 100, 1) + '% de las sesiones' : '']]);
        const g = {}; web.forEach(r => { const k = (r.fuente || '(directo)') + ' / ' + (r.medio || '—'); (g[k] = g[k] || []).push(r); });
        const rs = Object.keys(g).map(k => ({ k, s: mSum(g[k], P, ['sesiones', 'usuarios', 'sesiones_interaccion', 'conversiones']) })).sort((a, b) => b.s.sesiones - a.s.sesiones);
        h += '<div class="card"><h3>Sesiones por fuente / medio</h3><div class="tablewrap"><table class="tbl rep"><thead><tr><th>Fuente / medio</th><th>Sesiones</th><th>% del total</th><th>Usuarios</th><th>Con interacción</th><th>Conversiones</th><th>Tasa conv.</th></tr></thead><tbody>' +
          rs.map(r => '<tr><td><b>' + esc(r.k) + '</b></td><td>' + nf(r.s.sesiones) + '</td><td>' + pct(r.s.sesiones, W.sesiones) + '</td><td>' + nf(r.s.usuarios) + '</td><td>' + pct(r.s.sesiones_interaccion, r.s.sesiones) + '</td><td>' + nf(r.s.conversiones) + '</td><td>' + (r.s.sesiones ? nf(r.s.conversiones / r.s.sesiones * 100, 1) + '%' : '—') + '</td></tr>').join('') + '</tbody></table></div></div>';
      }
    }

    if (tab === 'comportamiento') {
      if (!D.clarity.length) h += aviso('Todavía no hay datos de Microsoft Clarity. Clarity muestra cómo se mueve la gente en el sitio (scroll, clics de rabia, grabaciones). Para traer sus números, ver ' + irDatos + '.');
      else {
        const w = (k) => { let n = 0, s = 0; cla.forEach(r => { const f = mFrac(r, P) * (+r.sesiones || 1); n += f; s += (+r[k] || 0) * f; }); return n ? s / n : 0; };
        const C = mSum(cla, P, ['sesiones', 'usuarios']);
        h += kpiH([['Sesiones', nf(C.sesiones)], ['Usuarios', nf(C.usuarios)], ['Scroll promedio', nf(w('scroll_prom'), 0) + '%'], ['Tiempo activo', nf(w('tiempo_activo'), 0) + ' s'], ['Clics de rabia', nf(w('rabia_pct'), 1) + '%', 'de las sesiones'], ['Clics muertos', nf(w('muertos_pct'), 1) + '%', 'de las sesiones'], ['Vuelta rápida', nf(w('quickback_pct'), 1) + '%', 'de las sesiones']]);
        h += '<div class="card"><h3>Por día</h3><div class="tablewrap"><table class="tbl rep"><thead><tr><th>Fecha</th><th>Dispositivo</th><th>Sesiones</th><th>Scroll</th><th>Tiempo activo</th><th>Rabia</th><th>Muertos</th><th>Vuelta rápida</th></tr></thead><tbody>' +
          cla.slice().reverse().slice(0, 60).map(r => '<tr><td>' + fdate(r.fecha) + '</td><td>' + esc(r.dispositivo || 'Todos') + '</td><td>' + nf(r.sesiones) + '</td><td>' + nf(r.scroll_prom) + '%</td><td>' + nf(r.tiempo_activo) + ' s</td><td>' + nf(r.rabia_pct, 1) + '%</td><td>' + nf(r.muertos_pct, 1) + '%</td><td>' + nf(r.quickback_pct, 1) + '%</td></tr>').join('') + '</tbody></table></div></div>';
      }
    }

    if (tab === 'datos') h += mkDatos(D);
    m.innerHTML = h; bindSeg(m);
    $$('[data-mgo]', m).forEach(a => a.onclick = e => { e.preventDefault(); F.mtab = a.dataset.mgo; saveF(); render(); });
    if (tab === 'datos') bindDatos(m, D);
    clearInterval(mkRT.t);
    if (tab === 'web' && (D.conectores || {}).ga4_api) { mkRT(); mkRT.t = setInterval(() => { if (view !== 'marketing' || F.mtab !== 'web' || !$('#mrt')) return clearInterval(mkRT.t); if (!document.hidden) mkRT(); }, 60000); }
  }
  // Tiempo real de GA4: usuarios activos en los últimos 30 minutos, se refresca cada minuto mientras la pestaña está abierta.
  function mkRT() {
    api('mkt_realtime').then(r => {
      const el = $('#mrt'); if (!el) return;
      if (!r.ok) { el.innerHTML = '<h3>En este momento</h3><p class="red">' + esc(r.error || 'No se pudo leer GA4') + '</p>'; return; }
      if (r.off) return;
      const mx = Math.max(1, ...r.porMin), W = 600, H = 70, bw = W / 30;
      const bars = r.porMin.slice().reverse().map((v, i) => v ? '<rect x="' + (i * bw + 1) + '" y="' + (H - v / mx * H) + '" width="' + (bw - 2) + '" height="' + (v / mx * H) + '" fill="#0C5EA8"><title>hace ' + (29 - i) + ' min: ' + v + '</title></rect>' : '').join('');
      const lst = a => a.length ? a.map(x => '<li><span>' + esc(x.n) + '</span><small>' + nf(x.v) + '</small></li>').join('') : '<li class="empty">Nadie por ahora</li>';
      el.innerHTML = '<h3>En este momento <small>actualizado ' + fdate(r.t) + '</small></h3>' + kpiH([['Usuarios activos (30 min)', nf(r.activos30)], ['Últimos 5 minutos', nf(r.activos5)]]) +
        '<svg viewBox="0 0 ' + W + ' ' + (H + 4) + '" class="chart" role="img" aria-label="Usuarios por minuto">' + bars + '</svg><div class="legend"><span>Usuarios por minuto, de hace 30 min a ahora</span></div>' +
        '<div class="grid3" style="margin-top:12px"><div><h4>Páginas</h4><ul class="mini">' + lst(r.paginas) + '</ul></div><div><h4>Dispositivo</h4><ul class="mini">' + lst(r.dispositivos) + '</ul></div><div><h4>Eventos</h4><ul class="mini">' + lst(r.eventos) + '</ul></div></div>';
    }).catch(() => {});
  }

  function mkInsights(D, P, ads, L) {
    const out = [], Lm = L.filter(l => META_CH.indexOf(l.canal) > -1);
    const by = {}; Lm.forEach(l => { const k = (l.origen && l.origen.utm_content) || ''; if (k) (by[k] = by[k] || []).push(l); });
    const top = Object.keys(by).sort((a, b) => by[b].length - by[a].length)[0];
    if (top && Lm.length) out.push('El anuncio <b>' + esc(top) + '</b> trajo ' + by[top].length + ' de ' + Lm.length + ' leads de Meta (' + pct(by[top].length, Lm.length) + ').');
    if (ads.length) {
      const g = {}; ads.forEach(r => { (g[r.anuncio || ''] = g[r.anuncio || ''] || []).push(r); });
      const cpl = Object.keys(g).map(k => { const s = mSum(g[k], P, ['gasto']).gasto, n = (by[k] || Lm.filter(l => normTx(l.origen && l.origen.utm_content) === normTx(k))).length; return { k, s, n }; }).filter(x => x.s > 0 && x.n >= 2).sort((a, b) => a.s / a.n - b.s / b.n);
      if (cpl.length > 1) out.push('Menor costo por lead: <b>' + esc(cpl[0].k) + '</b> (' + fCLP(cpl[0].s / cpl[0].n) + '); mayor: <b>' + esc(cpl[cpl.length - 1].k) + '</b> (' + fCLP(cpl[cpl.length - 1].s / cpl[cpl.length - 1].n) + ').');
      const sinLeads = Object.keys(g).map(k => ({ k, s: mSum(g[k], P, ['gasto']).gasto })).filter(x => x.s > 0 && !L.some(l => normTx(l.origen && l.origen.utm_content) === normTx(x.k)));
      if (sinLeads.length) out.push(sinLeads.length + ' anuncio' + (sinLeads.length > 1 ? 's gastaron' : ' gastó') + ' ' + fCLP(sinLeads.reduce((s, x) => s + x.s, 0)) + ' sin leads en el CRM en el período.');
    }
    const top6 = L.filter(l => l.pago === 'contado' && ['0-3', '3-6'].indexOf(l.plazo) > -1);
    if (top6.length) out.push(top6.length + ' leads pagarían al contado y comprarían en 6 meses o menos; ' + top6.filter(l => !reachedE(l, 'visito')).length + ' de ellos aún no visitan.');
    const sinC = L.filter(l => l.etapa === 'nuevo' && !l.primer_contacto && (Date.now() - new Date(l.creado)) > 864e5);
    if (sinC.length) out.push('<span class="red">' + sinC.length + ' leads llevan más de un día sin primer contacto.</span>');
    if (!out.length) out.push('Aún no hay datos suficientes en el período.');
    return out;
  }

  function mkDatos(D) {
    const C = D.conectores || {}, sy = D.sync || {}, ed = can('campanas');
    const last = (tipo, f) => { const r = D[tipo].filter(x => !f || f.indexOf(x.fuente) > -1); return r.length ? r.length + ' filas · ' + fdate(r[r.length - 1].fecha) + ' es el último día' : 'Sin datos'; };
    const st = (on, txt) => '<span class="tag ' + (on ? 'ok' : '') + '">' + txt + '</span>';
    const sync = k => sy[k] ? (sy[k].ok ? 'Última descarga ' + fdate(sy[k].t) + ' (' + sy[k].filas + ' filas)' : '<span class="red">Error ' + fdate(sy[k].t) + ': ' + esc(sy[k].error) + '</span>') : '';
    const fuentes = [
      ['CRM (leads, etapas, visitas, reservas)', st(true, 'Conectado'), S.leads.length + ' leads. Se actualiza solo.'],
      ['Meta Ads (gasto, impresiones, clics, leads)', C.meta_api ? st(true, 'Automático') : sy.adspirer ? st(true, 'Vía Adspirer') : st(false, 'CSV / manual'), last('ads') + (sync('meta_api') || sync('adspirer') ? '<br>' + (sync('meta_api') || sync('adspirer')) : '') + (C.meta_api ? '' : '<br><small>Automático: agregar META_ADS_TOKEN y META_AD_ACCOUNT_ID en Vercel.</small>')],
      ['Google Analytics 4 (visitas, fuentes, conversiones)', C.ga4_api ? st(true, 'Automático') : st(false, 'CSV / manual'), last('web') + (sync('ga4_api') ? '<br>' + sync('ga4_api') : '') + (C.ga4_api ? '' : '<br><small>Automático: agregar GA4_PROPERTY_ID (565820563) y GA4_SA_JSON en Vercel.</small>')],
      ['Microsoft Clarity (comportamiento en el sitio)', C.clarity_api ? st(true, 'Automático') : st(false, 'CSV / manual'), last('clarity') + (sync('clarity_api') ? '<br>' + sync('clarity_api') : '') + (C.clarity_api ? '' : '<br><small>Automático: agregar CLARITY_TOKEN en Vercel.</small>')],
    ];
    const guia = '<details class="mguia"><summary>Cómo conectar Google Analytics y Meta Ads directo (una vez)</summary>' +
      '<h4>Google Analytics 4 (con tiempo real)</h4><ol><li>En <b>console.cloud.google.com</b> crea un proyecto (o usa uno existente) y activa la <b>Google Analytics Data API</b>.</li><li>En «IAM y administración › Cuentas de servicio» crea una cuenta de servicio, entra a ella › <b>Claves › Agregar clave › JSON</b>. Se descarga un archivo .json.</li><li>En <b>Google Analytics › Administrar › Administración de la propiedad › Gestión de acceso</b> agrega el email de la cuenta de servicio (termina en iam.gserviceaccount.com) con rol <b>Lector</b>.</li><li>En Vercel (proyecto del CRM › Settings › Environment Variables) agrega <b>GA4_PROPERTY_ID</b> = 565820563 y <b>GA4_SA_JSON</b> = el contenido completo del .json. Vuelve a publicar.</li></ol>' +
      '<h4>Meta Ads</h4><ol><li>En <b>business.facebook.com › Configuración del negocio › Usuarios del sistema</b> crea un usuario del sistema (administrador) y asígnale la cuenta publicitaria.</li><li>Toca <b>Generar token</b>, elige la app de la inmobiliaria y marca los permisos <b>ads_read</b> y <b>read_insights</b>.</li><li>En Vercel agrega <b>META_ADS_TOKEN</b> = ese token y <b>META_AD_ACCOUNT_ID</b> = el número de la cuenta publicitaria (aparece en el Administrador de anuncios como act_XXXX o en la URL).</li></ol>' +
      '<h4>Microsoft Clarity</h4><ol><li>En clarity.microsoft.com › el proyecto del sitio › <b>Settings › Data Export › Generate new API token</b>.</li><li>En Vercel agrega <b>CLARITY_TOKEN</b> = ese token.</li></ol><p class="hint">Las claves quedan solo en Vercel, nunca en el CRM ni en el navegador. Con ellas, los datos se descargan solos cada día a las 9:00 y el botón «Actualizar ahora» los trae al momento.</p></details>';
    const anyC = C.meta_api || C.ga4_api || C.clarity_api;
    const T = MF[F.mtipo] ? F.mtipo : 'ads', rows = D[T].slice().reverse().slice(0, 80);
    const cols = MF[T].filter(x => x[0] !== 'fecha_fin');
    return '<div class="card"><h3>Fuentes de datos' + (ed && anyC ? ' <button class="btn sm line" id="msync">Actualizar ahora</button>' : '') + '</h3><ul class="mini">' + fuentes.map(f => '<li><span><b>' + f[0] + '</b><br><small style="text-align:left">' + f[2] + '</small></span>' + f[1] + '</li>').join('') + '</ul>' +
      '<p class="hint">Los conectores automáticos se descargan una vez al día (9:00) junto con las automatizaciones; GA4 además se ve en tiempo real en la pestaña Sitio web. Mientras no estén, sube el CSV de cada plataforma o anota los números a mano: cargar de nuevo el mismo día y anuncio reemplaza la fila, no la duplica.</p>' + guia + '</div>' +
      (ed ? '<div class="card" style="margin-top:16px"><h3>Cargar datos</h3><div class="f3"><label>Tipo de dato<select id="mtipo">' + Object.keys(MF).map(k => '<option value="' + k + '"' + (k === T ? ' selected' : '') + '>' + { ads: 'Anuncios (Meta / Google Ads)', web: 'Sitio web (GA4)', clarity: 'Comportamiento (Clarity)' }[k] + '</option>').join('') + '</select></label>' +
        '<label class="file">Archivo CSV<input type="file" id="mfile" accept=".csv,text/csv,.txt,.tsv"></label><label>&nbsp;<span><button class="btn sm line" id="mman" type="button">Anotar a mano</button> <button class="lnk" id="mtpl" type="button">Descargar plantilla</button></span></label></div>' +
        '<p class="hint">' + { ads: 'Meta: Administrador de anuncios › Informes › desglose <b>por día</b> y nivel <b>anuncio</b> › Exportar CSV. Columnas que reconoce: Día, Nombre de la campaña, Nombre del conjunto de anuncios, Nombre del anuncio, Importe gastado (CLP), Impresiones, Alcance, Clics en el enlace, Resultados / Leads.', web: 'GA4: Informes › Adquisición › Adquisición de tráfico, agrega la dimensión «Fecha» y exporta (Compartir › Descargar CSV). También sirve una planilla con Fecha, Fuente, Medio, Sesiones, Usuarios y Conversiones.', clarity: 'Clarity: copia del panel los números del día (sesiones, scroll, clics de rabia y muertos) o usa la plantilla.' }[T] + '</p><div id="mprev"></div></div>' : '') +
      '<div class="card" style="margin-top:16px"><h3>Datos cargados: ' + { ads: 'anuncios', web: 'sitio web', clarity: 'comportamiento' }[T] + ' (' + D[T].length + ')' + (ed && D[T].length ? ' <button class="lnk red" id="mdelall">Borrar todo</button>' : '') + '</h3><div class="tablewrap"><table class="tbl"><thead><tr>' + cols.map(c => '<th>' + c[1] + '</th>').join('') + '<th>Origen</th>' + (ed ? '<th></th>' : '') + '</tr></thead><tbody>' +
      (rows.map(r => '<tr>' + cols.map(c => '<td>' + (c[0] === 'fecha' ? fdate(r.fecha) + (r.fecha_fin && r.fecha_fin !== r.fecha ? ' → ' + fdate(r.fecha_fin) : '') : c[0] === 'gasto' ? fCLP(r.gasto) : typeof r[c[0]] === 'number' ? nf(r[c[0]], Number.isInteger(r[c[0]]) ? 0 : 1) : esc(r[c[0]] || '')) + '</td>').join('') + '<td><small>' + esc({ manual: 'A mano', csv: 'CSV', meta_api: 'Meta (auto)', ga4_api: 'GA4 (auto)', clarity_api: 'Clarity (auto)', adspirer: 'Adspirer', externo: 'Integración' }[r.fuente] || r.fuente) + '</small></td>' + (ed ? '<td><button class="lnk red" data-mdel="' + r.k + '">Quitar</button></td>' : '') + '</tr>').join('') || '<tr><td colspan="' + (cols.length + 2) + '" class="empty">Sin datos cargados</td></tr>') +
      '</tbody></table></div>' + (D[T].length > 80 ? '<p class="hint">Se muestran los 80 más recientes.</p>' : '') + '</div>';
  }

  function bindDatos(m, D) {
    const T = MF[F.mtipo] ? F.mtipo : 'ads';
    const done = (r, msg) => { if (!r.ok) return toast(r.error || 'Error'); S.marketing = Object.assign({}, S.marketing, r.marketing); toast(msg(r), 5000); closeModal(); render(); };
    if ($('#mtipo', m)) $('#mtipo', m).onchange = e => { F.mtipo = e.target.value; saveF(); render(); };
    if ($('#msync', m)) $('#msync', m).onclick = e => { e.target.disabled = true; e.target.textContent = 'Descargando…'; api('mkt_sync', {}).then(r => done(r, r => 'Listo: ' + Object.keys(r.res || {}).map(k => k.replace('_api', '') + (r.res[k].error ? ' con error' : ' ' + r.res[k].cargadas + ' filas')).join(', '))); };
    $$('[data-mdel]', m).forEach(b => b.onclick = () => api('mkt_delete', { tipo: T, keys: [b.dataset.mdel] }).then(r => done(r, () => 'Fila quitada')));
    if ($('#mdelall', m)) $('#mdelall', m).onclick = () => { if (confirm('¿Borrar todos los datos de este tipo? Los conectores automáticos los vuelven a traer en la próxima descarga.')) api('mkt_delete', { tipo: T, todo: true }).then(r => done(r, r => r.n + ' filas borradas')); };
    if ($('#mtpl', m)) $('#mtpl', m).onclick = () => {
      const ej = { ads: [today(), '', 'meta', 'leads Tofu 24 de nov', 'Conjunto 1', 'Rincón escondido', '15000', '12000', '8000', '300', '180', '6'], web: [today(), 'facebook', 'paid', '', '120', '100', '90', '60', '5', '300'], clarity: [today(), '', '110', '95', '2,1', '55', '48', '3,2', '7,5', '4'] }[T];
      const csv = '﻿' + MF[T].map(c => c[0]).join(';') + '\n' + ej.join(';') + '\n';
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'plantilla-' + T + '.csv'; a.click();
    };
    if ($('#mman', m)) $('#mman', m).onclick = () => {
      const d = modal('<h2>Anotar ' + { ads: 'datos de un anuncio', web: 'visitas del sitio', clarity: 'datos de Clarity' }[T] + '</h2><p class="hint">Si anotas el total de varios días, llena «Hasta»: el CRM lo reparte por día al filtrar por período.</p><form id="mmf" class="f2">' +
        MF[T].map(c => '<label>' + c[1] + '<input name="' + c[0] + '"' + (c[0] === 'fecha' ? ' type="date" required value="' + today() + '"' : c[0] === 'fecha_fin' ? ' type="date"' : /^(plataforma|campana|conjunto|anuncio|fuente|medio|dispositivo)$/.test(c[0]) ? (c[0] === 'plataforma' ? ' value="meta"' : '') : ' inputmode="decimal"') + '></label>').join('') +
        '<div class="row" style="grid-column:1/-1"><button class="btn">Guardar</button></div></form>');
      $('#mmf', d).onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); api('mkt_import', { tipo: T, rows: [v], fuente: 'manual' }).then(r => done(r, r => r.cargadas ? 'Guardado' : 'No se guardó: falta la fecha o algún número')); };
    };
    if ($('#mfile', m)) $('#mfile', m).onchange = e => {
      const file = e.target.files[0]; if (!file) return;
      file.text().then(txt => {
        txt = txt.replace(/^﻿/, '').split(/\r?\n/).filter(x => !/^#/.test(x)).join('\n'); // GA4 pone comentarios con #
        const rows = parseCSV(txt); if (rows.length < 2) return ($('#mprev').innerHTML = '<p class="red">No encontré filas.</p>');
        const head = rows[0].map(x => x.trim()), data = rows.slice(1).filter(r => !/^(total|totales|grand total)/i.test((r[0] || '').trim()));
        const map = {}, used = new Set();
        MF[T].forEach(c => { if (c[0] === 'fecha_fin' && map.fecha != null && /^(d[ií]a|day|fecha|date)$/i.test(head[map.fecha])) return; for (const re of (MGUESS[c[0]] || [])) { const i = head.findIndex((x, j) => !used.has(j) && re.test(x)); if (i > -1) { map[c[0]] = i; used.add(i); break; } } });
        const opt = k => '<option value="">—</option>' + head.map((x, i) => '<option value="' + i + '"' + (map[k] === i ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
        $('#mprev').innerHTML = '<p><b>' + data.length + '</b> filas en el archivo. Revisa qué columna corresponde a cada dato:</p><div class="f3">' + MF[T].map(c => '<label>' + c[1] + '<select data-mmap="' + c[0] + '">' + opt(c[0]) + '</select></label>').join('') + '</div>' +
          '<label class="chkl"><input type="checkbox" id="mrep" checked> Reemplazar lo ya cargado en las mismas fechas (evita contar dos veces si subes un informe actualizado)</label>' +
          '<div class="row"><button class="btn" id="mgo">Cargar ' + data.length + ' filas</button></div>';
        $('#mgo').onclick = () => {
          const Mp = {}; $$('[data-mmap]').forEach(s => { if (s.value !== '') Mp[s.dataset.mmap] = +s.value; });
          if (Mp.fecha == null) return toast('Elige la columna de la fecha');
          const out = data.map(r => { const o = {}; Object.keys(Mp).forEach(k => { o[k] = (r[Mp[k]] || '').trim(); });
            if (T === 'web' && Mp.medio == null && / \/ /.test(o.fuente || '')) { const p = o.fuente.split(' / '); o.fuente = p[0]; o.medio = p[1]; }
            if (T === 'ads' && !o.plataforma) o.plataforma = 'meta'; return o; });
          $('#mgo').disabled = true; $('#mgo').textContent = 'Cargando…';
          api('mkt_import', { tipo: T, rows: out, fuente: 'csv', reemplazar: $('#mrep').checked }).then(r => { if (!r.ok) { $('#mgo').disabled = false; $('#mgo').textContent = 'Cargar'; } done(r, r => r.cargadas + ' filas cargadas' + (r.reemplazadas ? ' (reemplazan ' + r.reemplazadas + ' anteriores)' : '') + (r.omitidas ? ', ' + r.omitidas + ' sin fecha o sin números' : '')); });
        };
      });
    };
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
    if (tab === 'cuenta') h += '<div class="card narrow" id="pushCard" style="margin-top:16px"></div>';
    if (tab === 'cuenta' && can('config')) { const A = S.config.autor || AUTOR; h += '<div class="card narrow" style="margin-top:16px"><h3>Firma del CRM</h3><p class="hint">Aparece en la entrada, al pie de cada pantalla y al cerrar sesión, con la invitación a seguirte en Instagram.</p><form id="autf" class="f1"><label>Nombre<input name="nombre" value="' + esc(A.nombre) + '"></label><label>Lema<input name="lema" value="' + esc(A.lema) + '"></label><label>Instagram (usuario, sin @)<input name="instagram" value="' + esc(A.instagram || '') + '" placeholder="tu_usuario"></label><button class="btn sm">Guardar firma</button></form></div>'; }
    if (tab === 'usuarios') h += '<div class="card"><h3>Usuarios <button class="btn sm" id="unew">+ Usuario</button></h3><div class="tablewrap"><table class="tbl"><thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th>WhatsApp</th><th>Estado</th><th>Leads activos</th><th>Último ingreso</th></tr></thead><tbody>' +
      S.users.map(u => '<tr data-user="' + u.id + '"><td><span class="av sm">' + initials(u.nombre) + '</span> ' + esc(u.nombre) + '</td><td>' + esc(u.email) + '</td><td>' + esc(S.roles[u.rol].n) + '</td><td>' + esc(u.telefono || '—') + '</td><td>' + (u.activo ? 'Activo' : '<span class="red">Inactivo</span>') + '</td><td>' + S.leads.filter(l => l.responsable_id === u.id && activo(l)).length + '</td><td>' + fdate(u.ultimo) + '</td></tr>').join('') + '</tbody></table></div></div>' +
      '<div class="card" style="margin-top:16px"><h3>Qué puede hacer cada rol</h3><div class="tablewrap"><table class="tbl perm"><thead><tr><th>Rol</th><th>Ve</th><th>Puede</th></tr></thead><tbody>' + Object.keys(S.roles).map(k => '<tr><td><b>' + S.roles[k].n + '</b></td><td>' + (S.roles[k].p.indexOf('*') > -1 || S.roles[k].p.indexOf('ver_todo') > -1 ? 'Todos los leads' : 'Solo sus leads') + '</td><td>' + esc(S.roles[k].d) + '</td></tr>').join('') + '</tbody></table></div></div>';
    if (tab === 'sitios') h += '<div class="card"><h3>Sitios, precios y disponibilidad</h3><p class="hint">Estos datos alimentan las cotizaciones y el inventario. Al aceptar una cotización el sitio pasa a Reservado, y al marcar el lead como Vendido, a Vendido.</p><div class="tablewrap"><table class="tbl edit" id="stbl"><thead><tr><th>Sitio</th><th>Sector</th><th>Superficie (m²)</th><th>Precio (UF)</th><th>Estado</th><th>Cliente</th></tr></thead><tbody>' +
      S.config.sitios.map((s, i) => '<tr data-i="' + i + '"><td><input name="id" value="' + esc(s.id) + '"></td><td><input name="sector" value="' + esc(s.sector) + '"></td><td><input name="m2" type="number" step="0.01" value="' + s.m2 + '"></td><td><input name="uf" type="number" step="1" value="' + s.uf + '"></td><td><select name="estado">' + Object.keys(SE).map(k => '<option value="' + k + '"' + (k === s.estado ? ' selected' : '') + '>' + SE[k] + '</option>').join('') + '</select></td><td>' + (s.lead_id && byId(s.lead_id) ? '<a data-lead="' + s.lead_id + '">' + esc(byId(s.lead_id).nombre) + '</a>' : '—') + '</td></tr>').join('') + '</tbody></table></div><div class="row"><button class="btn sm" id="ssave">Guardar sitios</button></div></div>';
    if (tab === 'pago') { const P = S.config.pago; const fl = (k, l) => '<label>' + l + '<input type="number" step="any" name="' + k + '" value="' + P[k] + '"></label>'; h += '<div class="card narrow"><h3>Condiciones de pago por defecto</h3><p class="hint">Se copian a cada cotización nueva (el vendedor puede ajustarlas). Siguen siendo una propuesta hasta que la administración las confirme: desmarca «por confirmar» cuando estén validadas.</p><form id="pf" class="f2">' + fl('uf', 'Valor UF ($)') + '<label class="chkl"><input type="checkbox" name="ufAuto"' + (P.ufAuto !== false ? ' checked' : '') + '> UF del día automática (' + esc(fFecha(P.uf_fecha)) + ')</label>' + fl('validez', 'Validez (días)') + fl('reserva', 'Reserva (UF)') + fl('dcto', 'Dcto. contado (%)') + fl('pieHip', 'Pie hipotecario (%)') + fl('tasaHip', 'Tasa hipotecaria (%)') + fl('aniosHip', 'Plazo hipotecario (años)') + fl('pieDir', 'Pie crédito directo (%)') + fl('cuotasDir', 'Cuotas crédito directo') + fl('tasaDir', 'Tasa crédito directo (%)') + fl('dctoMaxVendedor', 'Dcto. máximo sin aprobación (%)') + '<label>Tope de descuento en el cotizador (%)<input type="number" step="any" name="dctoTope" value="' + (P.dctoTope || 10) + '"></label>' + '<label class="chkl"><input type="checkbox" name="borrador"' + (P.borrador ? ' checked' : '') + '> Condiciones por confirmar</label><button class="btn sm">Guardar</button></form></div>'; }
    if (tab === 'campanas') h += '<div class="card"><h3>Campañas <button class="btn sm" id="cnew">+ Campaña</button></h3><p class="hint">Registra cada campaña con su inversión para medir costo por lead, por visita y por venta. Usa en «utm_campaign» el mismo nombre que va en el link de la campaña (…?utm_campaign=<b>verano-2027</b>) o el nombre de la campaña en Meta.</p><div class="tablewrap"><table class="tbl"><thead><tr><th>Campaña</th><th>Canal</th><th>utm_campaign</th><th>Desde</th><th>Hasta</th><th>Inversión</th><th>Leads</th><th>Link para anuncios</th></tr></thead><tbody>' +
      (S.config.campanas.map((c, i) => '<tr data-camp="' + i + '"><td><b>' + esc(c.nombre) + '</b></td><td>' + esc(S.canales[c.canal] || c.canal) + '</td><td>' + esc(c.utm) + '</td><td>' + fdate(c.inicio) + '</td><td>' + fdate(c.fin) + '</td><td>' + fCLP(c.inversion) + '</td><td>' + S.leads.filter(l => campOf(l) && (campOf(l) === c.utm || campOf(l) === c.nombre)).length + '</td><td><code>' + esc((PRY().web ? 'https://' + PRY().web + '/' : location.origin + '/') + '?utm_source=' + (c.canal === 'meta' ? 'facebook' : c.canal) + '&utm_campaign=' + encodeURIComponent(c.utm || c.nombre)) + '</code></td></tr>').join('') || '<tr><td colspan="8" class="empty">Sin campañas registradas</td></tr>') + '</tbody></table></div></div>';
    if (tab === 'asignacion') { const R = S.config.asignacion.roles || []; h += '<div class="card narrow"><h3>Asignación automática</h3><p class="hint">La regla «Lead nuevo» reparte los leads por turno entre los usuarios activos de estos roles:</p><form id="af">' + Object.keys(S.roles).map(k => '<label class="chkl"><input type="checkbox" name="roles" value="' + k + '"' + (R.indexOf(k) > -1 ? ' checked' : '') + '> ' + S.roles[k].n + ' (' + S.users.filter(u => u.rol === k && u.activo).length + ')</label>').join('') + '<button class="btn sm">Guardar</button></form></div>'; }
    if (tab === 'integraciones') h += '<div class="card" style="margin-bottom:16px"><h3>Planilla de Meta → CRM</h3><p>Los leads de los formularios de Meta llegan a la Google Sheet. Este script los pasa al CRM cada 10 minutos, sin duplicar.</p>' +
      '<p>' + (S.planilla_ultimo ? '✅ Último lead recibido desde la planilla: <b>' + fdate(S.planilla_ultimo) + '</b>' : '⚠️ Todavía no llega ningún lead desde la planilla.') + '</p>' +
      '<ol class="ipasos"><li>Toca <b>Copiar script</b> (ya trae la dirección y la clave).</li><li>En la Google Sheet: <b>Extensiones › Apps Script</b>, borra todo, pega y guarda.</li><li>Arriba elige <b>probar</b> y toca <b>Ejecutar</b>: debe decir «Conexión correcta».</li><li>Elige <b>instalar</b> y toca <b>Ejecutar</b>. Autoriza con tu cuenta de Google.</li></ol>' +
      '<p><button class="btn sm" id="plcopy">Copiar script</button> <button class="lnk" id="plnew">Generar clave nueva</button></p><p class="hint">«Generar clave nueva» invalida la anterior: solo úsalo si la clave se compartió por error, y vuelve a pegar el script.</p></div>' +
      '<div class="card" style="margin-bottom:16px"><h3>Formulario del sitio web → CRM</h3>' +
      '<p>' + (S.web_ultimo ? '✅ Último lead recibido desde el sitio: <b>' + fdate(S.web_ultimo) + '</b>' : '⚠️ Todavía no llega ningún lead desde el sitio.') + '</p>' +
      (S.entradas_pendientes == null ? '' : S.entradas_pendientes ? '<p>⚠️ <b>' + S.entradas_pendientes + '</b> lead(s) recibidos que aún no se guardan. Se reintentan solos; también puedes <button class="btn sm" id="entrein">Reintentar ahora</button></p>' : '<p>✅ No hay leads pendientes: todo lo recibido quedó guardado.</p>') +
      '<p class="hint">Cada envío (sitio, planilla de Meta, integraciones) queda registrado en el almacenamiento del CRM antes de procesarse. Si algo falla, se reintenta automáticamente.</p></div>' +
      '<div class="card"><h3>Integraciones</h3>' + integBox() + '<h4>Entradas de leads</h4><ul class="mini"><li><span>Formulario del sitio web</span><small><code>/api/lead</code> · activo</small></li><li><span>Formularios de Meta (Lead Ads)</span><small>Webhook <code>' + location.origin + '/api/hook?a=meta</code> · ' + (S.integraciones.meta_leads ? 'activo' : 'falta META_PAGE_TOKEN y META_VERIFY_TOKEN') + '</small></li><li><span>WhatsApp entrante</span><small>Webhook <code>' + location.origin + '/api/hook?a=wa</code> · ' + (S.integraciones.whatsapp ? 'activo' : 'requiere la API de WhatsApp Business') + '</small></li><li><span>Zapier, Make, portales</span><small><code>POST ' + location.origin + '/api/lead?fuente=externo</code> con cabecera x-api-key · ' + (S.integraciones.ingest ? 'activo' : 'falta INGEST_KEY') + '</small></li><li><span>Importar CSV</span><small>Contactos › Importar CSV · activo</small></li><li><span>Presencial y teléfono</span><small>Botón «+ Lead» · activo</small></li></ul><p class="hint">Los pasos para cada llave están en docs/crm.md del repositorio.</p>' + (S.integraciones.email ? '<button class="btn sm line" id="tmail">Enviarme un correo de prueba</button>' : '') + '</div>';
    m.innerHTML = h; bindSeg(m); pushCard($("#pushCard", m));
    const er = $('#entrein'); if (er) er.onclick = () => { er.disabled = true; api('entradas_reintentar', {}).then(r => { toast(r.ok ? 'Recuperados: ' + r.recuperados + (r.fallan ? ' · siguen fallando: ' + r.fallan : '') : (r.error || 'Error')); if (r.ok) { S.entradas_pendientes = r.pendientes; } er.disabled = false; }); };
    const autf = $('#autf'); if (autf) autf.onsubmit = e => { e.preventDefault(); api('config_save', { key: 'autor', value: Object.fromEntries(new FormData(autf)) }).then(r => { if (r.ok) { S.config = r.config; AUTOR = r.config.autor; firma(); toast('Firma guardada'); } else toast(r.error || 'Error'); }); };
    const pwf = $('#pwf'); if (pwf) pwf.onsubmit = e => { e.preventDefault(); api('my_password', Object.fromEntries(new FormData(pwf))).then(r => { toast(r.ok ? 'Contraseña cambiada' : r.error); if (r.ok) pwf.reset(); }); };
    if ($('#unew')) $('#unew').onclick = () => userModal();
    $$('[data-user]', m).forEach(tr => tr.onclick = () => userModal(S.users.find(u => u.id === tr.dataset.user)));
    if ($('#ssave')) $('#ssave').onclick = () => save('sitios', $$('#stbl tbody tr').map(tr => { const s = S.config.sitios[+tr.dataset.i]; const g = n => $('[name=' + n + ']', tr).value; return Object.assign({}, s, { id: g('id'), sector: g('sector'), m2: +g('m2'), uf: +g('uf'), estado: g('estado') }, g('estado') === 'disponible' ? { lead_id: '' } : {}); }), 'Sitios guardados');
    const pf = $('#pf'); if (pf) pf.onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(pf)); v.borrador = pf.elements.borrador.checked; v.ufAuto = pf.elements.ufAuto.checked; save('pago', v, 'Condiciones guardadas'); };
    if ($('#cnew')) $('#cnew').onclick = () => campModal(-1, save);
    $$('[data-camp]', m).forEach(tr => tr.onclick = () => campModal(+tr.dataset.camp, save));
    const af = $('#af'); if (af) af.onsubmit = e => { e.preventDefault(); save('asignacion', { roles: $$('[name=roles]:checked', af).map(x => x.value) }, 'Asignación guardada'); };
    const plGo = nueva => api('planilla_script', { nueva }).then(r => {
      if (!r.ok) return toast(r.error || 'Error');
      const ok = () => toast(nueva ? 'Clave nueva creada y script copiado: pégalo otra vez en la planilla' : 'Script copiado: pégalo en Extensiones › Apps Script', 5000);
      const show = () => { const d = modal('<h2>Script de la planilla</h2><p class="hint">Selecciona todo el texto, cópialo y pégalo en Extensiones › Apps Script.</p><textarea style="width:100%;height:300px;font:12px monospace" readonly>' + esc(r.script) + '</textarea>', true); const t = $('textarea', d); t.focus(); t.select(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(r.script).then(ok, show); else show();
    });
    if ($('#plcopy')) $('#plcopy').onclick = () => plGo(false);
    if ($('#plnew')) $('#plnew').onclick = () => { if (confirm('¿Crear una clave nueva? El script que ya está en la planilla dejará de funcionar hasta que pegues el nuevo.')) plGo(true); };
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
  function closeLead() { $('#drawer').classList.remove('on'); $('#shade').classList.remove('on'); if (/^#[0-9]{8}-/.test(location.hash)) history.replaceState(null, '', '#/' + view + (view === 'mensajes' && DM.sel ? '/' + encodeURIComponent(DM.sel) : '')); render(); }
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
        (l.dm || []).map(x => '<a class="btn sm line" href="#/mensajes/' + encodeURIComponent(x.key) + '">' + DM_RED[x.red] + '</a>').join('') +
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

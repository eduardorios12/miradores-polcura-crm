// Planilla de leads de Meta (Facebook / Instagram Lead Ads) → CRM de Miradores de Polcura.
// Hecho para la Google Sheet «miradores» (pestaña «Hoja 1»), formulario «leads 24 nov», con estas columnas:
//   id, created_time, ad_id, ad_name, adset_id, adset_name, campaign_id, campaign_name, form_id, form_name, is_organic, platform,
//   las 5 preguntas (Matanzas y Puertecillo, para qué usarías tu sitio, cuándo concretar, cómo financiar, cuándo conocer en terreno),
//   nombre, apellido, correo_electrónico, número_de_teléfono (con «p:»), rut_(chile), provincia, lead_status.
// Las 5 respuestas se mandan tal cual y el CRM las traduce a puntaje (api/_proyecto.js › MAPEO).
// La fila de prueba de Meta («<test lead: dummy data…») no se manda: queda marcada «prueba de Meta».
// La forma fácil: en el CRM, Configuración › Integraciones › «Planilla de Meta» › «Copiar script»: sale con la dirección
// y la clave ya puestas. Se pega en la Google Sheet donde llegan los leads de Meta: Extensiones > Apps Script.
//
// Qué hace: cada 10 minutos lee las filas nuevas, manda cada lead al CRM (POST /api/lead?fuente=externo, canal Meta)
// y marca la fila en la columna «crm» con la fecha, para no mandarla dos veces. Si el lead ya existe en el CRM
// (mismo teléfono o email), el CRM no lo duplica: lo suma a su ficha.
//
// 1. Si copiaste el script desde el CRM, CRM_URL y CLAVE ya vienen listas. Si no, CLAVE = la clave de la planilla del CRM
//    (o INGEST_KEY de Vercel). Guarda (ícono de disquete).
// 2. Elige la función «probar» arriba y toca Ejecutar: el registro dice si la conexión y la clave están bien.
// 3. Elige la función «instalar» y toca Ejecutar. Autoriza con tu cuenta de Google.
//    Eso crea el disparador cada 10 minutos y manda de inmediato las filas que ya están.

var CRM_URL = 'https://miradores-polcura-crm.vercel.app'; // la dirección del CRM en Vercel, sin /crm al final (cámbiala si Vercel te dio otra)
var CLAVE = 'PEGAR_AQUI_INGEST_KEY';              // la misma que INGEST_KEY en Vercel
var HOJA = '';                                    // nombre de la pestaña; vacío = la primera
var DESDE_FILA = 2;                               // primera fila con datos (la 1 son los títulos)

// Columnas que Meta usa para los datos de contacto y de la campaña. Las demás columnas se mandan como «respuestas».
var CONTACTO = ['full_name', 'nombre', 'apellido', 'nombre_completo', 'first_name', 'last_name', 'phone_number', 'phone', 'telefono', 'numero_de_telefono', 'email', 'correo', 'correo_electronico', 'rut_(chile)', 'rut', 'provincia', 'comuna'];
var CAMPANA = ['id', 'created_time', 'ad_id', 'ad_name', 'adset_id', 'adset_name', 'campaign_id', 'campaign_name', 'form_id', 'form_name', 'is_organic', 'platform', 'lead_status', 'crm'];

// Revisa la dirección y la clave sin mandar ningún lead.
function probar() {
  var res = UrlFetchApp.fetch(CRM_URL.replace(/\/+$/, '') + '/api/lead?fuente=externo&probar=1', {
    method: 'post', contentType: 'application/json', payload: '{}', headers: { 'x-api-key': String(CLAVE).trim() }, muteHttpExceptions: true,
  });
  var c = res.getResponseCode();
  Logger.log(c === 200 ? '✅ Conexión correcta: el CRM aceptó la clave. Ahora ejecuta «instalar».'
    : c === 401 ? '❌ La clave no coincide. Vuelve a copiar el script desde el CRM (Configuración › Integraciones › Planilla de Meta).'
    : '❌ El CRM respondió ' + c + '. Revisa CRM_URL: ' + CRM_URL);
}

function instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'enviarNuevos') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('enviarNuevos').timeBased().everyMinutes(10).create();
  enviarNuevos();
}

function enviarNuevos() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return;
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = HOJA ? ss.getSheetByName(HOJA) : ss.getSheets()[0];
    var last = sh.getLastRow(); if (last < DESDE_FILA) return;
    var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (h) { return norm(h); });
    var cCrm = head.indexOf('crm');
    if (cCrm < 0) { cCrm = head.length; sh.getRange(1, cCrm + 1).setValue('crm'); head.push('crm'); }
    var rows = sh.getRange(DESDE_FILA, 1, last - DESDE_FILA + 1, head.length).getValues();
    var enviados = 0, errores = 0;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i]; if (r[cCrm]) continue;
      var f = {}; head.forEach(function (h, j) { if (h) f[h] = r[j] instanceof Date ? r[j].toISOString() : String(r[j] == null ? '' : r[j]).trim(); });
      if (Object.keys(f).some(function (k) { return /^<test lead/i.test(f[k]); }) || /^test@meta\.com$/i.test(f.correo_electronico || f.email || '')) {
        sh.getRange(DESDE_FILA + i, cCrm + 1).setValue('prueba de Meta (no se envía)'); continue;
      }
      var nombre = f.full_name || f.nombre_completo || juntar(f.nombre || f.first_name, f.apellido || f.last_name);
      var tel = (f.phone_number || f.numero_de_telefono || f.phone || f.telefono || '').replace(/^p:/, '');
      var email = (f.email || f.correo_electronico || f.correo || '').replace(/^e:/, '');
      var rut = f['rut_(chile)'] || f.rut || ''; if (/^0[.]?000[.]?000/.test(rut)) rut = '';
      if (!nombre && !tel && !email) continue; // fila vacía
      var resp = {}; Object.keys(f).forEach(function (k) { if (f[k] && CONTACTO.indexOf(k) < 0 && CAMPANA.indexOf(k) < 0) resp[k.replace(/_/g, ' ').slice(0, 60)] = f[k].slice(0, 300); });
      var plat = String(f.platform || '').toLowerCase();
      var lead = {
        nombre: nombre || 'Lead Meta', telefono: tel, email: email, rut: rut, comuna: f.provincia || f.comuna || '', canal: 'meta', campana: f.campaign_name || f.form_name || '',
        respuestas: resp, mensaje: f.form_name ? 'Formulario Meta: ' + f.form_name : '',
        origen: { utm_source: plat === 'ig' ? 'instagram' : 'facebook', utm_medium: 'lead_ads', utm_campaign: f.campaign_name || '', utm_content: f.ad_name || '', utm_term: f.adset_name || '', meta_lead_id: f.id || '' },
      };
      var res = UrlFetchApp.fetch(CRM_URL.replace(/\/+$/, '') + '/api/lead?fuente=externo', {
        method: 'post', contentType: 'application/json', payload: JSON.stringify(lead), headers: { 'x-api-key': String(CLAVE).trim() }, muteHttpExceptions: true,
      });
      var ok = res.getResponseCode() === 200;
      if (res.getResponseCode() === 401) { Logger.log('❌ La clave no coincide: no se mandó nada. Vuelve a copiar el script desde el CRM (Configuración › Integraciones › Planilla de Meta) y ejecuta «probar».'); return; }
      sh.getRange(DESDE_FILA + i, cCrm + 1).setValue(ok ? 'enviado ' + Utilities.formatDate(new Date(), 'America/Santiago', 'yyyy-MM-dd HH:mm') : '');
      if (ok) enviados++; else { errores++; Logger.log('Fila ' + (DESDE_FILA + i) + ': ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 200)); }
      if (errores >= 5) break; // algo está mal (clave o dirección): no insistir
    }
    Logger.log('Enviados al CRM: ' + enviados + (errores ? ' · con error: ' + errores : ''));
  } finally { lock.releaseLock(); }
}

// Une nombre y apellido sin repetir (Meta a veces trae el apellido también en «nombre»).
function juntar(n, a) {
  n = String(n || '').trim(); a = String(a || '').trim();
  if (!a || n.toLowerCase().indexOf(a.toLowerCase()) > -1) return n;
  return (n + ' ' + a).trim();
}

function norm(h) {
  return String(h || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?]/g, '').replace(/\s+/g, '_');
}

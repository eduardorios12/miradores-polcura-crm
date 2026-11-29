// Respaldo opcional de leads del CRM en una planilla (ej. "Leads Polcura (CRM)"): Extensiones > Apps Script.
// Recibe cada lead desde la web (api/lead.js) y lo agrega como fila nueva.
var CLAVE = 'PEGAR_AQUI_LA_CLAVE'; // la misma que GOOGLE_SHEETS_SECRET en Vercel

function doPost(e) {
  var d = JSON.parse(e.postData.contents || '{}');
  if (d.secret !== CLAVE) return ContentService.createTextOutput('no');
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  var cols = ['fecha','nombre','telefono','email','temperatura','puntaje','uso','plazo','pago','presupuesto','visita','conoce_sector','rut','comuna','etapa','utm_source','utm_campaign','utm_content','id'];
  if (sh.getLastRow() === 0) sh.appendRow(cols);
  else cols = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  d.fecha = d.fecha ? new Date(d.fecha) : new Date();
  sh.appendRow(cols.map(function (c) { return d[c] === undefined ? '' : d[c]; }));
  return ContentService.createTextOutput('ok');
}

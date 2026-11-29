// GET /api/brochure: brochure PERSONAL en PDF, armado con las respuestas del formulario.
// MATRIZ: los contactos salen de _proyecto.js, pero los TEXTOS y FOTOS de las páginas son de este proyecto
//   (Miradores de Polcura). En otro proyecto se reescriben (ver docs/matriz.md, paso «Brochure»).
//   ?id=<lead>&k=<firma>  lee el lead del CRM (para links por WhatsApp o correo; la firma evita que otros lo abran).
//   ?n=<nombre>&uso=..&plazo=..&pago=..&presupuesto=..&visita=..&cs=..  sin datos personales guardados.
//   Sin parámetros: brochure genérico del proyecto (es el link «brochure» por defecto).
// Los precios van en UF y en pesos con la UF del día que guarda el CRM. Pesa menos de 1,5 MB.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PDFDocument, rgb, PDFName, PDFString, pushGraphicsState, popGraphicsState, rectangle, clip, endPath } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { LABEL, BASE, clean, qp, brochureKey } from './_lib.js';
import { PROYECTO, PAGO, SITIOS, PROMO } from './_proyecto.js';

const A = path.join(process.cwd(), 'api', '_assets');
const WA = PROYECTO.whatsapp.replace(/\D/g, '');
const hex = h => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
// Colores de la marca: bosque, océano, tierra, bruma, tinta
const C = { dark: hex('#1D2724'), c6: hex('#143A2C'), or: hex('#0C5EA8'), tierra: hex('#B8875A'), grey: hex('#ECE7DB'), txt: hex('#3d4743'), mute: hex('#7a837e'), white: rgb(1, 1, 1), sand: hex('#F2EFE6'), cielo: hex('#7EC8F3') };
const W = 842, H = 595; // A4 apaisado

// ---------- contenido según las respuestas ----------
const pick = (k, v) => (LABEL[k] && Object.prototype.hasOwnProperty.call(LABEL[k], v) ? v : '');
const USO_T = { vivir: 'Tu casa frente al Pacífico', segunda_vivienda: 'Tu lugar para los fines de semana', inversion: 'Una inversión con horizonte' };
const RAZONES = {
  vivir: [
    ['5.000 m² para diseñar', 'Espacio de sobra para proyectar tu casa como la imaginas, con vista al mar y el bosque alrededor.'],
    ['Listo para construir', 'Urbanización subterránea y conexión de agua por sitio, en un condominio privado con rol propio.'],
    ['Naturaleza todos los días', 'Mar, acantilado y bosque en un condominio de bajo impacto ambiental, pensado para cuidar el lugar.'],
  ],
  segunda_vivienda: [
    ['A 2,5 horas de Santiago', 'Unos 165 km para llegar a tu propio horizonte frente al Pacífico, cuando quieras desconectarte.'],
    ['Matanzas y Puertecillo a 15 minutos', 'Kite en Matanzas, surf en Puertecillo y el Valle de Colchagua cerca para los panoramas en familia.'],
    ['Tu espacio, tu ritmo', '5.000 m² con vista al mar para armar el refugio de tus fines de semana y vacaciones.'],
  ],
  inversion: [
    ['Precio en UF', 'El valor del sitio está en UF, una unidad reajustable que protege tu inversión de la inflación.'],
    ['Rol propio', 'Cada sitio tiene su rol propio, dentro de un condominio privado de 60 sitios en su primera etapa.'],
    ['Un lugar con proyección', 'Entre Matanzas y Puertecillo, una costa cada vez más buscada, cerca del Valle de Colchagua.'],
  ],
};
const PAGO_T = {
  contado: 'Al contado con recursos propios puedes reservar tu sitio apenas lo elijas. El precio está en UF y se paga al valor de la UF del día de pago.',
  credito_hipotecario: 'Con pie y crédito hipotecario te orientamos con los antecedentes del sitio que pide el banco; cada sitio tiene rol propio. El banco fija la tasa y el plazo.',
  financiamiento_directo: 'Con el crédito directo de la inmobiliaria pagas un pie de 20% y el saldo en 48 cuotas mensuales iguales en UF.',
  venta_propiedad: 'Si vas a financiar con la venta de otra propiedad, conversemos los plazos para que calcen con tu venta.',
  no_se: 'Te asesoramos sin compromiso: contado, pie con crédito hipotecario o el crédito directo de la inmobiliaria con pie de 20% y 48 cuotas en UF.',
};
const PRES_T = {
  hasta_2500: 'Los sitios parten desde UF 1.970, así que hay alternativas cerca de tu presupuesto.',
  '2500_3500': 'Entre UF 2.500 y 3.500 tienes varias alternativas. El valor de cada sitio depende de su ubicación y su vista.',
  mas_3500: 'Con tu presupuesto puedes elegir con libertad, incluidos los sitios de mayor valor.',
  por_definir: 'Los sitios parten desde UF 1.970. En la visita te mostramos el valor de cada uno para que lo definas con calma.',
};
const PLAZO_T = {
  '0-3': 'Quieres concretar en los próximos 3 meses: lo ideal es visitar pronto, para elegir entre los sitios disponibles hoy.',
  '3-6': 'Piensas concretar en 3 a 6 meses: conocer los sitios ahora te da más alternativas para elegir.',
  '6-12': 'Piensas concretar en 6 a 12 meses: conocer los sitios ahora te da más alternativas para elegir.',
  explorando: 'Estás explorando, y está bien: guarda este documento y ven a conocer el lugar cuando quieras.',
};
const VISITA_T = {
  este_fin_de_semana: 'Te esperamos este fin de semana', proxima_semana: 'Nos vemos la próxima semana', este_mes: 'Te esperamos este mes', videollamada: 'Partimos con una videollamada', whatsapp_primero: 'Conversemos por WhatsApp',
};

function fromQuery(req) {
  return {
    nombre: clean(qp(req, 'n'), 40), uso: pick('uso', qp(req, 'uso')), plazo: pick('plazo', qp(req, 'plazo')), pago: pick('pago', qp(req, 'pago')),
    presupuesto: pick('presupuesto', qp(req, 'presupuesto')), visita: pick('visita', qp(req, 'visita')), conoce_sector: pick('conoce_sector', qp(req, 'cs')), id: '',
  };
}
async function fromCrm(id, k) {
  if (!/^[a-z0-9-]{6,40}$/i.test(id || '') || !k || k.length !== 16 || !crypto.timingSafeEqual(Buffer.from(k), Buffer.from(brochureKey(id)))) return null;
  const { load } = await import('./_db.js');
  const db = await load();
  return { lead: db.leads.find(l => l.id === id) || null, db };
}
// Condiciones e inventario vigentes del CRM (con la UF del día); si la base no responde, los de _proyecto.js.
async function datosCrm(db) {
  try { if (!db) { const { load } = await import('./_db.js'); db = await load(); } return { pago: db.config.pago, sitios: db.config.sitios }; }
  catch { return { pago: PAGO, sitios: SITIOS }; }
}

// ---------- utilidades de dibujo ----------
function wrap(text, font, size, maxW) {
  const out = []; for (const para of String(text).split('\n')) {
    let line = ''; for (const w of para.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (font.widthOfTextAtSize(t, size) > maxW && line) { out.push(line); line = w; } else line = t; }
    out.push(line);
  } return out;
}
function T(p, text, x, y, o) { // devuelve la y siguiente
  const { font, size = 12, color = C.txt, maxW = 400, lh = 1.45, up = false } = o;
  const lines = wrap(up ? String(text).toLocaleUpperCase('es') : text, font, size, maxW);
  lines.forEach((l, i) => p.drawText(l, { x, y: y - size - i * size * lh, size, font, color }));
  return y - size - (lines.length - 1) * size * lh - size * (lh - 1);
}
function cover(p, img, x, y, w, h) { // imagen recortada para cubrir el rectángulo
  const s = Math.max(w / img.width, h / img.height), iw = img.width * s, ih = img.height * s;
  p.pushOperators(pushGraphicsState(), rectangle(x, y, w, h), clip(), endPath());
  p.drawImage(img, { x: x + (w - iw) / 2, y: y + (h - ih) / 2, width: iw, height: ih });
  p.pushOperators(popGraphicsState());
}
const punto = (p, x, y, s, color) => p.drawCircle({ x: x + s / 2, y: y + s / 2, size: s / 2, color });
function link(doc, p, x, y, w, h, uri) {
  const a = doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, y, x + w, y + h], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of(uri) } });
  const ref = doc.context.register(a); const k = PDFName.of('Annots');
  const arr = p.node.lookup(k); if (arr) arr.push(ref); else p.node.set(k, doc.context.obj([ref]));
}
function button(doc, p, F, label, x, y, w, uri, dark) {
  const h = 38; p.drawRectangle({ x, y, width: w, height: h, color: dark ? C.white : C.or });
  const s = 10.5, t = label.toLocaleUpperCase('es'), tw = F.os.widthOfTextAtSize(t, s);
  p.drawText(t, { x: x + (w - tw) / 2, y: y + 14, size: s, font: F.os, color: dark ? C.c6 : C.white });
  link(doc, p, x, y, w, h, uri);
}
function footer(p, F, n, nombre, o = {}) {
  if (!o.noLeft) p.drawText(`${PROYECTO.nombre} · ${PROYECTO.lugar} · ${PROYECTO.whatsapp}`, { x: o.x || 40, y: 22, size: 8, font: F.l4, color: C.mute });
  const r = (nombre ? 'Preparado para ' + nombre + '  ·  ' : '') + n; p.drawText(r, { x: W - 40 - F.l4.widthOfTextAtSize(r, 8), y: 22, size: 8, font: F.l4, color: o.light ? C.white : C.mute });
}
const sep = (p, x, y) => p.drawRectangle({ x, y, width: 120, height: 3, color: C.or });
const nf = (v, d = 0) => Number(v || 0).toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
const millones = v => '$' + nf(v / 1e6, 1) + ' millones';
const fecha = s => (s ? `${s.slice(8, 10)}-${s.slice(5, 7)}-${s.slice(0, 4)}` : '');
function cuota(cap, tasa, n) { const r = Math.pow(1 + tasa / 100, 1 / 12) - 1; if (!n) return 0; return r === 0 ? cap / n : cap * r / (1 - Math.pow(1 + r, -n)); }

// ---------- documento ----------
export async function buildPdf(l, datos) {
  const P = datos.pago, UF = +P.uf || 0;
  const entrada = (datos.sitios || []).filter(s => s.estado === 'disponible').reduce((m, s) => (!m || s.uf < m.uf ? s : m), null);
  const desdeUF = entrada ? entrada.uf : PROMO.uf;
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  // Copia en un Uint8Array propio: en Node 24+ readFileSync puede devolver un Buffer con desplazamiento
  // dentro de un ArrayBuffer compartido, y pdf-lib lee el JPEG desde el inicio ("SOI not found in JPEG").
  const rd = f => new Uint8Array(fs.readFileSync(path.join(A, f)));
  const F = { l3: await doc.embedFont(rd('lato-300.ttf'), { subset: true }), l4: await doc.embedFont(rd('lato-400.ttf'), { subset: true }), os: await doc.embedFont(rd('opensans-400.ttf'), { subset: true }) };
  const I = {}; for (const n of ['hero-costa', 'lugar-costa', 'lugar-acantilado', 'vida-atardecer', 'vida-surf', 'vida-kite', 'vida-casa', 'vida-familia', 'aereo-base', 'tex-mar']) I[n] = await doc.embedJpg(rd(n + '.jpg'));
  const logoW = await doc.embedPng(rd('logo-blanco.png'));
  const nombre = (l.nombre || '').trim().split(/\s+/)[0] || '';
  const Nom = nombre ? nombre.charAt(0).toLocaleUpperCase('es') + nombre.slice(1).toLocaleLowerCase('es') : '';
  const ref = l.id ? l.id.slice(-6).toUpperCase() : '';
  const waTxt = `Hola, soy ${Nom || 'yo'}. Revisé mi brochure de ${PROYECTO.nombre} y quiero agendar la visita.${ref ? ' Ref: ' + ref : ''}`;
  const waUrl = `https://wa.me/${WA}?text=${encodeURIComponent(waTxt)}`;
  const masUrl = PROYECTO.web ? 'https://' + PROYECTO.web : `https://www.instagram.com/${PROYECTO.instagram}/`;
  const ufTxt = UF ? `UF del ${fecha(P.uf_fecha)}: $${nf(UF, 2)}` : '';
  doc.setTitle(Nom ? `${PROYECTO.nombre} · Brochure para ${Nom}` : `${PROYECTO.nombre} · Tu brochure`); doc.setAuthor(PROYECTO.nombre); doc.setSubject('Sitios de 5.000 m² con vista al mar entre Matanzas y Puertecillo');
  let pn = 0; const page = () => { const p = doc.addPage([W, H]); pn++; return p; };
  const logoH = w => w * logoW.height / logoW.width;

  // 1. Portada
  let p = page();
  cover(p, I['hero-costa'], 0, 0, 470, H);
  p.drawRectangle({ x: 470, y: 0, width: W - 470, height: H, color: C.c6 });
  p.drawImage(logoW, { x: 510, y: H - 40 - logoH(120), width: 120, height: logoH(120) });
  let y = H - 60 - logoH(120);
  y = T(p, 'Brochure personal · La Polcura, Navidad', 510, y, { font: F.l4, size: 9.5, color: C.cielo, up: true, maxW: 300 });
  if (Nom) y = T(p, Nom, 510, y - 12, { font: F.l3, size: 42, color: C.white, maxW: 300, lh: 1.05 });
  y = T(p, USO_T[l.uso] || 'Tu propio horizonte frente al Pacífico', 510, y - (Nom ? 6 : 12), { font: F.l3, size: 22, color: C.white, up: true, maxW: 295, lh: 1.1 });
  sep(p, 510, y - 16);
  y = T(p, `Te preparamos este documento con lo que nos contaste: lo que buscas, tus plazos y cómo piensas pagarlo. Así puedes ver cómo calza ${PROYECTO.nombre} contigo.`, 510, y - 28, { font: F.l3, size: 11.5, color: C.grey, maxW: 290 });
  p.drawRectangle({ x: 510, y: 62, width: 292, height: 80, color: C.white });
  p.drawRectangle({ x: 510, y: 62, width: 4, height: 80, color: C.or });
  p.drawText('DESDE', { x: 530, y: 112, size: 9, font: F.l4, color: C.txt });
  p.drawText(`UF ${nf(desdeUF)}`, { x: 572, y: 109, size: 24, font: F.l3, color: C.dark });
  if (UF) p.drawText(`≈ ${millones(desdeUF * UF)} con la UF del día`, { x: 530, y: 88, size: 10.5, font: F.l3, color: C.txt });
  p.drawText('Promoción de lanzamiento · sitios de 5.000 m²', { x: 530, y: 72, size: 9, font: F.l4, color: C.mute });
  p.drawText(`${PROYECTO.whatsapp} · @${PROYECTO.instagram}`, { x: 510, y: 22, size: 8, font: F.l4, color: C.grey });

  // 2. Lo que nos contaste + por qué Polcura para ti
  p = page();
  p.drawRectangle({ x: 0, y: 0, width: 300, height: H, color: C.sand });
  y = T(p, 'Lo que nos contaste', 40, H - 50, { font: F.l3, size: 24, color: C.dark, up: true, maxW: 230 }); sep(p, 40, y - 14);
  const filas = [['Matanzas y Puertecillo', LABEL.conoce_sector[l.conoce_sector]], ['Para qué', LABEL.uso[l.uso]], ['Plazo', LABEL.plazo[l.plazo]], ['Forma de pago', LABEL.pago[l.pago]], ['Presupuesto', LABEL.presupuesto[l.presupuesto]], ['Visita', LABEL.visita[l.visita]]].filter(f => f[1]);
  y -= 40;
  for (const [k, v] of filas) { p.drawText(k.toLocaleUpperCase('es'), { x: 40, y, size: 8.5, font: F.l4, color: C.mute }); y = T(p, v, 40, y - 4, { font: F.l3, size: 15, color: C.dark, maxW: 220, lh: 1.25 }) - 16; }
  if (!filas.length) T(p, 'Cuéntanos en la visita qué buscas y te ayudamos a elegir tu sitio.', 40, y, { font: F.l3, size: 13, maxW: 220 });
  y = T(p, Nom ? `${Nom}, por qué Polcura es para ti` : 'Por qué Polcura es para ti', 340, H - 50, { font: F.l3, size: 24, color: C.dark, up: true, maxW: 460, lh: 1.1 }); sep(p, 340, y - 14);
  y -= 44;
  (RAZONES[l.uso] || RAZONES.vivir).forEach(([t, d], i) => {
    punto(p, 340, y - 30, 30, C.or); const nn = String(i + 1); p.drawText(nn, { x: 355 - F.l4.widthOfTextAtSize(nn, 13) / 2, y: y - 19, size: 13, font: F.l4, color: C.white });
    const y2 = T(p, t, 386, y + 2, { font: F.l4, size: 14, color: C.dark, maxW: 410 });
    y = T(p, d, 386, y2 - 4, { font: F.l3, size: 12, maxW: 410 }) - 22;
  });
  cover(p, l.uso === 'inversion' ? I['aereo-base'] : l.uso === 'segunda_vivienda' ? I['vida-familia'] : I['vida-casa'], 340, 48, 462, Math.max(80, y - 56));
  footer(p, F, pn, Nom);

  // 3. El lugar, según si conoce la zona
  p = page();
  const noConoce = !l.conoce_sector || l.conoce_sector === 'no_conoce';
  cover(p, noConoce ? I['lugar-acantilado'] : I['lugar-costa'], 421, 0, 421, H);
  y = T(p, noConoce ? 'Si todavía no conoces la zona' : l.conoce_sector === 'seguido' ? 'Para quien ya ama esta costa' : 'Ya conoces la zona', 40, H - 50, { font: F.l4, size: 9.5, color: C.or, up: true, maxW: 340 });
  y = T(p, 'Entre Matanzas y Puertecillo', 40, y - 6, { font: F.l3, size: 30, color: C.dark, up: true, maxW: 340, lh: 1.1 }); sep(p, 40, y - 16);
  y = T(p, noConoce
    ? 'Miradores de Polcura está en el sector La Polcura, comuna de Navidad, en la Región de O\'Higgins, a unos 165 km y 2,5 horas de Santiago.'
    : 'Ya sabes lo que es esta costa: el viento de Matanzas, las olas de Puertecillo y los atardeceres sobre el Pacífico. Miradores de Polcura está justo entre los dos.', 40, y - 30, { font: F.l3, size: 13, maxW: 340 });
  y = T(p, 'A 15 minutos de Matanzas, conocido por el kite, y a 15 minutos de Puertecillo, conocido por el surf. Cerca del Valle de Colchagua y sus viñas.', 40, y - 12, { font: F.l3, size: 13, maxW: 340 });
  const gy3 = 140; cover(p, I['vida-kite'], 40, gy3 - 60, 166, 100); cover(p, I['vida-surf'], 214, gy3 - 60, 166, 100);
  p.drawRectangle({ x: 40, y: 40, width: 340, height: 30, color: C.c6 });
  p.drawText('TU PROPIO HORIZONTE FRENTE AL PACÍFICO', { x: 56, y: 51, size: 10, font: F.l4, color: C.white });
  footer(p, F, pn, Nom, { light: true, noLeft: true });

  // 4. Qué incluye tu sitio
  p = page();
  y = T(p, 'Qué incluye tu sitio', 40, H - 50, { font: F.l3, size: 28, color: C.dark, up: true, maxW: 500 }); sep(p, 40, y - 14);
  const inc = [['5.000 m² con vista al mar', 'Un sitio amplio para diseñar tu casa entre el mar, el acantilado y el bosque.'], ['Rol propio', 'Cada sitio tiene su rol propio, dentro de un condominio privado.'], ['Urbanización subterránea', 'Redes bajo tierra para que nada interrumpa el paisaje.'], ['Agua en cada sitio', 'Conexión de agua por sitio para que puedas proyectar tu casa.'], ['Bajo impacto ambiental', 'Un condominio pensado para cuidar la naturaleza del lugar.'], ['Etapa 1: 60 sitios', 'Una comunidad a escala humana, con precio en UF.']];
  inc.forEach(([t, d], i) => { const x = 40 + (i % 2) * 390, yy = y - 44 - Math.floor(i / 2) * 64; punto(p, x, yy - 16, 16, C.or); const y2 = T(p, t, x + 28, yy + 2, { font: F.l4, size: 14, color: C.dark, maxW: 330 }); T(p, d, x + 28, y2 - 3, { font: F.l3, size: 11.5, maxW: 330 }); });
  const gy = 48, gh = y - 44 - 2 * 64 - 70 - gy;
  cover(p, I['aereo-base'], 40, gy, 250, gh); cover(p, I['vida-atardecer'], 296, gy, 250, gh); cover(p, I['tex-mar'], 552, gy, 250, gh);
  footer(p, F, pn, Nom);

  // 5. Cómo hacerlo realidad + próximo paso
  p = page();
  y = T(p, 'Cómo hacerlo realidad', 40, H - 50, { font: F.l3, size: 28, color: C.dark, up: true, maxW: 420 }); sep(p, 40, y - 14); y -= 40;
  let pagoTxt = PAGO_T[l.pago] || PAGO_T.no_se;
  if (UF && (!l.pago || ['financiamiento_directo', 'no_se'].includes(l.pago))) {
    const cap = desdeUF * (1 - P.pieDir / 100), c = cuota(cap, P.tasaDir, P.cuotasDir);
    pagoTxt += ` Ejemplo con el sitio de entrada (UF ${nf(desdeUF)}): pie de UF ${nf(desdeUF * P.pieDir / 100, 0)} y ${P.cuotasDir} cuotas de UF ${nf(c, 2)}, unos $${nf(c * UF)} al mes con la UF de hoy (tasa anual ${nf(P.tasaDir, 2)}%).`;
  }
  const bloques = [[l.pago ? 'Tu forma de pago: ' + LABEL.pago[l.pago] : 'Formas de pago', pagoTxt], [l.presupuesto ? 'Tu presupuesto: ' + LABEL.presupuesto[l.presupuesto] : 'Precios en UF', PRES_T[l.presupuesto] || PRES_T.por_definir], ['Tus plazos', PLAZO_T[l.plazo] || PLAZO_T['3-6']]];
  for (const [t, d] of bloques) { const y2 = T(p, t, 40, y, { font: F.l4, size: 14, color: C.dark, maxW: 400 }); y = T(p, d, 40, y2 - 4, { font: F.l3, size: 12, maxW: 400 }) - 18; }
  if (ufTxt) y = T(p, `${ufTxt}. Los montos en pesos son referenciales: cada pago se hace al valor de la UF del día de pago. Simulación sin seguros ni gastos.`, 40, y, { font: F.l3, size: 9, color: C.mute, maxW: 400 }) - 12;
  if (y - 48 > 80) cover(p, I['vida-atardecer'], 40, 48, 400, y - 52);
  p.drawRectangle({ x: 480, y: 0, width: 362, height: H, color: C.c6 });
  p.drawImage(logoW, { x: 520, y: H - 40 - logoH(100), width: 100, height: logoH(100) });
  y = T(p, 'Tu próximo paso', 520, H - 60 - logoH(100), { font: F.l4, size: 9.5, color: C.cielo, up: true, maxW: 280 });
  y = T(p, VISITA_T[l.visita] || 'Ven a conocer tu sitio', 520, y - 6, { font: F.l3, size: 24, color: C.white, up: true, maxW: 285, lh: 1.1 }); sep(p, 520, y - 14);
  y = T(p, l.visita === 'videollamada' || l.visita === 'whatsapp_primero'
    ? 'Te escribimos por WhatsApp con la información que necesites y, cuando puedas, recorres el proyecto en persona.'
    : 'Te escribiremos por WhatsApp para coordinar el día y la hora. La visita ideal es un fin de semana, al atardecer, con paso por el mirador.', 520, y - 28, { font: F.l3, size: 12, color: C.grey, maxW: 285 });
  button(doc, p, F, 'Agendar por WhatsApp', 520, y - 62, 282, waUrl);
  button(doc, p, F, PROYECTO.web ? 'Ver el sitio web' : 'Ver Instagram', 520, y - 110, 282, masUrl, true);
  p.drawText(`${PROYECTO.whatsapp} · @${PROYECTO.instagram}`, { x: 520, y: 60, size: 10, font: F.l3, color: C.white });
  if (ref) p.drawText('Ref. ' + ref, { x: 520, y: 44, size: 9, font: F.l4, color: C.grey });
  p.drawText(`${PROYECTO.nombre} · ${PROYECTO.lugar}`, { x: 40, y: 22, size: 8, font: F.l4, color: C.mute });
  return doc.save({ useObjectStreams: true });
}

export default async function handler(req, res) {
  try {
    const id = qp(req, 'id');
    // Brochure oficial en PDF: se entrega el mismo archivo a todos (el link personal queda registrado en el log).
    if (PROYECTO.brochurePdf && !qp(req, 'personal')) {
      res.statusCode = 302; res.setHeader('Location', PROYECTO.brochurePdf); res.setHeader('Cache-Control', 'no-store');
      console.log('BROCHURE', id ? 'crm ' + id : 'web', 'oficial'); return res.end();
    }
    let l, db;
    if (id) { const r = await fromCrm(id, qp(req, 'k')); if (!r || !r.lead) { res.statusCode = 302; res.setHeader('Location', '/api/brochure'); return res.end(); } l = r.lead; db = r.db; }
    else l = fromQuery(req);
    const pdf = await buildPdf(l, await datosCrm(db));
    const nom = ((l.nombre || '').trim().split(/\s+/)[0] || '').normalize('NFD').replace(/[^\w-]/g, '');
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${qp(req, 'ver') ? 'inline' : 'attachment'}; filename="${PROYECTO.archivo}-${nom || 'brochure'}.pdf"`);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.end(Buffer.from(pdf));
    console.log('BROCHURE', id ? 'crm ' + id : 'web', l.uso || '-', l.pago || '-');
  } catch (e) {
    console.error('BROCHURE_ERROR', e.message);
    res.statusCode = 500; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.end('No se pudo generar el brochure. Escríbenos por WhatsApp al ' + PROYECTO.whatsapp);
  }
}

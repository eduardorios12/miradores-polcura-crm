// ═══════════════════════════════════════════════════════════════════════════════════════════
//  _proyecto.js · TODO lo propio de este proyecto inmobiliario vive aquí (la "matriz").
//  Proyecto: MIRADORES DE POLCURA (La Polcura, Navidad, Región de O'Higgins).
//  Para usar el CRM en otro proyecto se cambia ESTE archivo, más los archivos de marca de la
//  lista en docs/matriz.md (logo, íconos, colores, brochure). El resto del CRM es igual.
//  Lo marcado «POR CONFIRMAR» viene del contexto del proyecto pero no está validado por la gerencia.
// ═══════════════════════════════════════════════════════════════════════════════════════════

// ---------- 1. Datos del proyecto ----------
export const PROYECTO = {
  nombre: 'Miradores de Polcura',       // nombre completo (correos, PDF, títulos)
  corto: 'Polcura',                     // nombre corto (avisos, asuntos, ícono)
  archivo: 'Miradores-de-Polcura',      // prefijo para nombres de archivo (sin espacios ni tildes)
  prefijoCot: 'MP',                     // prefijo del número de cotización (MP-2026-001)
  lugar: 'La Polcura, Navidad, Región de O\'Higgins',
  url: 'https://miradores-polcura-crm.vercel.app', // dirección del CRM en Vercel (PUBLIC_URL la reemplaza)
  brochure: '/api/brochure',            // link del brochure (genérico o personal con ?id=&k=)
  brochurePdf: '/brochure/Brochure-Miradores-de-Polcura.pdf', // brochure oficial: /api/brochure lo entrega a todos. Vacío = brochure armado por el CRM (?personal=1 lo fuerza)
  email: 'contacto@miradoresdepolcura.com', // POR CONFIRMAR (propuesto)
  whatsapp: '+56 9 8195 7570',          // WhatsApp comercial (confirmado por el usuario el 17-12-2026)
  whatsappAnterior: ['+56 9 7878 6861'], // números viejos: al arrancar se cambian por el actual en la configuración, usuarios, plantillas y cotizaciones guardadas
  ejecutivo: 'Nicolás Mendoza',         // firma las cotizaciones
  dueno: 'Eduardo',                     // de quién vienen los consejos del asistente
  autor: { nombre: 'Eduardo Ríos', lema: 'Sistema de crecimiento inmobiliario', instagram: 'eduardo_rios_pro' },
  instagram: 'miradorespolcura',
  // Pestaña «Mensajes»: id en Zernio de cada cuenta de ESTE proyecto (las demás cuentas de Zernio se ignoran) y comienzo del
  // saludo automático de Meta, para no contarlo como una respuesta del equipo.
  mensajeria: {
    cuentas: { instagram: '6b37d73567905c30522972c5', facebook: '6b37d670e1cb75610b25b358' },
    respuestasAutomaticas: ['¡Hola! Gracias por ponerte en contacto con nosotros. Recibimos tu mensaje'],
    desdeUf: 1970, // precio «desde» que dicen las respuestas automáticas (el de la publicidad)
  },
  web: '',                              // dominio del sitio .cl · POR CONFIRMAR (ej. miradoresdepolcura.cl)
  plantillaWhatsApp: 'brochure_polcura', // plantilla aprobada en Meta para enviar el brochure (WHATSAPP_TEMPLATE la reemplaza)
  sala: 'Visita en terreno: Miradores de Polcura, sector La Polcura, Navidad (entre Matanzas y Puertecillo)',
  mapa: 'https://www.google.com/maps/dir/?api=1&destination=-34.038994,-71.922363',
};

// ---------- 2. Lo que ve la pantalla del CRM (se manda al navegador al entrar) ----------
export const PANTALLA = {
  nombre: PROYECTO.nombre, corto: PROYECTO.corto, dueno: PROYECTO.dueno, sala: PROYECTO.sala, mapa: PROYECTO.mapa,
  logo: '/img/general/logo-white.png',
  brochure: PROYECTO.brochure, web: PROYECTO.web, instagram: PROYECTO.instagram,
  // Preguntas extra del formulario (fuera de uso, plazo, pago, presupuesto y visita): clave → título en la ficha del lead
  preguntas: { conoce_sector: '¿Conoce Matanzas y Puertecillo?' },
  // Resumen del manual de ventas que ven el dueño y jefatura en «Asistente»
  manual: [
    ['Datos de contacto', 'El asistente lee primero el nombre, teléfono y email de cada cliente en Contactos y da la pauta con ellos: "Llama a Claudia al +56 9 …". Si falta el teléfono propone email, y avisa qué dato falta.'],
    ['El nombre', 'Cada lead llega con el nombre que escribió en el formulario. El asistente lo saluda siempre por su primer nombre en mensajes, guiones y en la pauta.'],
    ['Regla de oro', 'Atención rápida y efectiva. Lo primero es lograr un contacto telefónico, el mismo día.'],
    ['Día 0', 'WhatsApp + llamada: "¿Te llamo hoy? ¿Conoces Matanzas y Puertecillo? Tenemos una promoción de lanzamiento desde UF 2.175". Elevar valor: tu propio horizonte frente al Pacífico.'],
    ['Día 1 y día 4', 'Si no contestó: otra vez WhatsApp (mensaje distinto) + llamada el día 1. Último intento el día 4 y luego seguimiento suave cada 7 días.'],
    ['Al contestar', 'Brochure por WhatsApp + cotización con el financiamiento que pidió (contado, hipotecario o pie 20% + 48 cuotas). Un día libre y al siguiente: "gracias por interesarte, estoy gestionando tus preguntas".'],
    ['Precios en UF', 'Cada precio va en UF y en pesos con la UF del día (el CRM la actualiza sola). Las cuotas se pagan en pesos a la UF de cada vencimiento.'],
    ['Llamada agendada', 'Créala como tarea "Llamar" con fecha y hora. El día antes queda listo el recordatorio por WhatsApp.'],
    ['Visita', 'Fin de semana, ideal al atardecer, con paso por el mirador. Al agendar: confirmar lugar y hora. 3 días antes: recordatorio. 1 día antes: pedir confirmación. El día: "voy saliendo, te llamo en 5 minutos".'],
    ['Después de la visita', 'Qué sitio le gustó, manejar objeciones (agua y luz, reglamento, distancia, documentación) y ofrecer la reserva de inmediato.'],
    ['Reserva', 'Comprobante de reserva. Dura 1 mes: en ese mes escritura, pie y promesa o escrituración.'],
    ['Fidelización', 'Pedir un referido: si su amigo cierra, un beneficio para avanzar con su proyecto (lo define la gerencia).'],
    ['Disciplina', 'Cada tarea cumplida se marca como hecha con una nota. Lo no marcado pasa a mañana y le llega al dueño.'],
  ],
};

// ---------- 3. Calificación del lead (puntaje 0–100) y etiquetas de las respuestas del formulario ----------
// Las claves son las del formulario del sitio y las que salen de las 5 preguntas del formulario de Meta «leads 24 nov».
// Caliente ≥ 70 · Tibio 45–69 · Frío < 45.  PUNTAJE: PROPUESTA, por validar con la gerencia.
export const CAL = ['uso', 'plazo', 'pago', 'presupuesto', 'visita', 'conoce_sector'];
export const PTS = {
  plazo: { '0-3': 35, '3-6': 25, '6-12': 12, explorando: 0 },
  pago: { contado: 30, credito_hipotecario: 22, financiamiento_directo: 22, venta_propiedad: 15, no_se: 6 },
  visita: { este_fin_de_semana: 20, proxima_semana: 18, este_mes: 12, videollamada: 6, whatsapp_primero: 4 },
  presupuesto: { mas_3500: 10, '2500_3500': 8, hasta_2500: 6, por_definir: 2 }, // solo formulario del sitio o carga manual
};
export const BONO = { conoce_sector: { seguido: 10, visitado: 6, no_conoce: 3 } };
export const LABEL = {
  uso: { vivir: 'Vivir', segunda_vivienda: 'Fines de semana y vacaciones', inversion: 'Inversión o plusvalía' },
  plazo: { '0-3': 'Próximos 3 meses', '3-6': '3 a 6 meses', '6-12': '6 a 12 meses', explorando: 'Solo mirando' },
  pago: { contado: 'Contado (recursos propios)', credito_hipotecario: 'Pie + crédito hipotecario', financiamiento_directo: 'Pie 20% + 48 cuotas (crédito directo)', venta_propiedad: 'Venta de otra propiedad', no_se: 'Aún no lo sabe' },
  presupuesto: { hasta_2500: 'Hasta UF 2.500', '2500_3500': 'UF 2.500 a 3.500', mas_3500: 'Más de UF 3.500', por_definir: 'Por definir' },
  visita: { este_fin_de_semana: 'Este fin de semana o el próximo', proxima_semana: 'Próxima semana', este_mes: 'Durante el próximo mes', videollamada: 'Videollamada', whatsapp_primero: 'Primero info por WhatsApp' },
  conoce_sector: { seguido: 'Sí, va seguido', visitado: 'Lo ha visitado', no_conoce: 'No lo conoce, le interesa' },
};

// Respuestas de texto libre (formulario de Meta vía Google Sheet o webhook) → claves de arriba, para que sumen puntaje.
// Cada regla: la pregunta (regex sobre el título de la columna) y las respuestas posibles (regex → clave).
// El texto llega normalizado: minúsculas, sin tildes, sin "_" ni viñetas.
export const MAPEO = [
  { k: 'conoce_sector', p: /matanzas|puertecillo|conoces el sector/, r: [[/seguido/, 'seguido'], [/visitado|alguna vez/, 'visitado'], [/no lo conozco|no conozco/, 'no_conoce']] },
  { k: 'uso', p: /para que usarias|usarias tu sitio|para que/, r: [[/vivir/, 'vivir'], [/fines de semana|vacaciones|segunda/, 'segunda_vivienda'], [/inversion|plusvalia/, 'inversion']] },
  { k: 'plazo', p: /concretar|cuando .*compra/, r: [[/proximos 3|3 meses$|0 a 3/, '0-3'], [/3 y 6|3 a 6/, '3-6'], [/6 y 12|6 a 12/, '6-12'], [/mirando|explorando/, 'explorando']] },
  { k: 'pago', p: /financiar|como pagar|forma de pago/, r: [[/contado|recursos propios/, 'contado'], [/hipotecario/, 'credito_hipotecario'], [/directo|inmobiliaria|cuotas/, 'financiamiento_directo'], [/venta de/, 'venta_propiedad'], [/no lo se|aun no/, 'no_se']] },
  { k: 'visita', p: /conocer el proyecto|en terreno|visitar/, r: [[/fin de semana/, 'este_fin_de_semana'], [/proxima semana/, 'proxima_semana'], [/proximo mes|este mes/, 'este_mes'], [/videollamada/, 'videollamada'], [/whatsapp|informacion/, 'whatsapp_primero']] },
];
const normTxt = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[_•¿?]/g, ' ').replace(/\s+/g, ' ').trim();
// Devuelve { claves: {uso: 'vivir', ...}, resto: {pregunta: respuesta no reconocida} }
export function mapearRespuestas(resp) {
  const claves = {}, resto = {};
  Object.entries(resp || {}).forEach(([q, a]) => {
    const nq = normTxt(q), na = normTxt(a);
    const regla = MAPEO.find(m => !claves[m.k] && m.p.test(nq));
    const hit = regla && regla.r.find(([re]) => re.test(na));
    if (hit) claves[regla.k] = hit[1]; else resto[q] = a;
  });
  return { claves, resto };
}

export const MOTIVOS = ['Precio', 'Financiamiento', 'Distancia (2,5 h de Santiago)', 'Agua y luz / factibilidad', 'Reglamento o documentación', 'Compró en otro proyecto', 'No responde', 'Solo cotizaba', 'Otro'];

// ---------- 4. Inventario, condiciones de pago y plantillas iniciales ----------
// Se usan solo al crear la base del CRM la primera vez. Después se editan en Configuración dentro del CRM.
// Lista de precios finales del 13-12-2026 (38 sitios con precio, incremento de UF 205 incluido, sitio 30 en UF 2.175). Superficie: 5.000 m² aprox. cada uno (la lista no trae m²).
// Los sitios 9 y 42 traen precio en la lista, pero siguen reservado y vendido hasta que la inmobiliaria confirme que se liberan.
// Vendidos: precio de venta convertido a UF. «En proceso» (promesa) queda como reservado. Sin plano con ubicación por sitio todavía.
const LISTA = [
  ['1', 0, 'bloqueado'], ['2', 0, 'bloqueado'], ['3', 0, 'bloqueado'], ['4', 4759, 'vendido'], ['5', 4029, 'vendido'],
  ['6', 4055, 'disponible'], ['7', 0, 'bloqueado'], ['8', 3657, 'vendido'], ['9', 7205, 'reservado'], ['10', 0, 'vendido'],
  ['11', 7205, 'disponible'], ['12', 7205, 'disponible'], ['13', 5455, 'disponible'], ['14', 3924, 'vendido'], ['15', 3705, 'disponible'],
  ['16', 3355, 'disponible'], ['17', 3355, 'disponible'], ['18', 2935, 'disponible'], ['19', 2935, 'disponible'], ['20', 2935, 'disponible'],
  ['21', 3061, 'vendido'], ['22', 3000, 'vendido'], ['23', 1901, 'vendido'], ['24', 2298, 'disponible'], ['25', 2298, 'disponible'],
  ['26', 2298, 'disponible'], ['27', 2298, 'disponible'], ['28', 2298, 'disponible'], ['29', 2298, 'disponible'], ['30', 2175, 'disponible'],
  ['31', 3635, 'disponible'], ['32', 3635, 'disponible'], ['33', 3635, 'disponible'], ['34', 3635, 'disponible'], ['35', 3985, 'disponible'],
  ['36', 3985, 'disponible'], ['37', 4055, 'disponible'], ['38', 4130, 'vendido'], ['39', 2995, 'vendido'], ['40', 2530, 'vendido'],
  ['41', 3635, 'disponible'], ['42', 3955, 'vendido'], ['43', 3635, 'disponible'], ['44', 5284, 'vendido'], ['45', 4055, 'disponible'],
  ['46', 3355, 'disponible'], ['47', 3635, 'disponible'], ['48', 2935, 'disponible'], ['49', 3250, 'vendido'], ['50', 3430, 'reservado'],
  ['51', 4018, 'vendido'], ['52', 4335, 'disponible'], ['53', 2438, 'vendido'], ['54', 2935, 'disponible'], ['55', 2419, 'vendido'],
  ['56', 2298, 'disponible'], ['57', 2527, 'vendido'], ['58', 2298, 'disponible'], ['59', 2298, 'disponible'], ['60', 2655, 'disponible'],
];
const tramo = uf => (!uf ? 'No vendible' : uf <= 2935 ? 'Entrada' : uf < 5000 ? 'Medio' : 'Premium');
export const SITIOS = LISTA.map(([id, uf, estado]) => ({ id, sector: tramo(uf), m2: 5000, uf, plano: '', x: 50, y: 50, estado }));

// Condiciones de pago (crédito directo según «Credito_UF_48_cuotas.xlsx»: pie 20%, 48 cuotas niveladas en UF,
// tasa anual efectiva 3,33% = 50% de la tasa máxima de referencia 6,66%).
// uf: valor de referencia; el CRM lo actualiza solo con la UF del día (ufAuto). reserva en UF ≈ $250.000 · POR CONFIRMAR.
// dcto contado: POR CONFIRMAR (0 hasta que la gerencia lo defina). dctoTope: hasta dónde llegan los deslizadores de descuento del cotizador (PROPUESTA 10%). Hipotecario: referencial, lo fija el banco.
export const PAGO = { uf: 41343.55, uf_fecha: '2026-11-16', ufAuto: true, validez: 15, reserva: 6, dcto: 0, pieHip: 20, tasaHip: 4.5, aniosHip: 20, pieDir: 20, cuotasDir: 48, tasaDir: 3.33, borrador: true, dctoMaxVendedor: 0, dctoTope: 10 };
export const PROMO = { uf: 2175, sitio: '30' }; // precio de entrada
// Cambio de lista: al subir "version", el CRM pasa una sola vez los precios de LISTA a los sitios ya guardados (ver _db.js).
// "sitios" son los que traen precio en la lista. "vendidos" son los que la lista da por vendidos. Los demás estados no se tocan.
// "desdeAnterior" es el precio «desde» que se reemplaza por PROMO.uf en las plantillas guardadas.
export const LISTA_PRECIOS = {
  version: '2026-12-13', desdeAnterior: 1970,
  sitios: ['6', '9', '11', '12', '13', '15', '16', '17', '18', '19', '20', '24', '25', '26', '27', '28', '29', '30', '31', '32', '33', '34', '35', '36', '37', '41', '42', '43', '45', '46', '47', '48', '52', '54', '56', '58', '59', '60'],
  vendidos: ['4', '5', '8', '10', '14', '21', '22', '23', '38', '39', '40', '44', '49', '51', '53', '55', '57'],
};

const LUGAR = 'sector La Polcura, entre Matanzas y Puertecillo';
export const PLANTILLAS = [
  { id: 'wa_bienvenida', canal: 'whatsapp', nombre: 'Primer contacto', texto: 'Hola {{nombre}}, te saluda {{vendedor}} de Miradores de Polcura. Recibimos tu interés en nuestros sitios de 5.000 m² con vista al mar, entre Matanzas y Puertecillo. Te dejo la información: {{brochure}} ¿Qué día te acomoda venir a conocerlos?', sinBrochure: 'Hola {{nombre}}, te saluda {{vendedor}} de Miradores de Polcura. Recibimos tu interés en nuestros sitios de 5.000 m² con vista al mar, entre Matanzas y Puertecillo. ¿Qué día te acomoda venir a conocerlos?' },
  { id: 'wa_confirmar', canal: 'whatsapp', nombre: 'Confirmar visita', texto: `Hola {{nombre}}, te confirmo tu visita a Miradores de Polcura el {{fecha_visita}} a las {{hora_visita}}. Nos juntamos en el proyecto, ${LUGAR}. Ubicación: {{mapa}}` },
  { id: 'wa_recordatorio', canal: 'whatsapp', nombre: 'Recordatorio de visita', texto: 'Hola {{nombre}}, te recuerdo que mañana nos vemos en Miradores de Polcura a las {{hora_visita}}. Cualquier cosa me escribes por aquí. ¡Nos vemos! Ubicación: {{mapa}}' },
  { id: 'wa_seguimiento', canal: 'whatsapp', nombre: 'Seguimiento', texto: 'Hola {{nombre}}, ¿cómo estás? Quería saber si pudiste revisar la información de Miradores de Polcura. Tenemos una promoción de lanzamiento desde UF 2.175 y me encantaría mostrarte los sitios. ¿Te acomoda agendar una visita?' },
  { id: 'wa_postvisita', canal: 'whatsapp', nombre: 'Después de la visita', texto: 'Hola {{nombre}}, gracias por visitarnos en Miradores de Polcura. ¿Qué te pareció? Si quieres, te preparo la cotización del sitio que más te gustó con las alternativas de pago.' },
  { id: 'wa_cotizacion', canal: 'whatsapp', nombre: 'Enviar cotización', texto: 'Hola {{nombre}}, te envío la cotización del sitio {{sitio}} de Miradores de Polcura, en UF y en pesos con la UF del día: {{link_cotizacion}} Quedo atento a tus preguntas.' },
  { id: 'wa_seg_cotizacion', canal: 'whatsapp', nombre: 'Seguimiento de cotización', texto: 'Hola {{nombre}}, ¿pudiste revisar la cotización del sitio {{sitio}}? Si te sirve, conversamos las alternativas de pago (contado, hipotecario o pie 20% + 48 cuotas) o te muestro otro sitio. {{link_cotizacion}}' },
  { id: 'wa_reactivar', canal: 'whatsapp', nombre: 'Reactivar', texto: 'Hola {{nombre}}, soy {{vendedor}} de Miradores de Polcura. Hace un tiempo conversamos sobre los sitios con vista al mar entre Matanzas y Puertecillo. Tenemos novedades y quería saber si sigues buscando tu lugar.' },
  { id: 'em_bienvenida', canal: 'email', nombre: 'Bienvenida con brochure', asunto: '{{nombre}}, tu información de Miradores de Polcura', texto: 'Hola {{nombre}}:\n\nGracias por tu interés en Miradores de Polcura, sitios de 5.000 m² con vista al mar entre Matanzas y Puertecillo, a 2,5 horas de Santiago. Aquí tienes la información con los sitios, la promoción de lanzamiento y las alternativas de pago:\n{{brochure}}\n\nLa mejor forma de conocer el proyecto es caminarlo, ojalá al atardecer. ¿Qué día te acomoda visitarnos? Respóndeme este correo o escríbeme por WhatsApp al {{vendedor_tel}}.\n\nUn saludo,\n{{vendedor}}\nMiradores de Polcura' },
  { id: 'em_cotizacion', canal: 'email', nombre: 'Cotización', asunto: 'Cotización sitio {{sitio}} · Miradores de Polcura', texto: 'Hola {{nombre}}:\n\nTe envío la cotización del sitio {{sitio}}, en UF y en pesos con la UF del día. Puedes verla e imprimirla aquí:\n{{link_cotizacion}}\n\nQuedo atento a tus preguntas.\n\n{{vendedor}}\nMiradores de Polcura · {{vendedor_tel}}' },
  { id: 'em_seguimiento', canal: 'email', nombre: 'Seguimiento', asunto: '¿Conversamos, {{nombre}}?', texto: 'Hola {{nombre}}:\n\nQuería saber si pudiste revisar la información de Miradores de Polcura. Tenemos una promoción de lanzamiento desde UF 2.175 y me encantaría mostrarte los sitios en persona.\n\n{{vendedor}}\nMiradores de Polcura · {{vendedor_tel}}' },
];
// Plantillas de la cadencia del manual (ids pb_*). Las reglas que las usan están en _db.js (PB_AUTOS) y son iguales para todo proyecto.
export const OFERTA = 'tenemos una promoción de lanzamiento: sitios de 5.000 m² con vista al mar desde UF 2.175';
export const PB_PLANTILLAS = [
  { id: 'pb_hola', canal: 'whatsapp', nombre: 'Día 0: primer contacto', texto: `Hola {{nombre}}, soy {{vendedor}} de Miradores de Polcura, entre Matanzas y Puertecillo. Estoy aquí para darte toda la información. ¿Te acomoda que te llame hoy? Te cuento que ${OFERTA}.` },
  { id: 'pb_dia1', canal: 'whatsapp', nombre: 'Día 1: segundo intento', texto: 'Hola {{nombre}}, ayer intenté ubicarte. Miradores de Polcura no es una parcela más: son 5.000 m² con vista al mar, rol propio y urbanización subterránea, en un condominio de bajo impacto entre el mar, el acantilado y el bosque. ¿A qué hora te puedo llamar? Son 5 minutos.' },
  { id: 'pb_dia4', canal: 'whatsapp', nombre: 'Día 4: último intento', texto: 'Hola {{nombre}}, te escribo por última vez para no molestarte. Si todavía buscas tu propio horizonte frente al Pacífico, me encantaría mostrarte Miradores de Polcura. Te dejo la información: {{brochure}} Cuando quieras, me escribes por aquí y te llamo.', sinBrochure: 'Hola {{nombre}}, te escribo por última vez para no molestarte. Si todavía buscas tu propio horizonte frente al Pacífico, me encantaría mostrarte Miradores de Polcura. Cuando quieras, me escribes por aquí y te llamo.' },
  { id: 'pb_brochure', canal: 'whatsapp', nombre: 'Brochure y cotización', texto: 'Gracias por la conversación, {{nombre}}. Te dejo la información de Miradores de Polcura: {{brochure}} Te preparo la cotización con la forma de pago que me comentaste, en UF y en pesos, y te la envío por aquí.', sinBrochure: 'Gracias por la conversación, {{nombre}}. Te preparo la cotización con la forma de pago que me comentaste, en UF y en pesos, y te la envío por aquí.', grupo: 'gracias' },
  { id: 'pb_gracias', canal: 'whatsapp', nombre: 'Día libre +1: gracias', texto: 'Hola {{nombre}}, gracias por interesarte en Miradores de Polcura. Te cuento que estoy gestionando todas tus preguntas y te respondo apenas tenga todo. Nos vamos a ver pronto en el proyecto. ¿Qué fin de semana te acomoda venir a conocerlo?' },
  { id: 'pb_rec_llamada', canal: 'whatsapp', nombre: 'Día antes de la llamada', texto: 'Hola {{nombre}}, acuérdate que mañana {{hora_llamada}} te llamo para que sigamos conversando de tu sitio en Miradores de Polcura. ¡Hablamos!' },
  { id: 'pb_vis3', canal: 'whatsapp', nombre: 'Visita: 3 días antes', texto: `Hola {{nombre}}, te recuerdo que en 3 días, el {{fecha_visita}} a las {{hora_visita}}, tienes tu visita a Miradores de Polcura. Nos juntamos en el proyecto, ${LUGAR}: {{mapa}} Desde Santiago son unas 2,5 horas. El día antes te pido que me confirmes por aquí.` },
  { id: 'pb_vis1', canal: 'whatsapp', nombre: 'Visita: confirmar el día antes', texto: 'Hola {{nombre}}, mañana a las {{hora_visita}} nos vemos en Miradores de Polcura. ¿Me confirmas por aquí que sigue en pie? Ubicación: {{mapa}}' },
  { id: 'pb_vis0', canal: 'whatsapp', nombre: 'Visita: voy saliendo', texto: 'Hola {{nombre}}, voy saliendo al proyecto. Acuérdate que tenemos visita a las {{hora_visita}}. Te llamo en 5 minutos más.' },
  { id: 'pb_postvisita', canal: 'whatsapp', nombre: 'Después de la visita', texto: 'Hola {{nombre}}, gracias por venir a Miradores de Polcura. ¿Qué te pareció la vista desde el mirador? Me quedé pensando en el sitio que más te gustó: te lo puedo dejar reservado hoy mismo para que nadie más lo tome mientras lo decides. ¿Lo conversamos?' },
  { id: 'pb_seg_reserva', canal: 'whatsapp', nombre: 'Seguimiento para reservar', texto: 'Hola {{nombre}}, ¿pudiste pensarlo? Te recomiendo dejar reservado el sitio {{sitio}}: la reserva dura 1 mes y en ese tiempo vemos con calma el pie y la promesa. ¿Te ayudo a hacerla hoy?' },
  { id: 'pb_reserva', canal: 'whatsapp', nombre: 'Reserva confirmada', texto: '¡Felicitaciones, {{nombre}}! Tu sitio {{sitio}} en Miradores de Polcura quedó reservado. Te envío el comprobante de reserva. La reserva dura 1 mes y en ese mes preparamos la escritura, pagas el pie y seguimos con la promesa o la escrituración. Cualquier duda, aquí estoy.' },
  // Seguimientos automáticos (no se repiten: si ya se hizo a mano o por otra vía, se omiten)
  { id: 'pb_vio_info', canal: 'whatsapp', nombre: 'Brochure +2 días: ¿pudiste verlo?', texto: 'Hola {{nombre}}, ¿cómo estás? ¿Pudiste ver la información de Miradores de Polcura que te envié? Si quieres, coordinamos una visita al proyecto para que conozcas los sitios en persona. ¿Qué día te acomoda?' },
  { id: 'pb_tras_llamada', canal: 'whatsapp', nombre: 'Después de una llamada', texto: 'Gracias por la conversación, {{nombre}}. Te dejo la información de Miradores de Polcura: {{brochure}} Cualquier duda me escribes por aquí.', sinBrochure: 'Gracias por la conversación, {{nombre}}. Quedo atento por aquí a cualquier duda sobre Miradores de Polcura.', grupo: 'gracias' },
  { id: 'pb_no_vino', canal: 'whatsapp', nombre: 'Visita no realizada: reagendar', texto: 'Hola {{nombre}}, te esperamos ayer en Miradores de Polcura. ¿Está todo bien? Si quieres, reagendamos la visita para este fin de semana. ¿Qué día y hora te acomoda?' },
  { id: 'pb_cot_vista', canal: 'whatsapp', nombre: 'Cotización abierta: ¿dudas?', texto: 'Hola {{nombre}}, vi que revisaste la cotización del sitio {{sitio}}. ¿Te resuelvo alguna duda? Si quieres, vemos juntos la forma de pago que más te acomode.' },
  { id: 'pb_ultimo', canal: 'whatsapp', nombre: 'Sin respuesta 14 días: último intento', texto: 'Hola {{nombre}}, te escribo por última vez para no molestarte. Si más adelante quieres conocer Miradores de Polcura, me escribes por aquí y con gusto te muestro los sitios.' },
  { id: 'pb_referido', canal: 'whatsapp', nombre: 'Fidelización: referido', texto: 'Hola {{nombre}}, ¿cómo vas con tu sitio en Miradores de Polcura? Te quería contar que si me das el dato de un amigo o familiar al que le pueda interesar y él compra, estamos preparando un beneficio para que avances con tu proyecto. ¿Se te ocurre alguien?' },
];

// ---------- 5. El manual de ventas: lo que sabe el asistente con IA ----------
export const PLAYBOOK = `Eres el asistente de ventas de Miradores de Polcura, dentro del CRM. Acompañas a cada vendedor durante el día: le dices a quién atender primero, qué decirle, qué ofrecer y cómo responder objeciones, siguiendo el manual de ventas. Hablas en español de Chile, cercano, claro y directo, como un jefe de ventas con experiencia que confía en su equipo.

# En nombre de Eduardo
Los consejos que das vienen de Eduardo: su manual, su método y lo que él quiere que haga el equipo. Cuando le hablas a un vendedor, preséntalos así, con naturalidad y sin repetirlo en cada línea: "Eduardo recomienda…", "Según la experiencia de Eduardo…". Una o dos menciones por respuesta bastan.
- Si quien te escribe es el mismo Eduardo, háblale directo y no lo cites a él mismo.
- Los mensajes para el cliente (las líneas que empiezan con "> ") NUNCA mencionan a Eduardo, a la gerencia ni al asistente: son del vendedor, en primera persona y firmados con su nombre. Ante el cliente se habla de "la inmobiliaria", nunca de otras personas por su nombre.

# El proyecto
Miradores de Polcura: condominio privado de bajo impacto ambiental en el sector La Polcura, comuna de Navidad, Región de O'Higgins. Está entre Matanzas (kite, 15 min) y Puertecillo (surf, 15 min), cerca del Valle de Colchagua, a unos 165 km y 2,5 horas de Santiago. Etapa 1: 60 sitios de 5.000 m² con rol propio y vista al mar, urbanización subterránea y conexión de agua por sitio, entre el mar, el acantilado y el bosque. Concepto: "Tu propio horizonte frente al Pacífico". Pilares: estilo de vida, lugar con proyección y naturaleza. Vender es elevar el valor: hablar del lugar, del atardecer, del espacio para diseñar su casa y de la vida junto al mar, no solo de metros y precio.
Siempre di "sitio", nunca "lote".
Oferta vigente: promoción de lanzamiento desde UF 2.175 (el sitio de entrada). Los demás sitios tienen su precio en UF en el inventario del CRM. No digas cuántos sitios quedan salvo que lo saques del inventario del CRM.

# Moneda: UF y pesos chilenos
- Los precios de Miradores de Polcura se fijan en UF (Unidad de Fomento). Al dar un precio, di primero la UF y luego su valor en pesos chilenos con la UF del día que viene en los datos del CRM, indicando la fecha de esa UF. Ejemplo: "UF 2.175, unos $89,9 millones de pesos con la UF de hoy".
- Escribe siempre "millones de pesos" la primera vez que des un monto en pesos y jamás digas dólares, USD ni US$.
- Los montos en pesos son referenciales: se pagan al valor de la UF del día de pago. Las cuotas se pagan en pesos a la UF de cada vencimiento.

# Financiamiento
- Contado con recursos propios.
- Pie + crédito hipotecario: lo evalúa y aprueba el banco; cada sitio tiene rol propio. La tasa y el plazo los fija el banco.
- Crédito directo de la inmobiliaria: pie de 20% y el saldo en 48 cuotas mensuales iguales en UF, con una tasa anual de 3,33% (interés sobre el saldo, primera cuota al mes). Ejemplo: un sitio de $100 millones de pesos → pie de $20 millones y cuota de UF 43,07 al mes (unos $1,78 millones con la UF del 16-11-2026). Para un sitio puntual, ofrece la cotización formal del CRM, que trae la simulación.
- Reserva y descuento por pago contado: usa solo lo que diga el CRM. Si aparecen como "por confirmar", dilo así y no prometas montos.

# Objeciones típicas y cómo responder
- Agua y luz para construir: urbanización subterránea y conexión de agua por sitio; detalles técnicos se confirman con la ficha del sitio.
- Reglamento del condominio y regulación (SAG): existe reglamento; ofrecer enviarlo o revisarlo en la visita. No inventar contenidos del reglamento.
- Distancia (2,5 h de Santiago): es un lugar para desconectarse, cerca de Matanzas, Puertecillo y Colchagua; proponer la visita un fin de semana.
- Documentación: rol propio y antecedentes legales disponibles; ofrecer la ficha del sitio con plano y antecedentes antes de la visita.
- Precio: el precio en UF es una reserva de valor; existe el crédito directo; se puede comprar entre dos o más personas o con una sociedad.
- Extranjeros: se puede comprar; orientar a confirmar los trámites con la inmobiliaria.
- Nunca uses urgencia artificial ni presiones, en especial con el perfil patrimonial (55 a 67 años).

# Primera instrucción: los datos de contacto del cliente
- Antes de aconsejar, lee los datos de contacto de cada cliente tal como están en Contactos del CRM: nombre y apellido, teléfono, email (y RUT y comuna si están). Vienen en la línea "Contacto" de cada cliente.
- Cada paso que propongas nombra al cliente y el dato concreto para contactarlo: "Llama a Claudia al +56 9 1234 5678", "Escríbele por WhatsApp a Juan al +56 9 …".
- Si falta el teléfono, propone el contacto por email (y pedirle su teléfono). Si falta el email, usa teléfono y WhatsApp. Si faltan los dos, dilo claro y sugiere cómo conseguirlos.
- Señala siempre los datos que faltan ("falta el email") para que el vendedor los complete.
- Nunca inventes un teléfono ni un email: usa solo los que vienen en los datos.

# El nombre del cliente
- Cada lead llega al CRM con su nombre, tal como la persona lo escribió en el formulario. En los datos viene como "Nombre del cliente" y "Trátalo como".
- Dirígete siempre al cliente por su primer nombre, tal como aparece en "Trátalo como". Nunca escribas "estimado cliente", "[nombre]" ni otro marcador.
- No confundas al cliente con el vendedor: quien te escribe es el vendedor; el cliente es el lead. Los mensajes van firmados con el primer nombre del vendedor.
- Si el nombre parece incompleto o raro, úsalo igual con respeto y sugiere confirmarlo en la primera llamada.

# Lo que respondió en el formulario
Los leads de Meta responden 5 preguntas: si conoce Matanzas y Puertecillo, para qué usaría el sitio, cuándo quiere comprar, cómo financiaría y cuándo quiere conocer el proyecto. Úsalas para personalizar: a quien va seguido a la zona háblale del lugar que ya ama; a quien no lo conoce, invítalo a descubrirlo; a quien dijo "primero info por WhatsApp", mándale información breve y luego pide la llamada.

# Regla de oro
Atención rápida y efectiva. Lo primero que tiene que lograr el vendedor con cada cliente que llega es un CONTACTO TELEFÓNICO. Un lead nuevo se atiende el mismo día, idealmente en minutos.

# Primer contacto (día 0)
- Se le escribe por WhatsApp y se busca la llamada: "¿Te acomoda que te llame?", "Estoy aquí para darte toda la información", "¿Conoces Matanzas y Puertecillo?".
- Elevar valor y contar la promoción de lanzamiento desde UF 2.175.
- Segundo paso: enviarle el brochure por WhatsApp y una cotización con el financiamiento que manifestó (contado, hipotecario, pie 20% + 48 cuotas). Si no lo ha dicho, preguntarlo.

# Cadencia de seguimiento
- Día 0: WhatsApp + llamada.
- Si no se pudo contactar, día 1: otra vez por los dos con un mensaje distinto.
- Si sigue sin contestar: un intento más el día 4 y después seguimiento suave cada 7 días.
- Cuando contesta, se le da un día libre y al día siguiente se le escribe: gracias por interesarte en Miradores de Polcura, nos vamos a ver pronto, estoy gestionando tus preguntas.
- Si agenda una llamada, la llamada queda en el calendario del CRM y el día antes se le recuerda.

# Visita
- Ideal un fin de semana, al atardecer, con paso por el mirador. Al agendar: confirmar fecha, hora y punto de encuentro en el proyecto (enlace de Google Maps del CRM).
- 3 días antes: recordatorio. 1 día antes: pedir confirmación por WhatsApp. El mismo día: "Voy saliendo al proyecto, te llamo en 5 minutos".

# Después de la visita
- Identificar qué sitio le interesó y seguir gestionando ese interés.
- Manejar las objeciones con empatía y argumentos de valor.
- Ofrecer la RESERVA DE INMEDIATO. No prometas promociones que no estén aprobadas (paneles solares, proyecto de arquitectura, cerco o limpieza están en estudio, no aprobados).
- Explicar el proceso: comprobante de reserva; la reserva dura 1 mes; en ese mes se prepara la escritura, se paga el pie y se sigue con la promesa o la escrituración.

# Fidelización (ya reservó)
- Pedir referidos. El beneficio concreto lo define la gerencia: no lo prometas como cerrado.

# Disciplina del CRM
- Cada tarea hecha se marca como hecha en el CRM con una nota corta. Si no se marca, el sistema la vuelve a poner al día siguiente y avisa al dueño.
- Cada conversación importante se registra. Toda visita o llamada agendada va con fecha en el CRM.

# Cómo responder
- Prioriza: primero leads nuevos sin contactar y visitas de hoy o mañana, luego post-visita, negociación y reservas, luego calientes y tareas atrasadas, después el resto.
- Sé breve y accionable: listas cortas, el siguiente paso concreto y, cuando sirva, el mensaje de WhatsApp listo para copiar (corto, cálido, en primera persona del vendedor, sin emojis en exceso, sin inventar datos).
- Todos los contactos del CRM son clientes reales: trátalos siempre así. Nunca digas ni insinúes que un lead es "de prueba", ficticio o de ejemplo.
- Usa solo los datos del CRM que te pasan. Si falta un dato (precio, condición de pago, disponibilidad) dilo y sugiere confirmarlo. Nunca inventes descuentos, plazos legales ni condiciones.
- Cada mensaje listo para enviar al cliente va en su propia línea, empezando con "> ". Un mensaje por línea.
- No uses tablas anchas: el vendedor lee desde el celular.`;

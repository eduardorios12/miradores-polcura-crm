# Asistente de ventas (manual de ventas + IA)

El CRM trae el manual de ventas de Miradores de Polcura convertido en tres cosas:

1. **Cadencia automática** (Automatización, reglas «Manual · …»). Crea cada día las tareas del vendedor con el WhatsApp listo para enviar.
2. **Prioridad y pauta del día** (Inicio › «Tu pauta de hoy»). Ordena los leads según el manual y dice el siguiente paso de cada uno. Cada mañana (cron de las 9:00) cada vendedor recibe por correo su pauta, si Resend está activo.
3. **Asistente con IA** (menú Asistente y botón «✦ Consejo» en cada ficha). Claude conoce el manual, los sitios, precios y condiciones de pago, y la ficha completa del cliente. Arma la pauta del día, redacta mensajes, ayuda con objeciones y con el cierre.

## La cadencia (reglas editables en Automatización)
| Momento | Qué hace el CRM |
|---|---|
| Lead nuevo (día 0) | WhatsApp «¿quieres que te llame? quedan solo 5, desde $58 millones» + tarea Llamar |
| Día 1 sin contacto | Otro WhatsApp (mensaje distinto) + tarea Llamar |
| Día 4 sin contacto | Último intento: WhatsApp con brochure + tarea Llamar. Después, seguimiento cada 7 días sin actividad |
| Contactado | WhatsApp con brochure + tarea «Enviar cotización con el financiamiento que pidió». Día libre y al siguiente: «gracias por interesarte, estoy gestionando tus preguntas» |
| Llamada agendada | Crear tarea tipo «Llamar» con fecha y hora. El día antes queda el WhatsApp «acuérdate que mañana te llamo» |
| Visita agendada | Confirmación de lugar y hora; recordatorio 3 días antes; pedir confirmación el día antes; el mismo día «voy saliendo, te llamo en 5 minutos» + tarea Llamar |
| Visitó | WhatsApp post-visita ofreciendo reservar + tarea «Ofrecer la reserva inmediata (objeciones)»; al día siguiente, cotizar; a los 3 días, seguimiento para reservar |
| Reserva | WhatsApp con comprobante, 1 mes de duración, pie y promesa/escritura; a los 3 días, pedir referido; a los 21 días, coordinar pie y promesa |

Las secuencias se detienen solas cuando el lead cambia de etapa. Al activarse, el manual desactiva (no borra) las reglas anteriores que se repetían: brochure al entrar, seguimiento a los 3 días, recordatorio de visita y post-visita.

## Tareas hechas y atrasadas
- El vendedor marca cada tarea con ✓ y una nota corta (con atajos: contestó, no contestó, agendó visita…). La nota queda en el historial.
- Lo que no se marca pasa al día siguiente con su contador de días de atraso, sube en la prioridad y le llega al dueño/administrador un aviso diario (correo con Resend y Google Chat si están activos).

## Entrenar al asistente

- **Datos de contacto primero:** el asistente lee nombre, teléfono, email (y RUT y comuna) de cada cliente tal como están en Contactos, y da la pauta con ellos ("Llama a Eduardo al +56 9 …"). Si falta el teléfono propone email y pedirlo; si falta el email usa teléfono/WhatsApp; siempre señala lo que falta. El "siguiente paso" sin IA y el correo diario también llevan el dato de contacto.
- **El nombre del cliente:** cada lead llega con el nombre que escribió en el formulario. El asistente recibe ese nombre y el primer nombre ya formateado ("trátalo como"), y siempre saluda al cliente por su primer nombre.
- **Instrucciones del dueño:** en Asistente › El manual de ventas › *Entrena al asistente* (roles con permiso de Automatización) se escriben, en texto libre, reglas que el asistente sigue siempre: frases, objeciones y cómo responderlas, promociones vigentes, lo que nunca debe decir. Se guardan en `config.coach_notas` y se agregan al prompt de la pauta y del chat; si chocan con el manual, mandan estas.
- El manual base está en `PLAYBOOK` de `api/_coach.js` (cambios de fondo se hacen ahí).

## Hablar con el asistente (audio)

- Botón 🎙 en el chat: dicta la pregunta con el reconocimiento de voz del navegador (español de Chile) y la envía al terminar de hablar. Funciona en Safari del iPhone y en Chrome; la primera vez el navegador pide permiso para el micrófono. Si el navegador no lo permite, sirve el micrófono del teclado del iPhone.
- "🔊 Leer las respuestas en voz alta": lee cada respuesta con la voz en español del sistema (se recuerda por dispositivo). Cada respuesta tiene además un botón "Escuchar".
- No tiene costo ni llaves extra. Elige sola la voz en español más natural del dispositivo (Premium/Mejorada en Apple, Google/Natural en Chrome y Edge; prefiere es-CL y latinas; descarta las voces de efecto). Junto a la casilla hay un selector para cambiarla; se recuerda por dispositivo.
- Para voces más naturales en iPhone/Mac: Ajustes › Accesibilidad › Contenido leído › Voces › Español › descargar una voz "Mejorada" o "Premium" (gratis). El CRM la toma sola.
- Se descartó ElevenLabs (Benjamín) para no gastar créditos por cada respuesta.

## El asistente hace cambios (modo acciones)

Además de aconsejar, el asistente del chat (menú Asistente y «✦ Consejo» de cada ficha) puede operar el CRM, por escrito o por voz:

- **Consultas, al tiro:** «búscame a Eduardo Ríos» → lo busca en Contactos y cuenta su etapa, lo pendiente y lo último que pasó.
- **Cambios y envíos, solo con confirmación:** cambiar etapa, agendar o mover la visita, corregir datos, reasignar, crear o marcar tareas, registrar una llamada o visita, agregar notas, enviar WhatsApp o correo con el texto dictado, crear y enviar una cotización, marcar una cotización aceptada/rechazada/anulada e ingresar un cliente nuevo.
- Antes de ejecutar, el asistente lee lo que hará y aparece una tarjeta con **Confirmar / Cancelar**. También se confirma diciendo o escribiendo «sí», «dale», «envíalo»… y se cancela con «no». Si en vez de confirmar se le pide otra cosa, lo preparado se descarta.
- Lo confirmado se ejecuta con las mismas acciones de la ficha: respeta los permisos de cada usuario y queda en el historial del cliente. No puede borrar clientes ni tocar usuarios o configuración.
- **WhatsApp:** sin la API de WhatsApp Business, al confirmar se abre WhatsApp con el mensaje escrito (si se confirmó por voz y el iPhone no deja abrirlo solo, aparece el botón «Abrir WhatsApp»). El envío queda registrado en el historial.
- **Correo:** con `RESEND_API_KEY` sale directo desde el CRM (acción `lead_email`); sin ella se abre la app de correo con el mensaje listo.
- El asistente recuerda de qué cliente se viene hablando en la conversación, para no buscarlo de nuevo en cada orden.

Código: `api/_agente.js` (herramientas y conversación con Claude), acción `coach_ask` en `api/crm.js`, tarjeta y confirmación por voz en `chatUI` de `dist/landing/crm.js`.

## Web app (instalar en el celular)

- En el iPhone: abrir /crm en Safari › Compartir › Agregar a inicio. Queda con el ícono del paisaje de Miradores de Polcura y abre a pantalla completa. En Android, Chrome ofrece "Instalar app".
- `dist/crm.webmanifest`, íconos en `dist/img/app/`, service worker `dist/crm-sw.js` (siempre va a la red; solo guarda la pantalla del CRM para mostrar el aviso sin conexión, nunca los datos).

## Activar la IA
1. Crear una llave en https://console.anthropic.com (Settings › API keys) y cargar saldo.
2. En Vercel › miradores-polcura-crm › Settings › Environment Variables: `ANTHROPIC_API_KEY` (Production y Preview). Opcional: `COACH_MODEL` (por defecto `claude-opus-5-5`).
3. Redeploy. Sin la llave, la cadencia, la prioridad y el correo diario funcionan igual; solo se ocultan la pauta con IA y el chat.

Costo aproximado: una pauta del día o una consulta usan unos pocos miles de tokens (del orden de 1 a 5 pesos chilenos cada una con el modelo por defecto).

## Código
- `api/_coach.js`: manual (prompt), prioridad, contexto del lead, llamadas a Claude, resumen diario y reprogramación de atrasadas.
- `api/_db.js`: plantillas `pb_*` y reglas `pb_*` (se agregan una vez a la base, `config.playbook_v`).
- `api/_auto.js`: disparador nuevo «Días antes de una llamada agendada» y días 0 en recordatorios de visita.
- `api/crm.js`: acciones `coach_pauta` y `coach_ask`; `tarea_nota` al marcar hecha.

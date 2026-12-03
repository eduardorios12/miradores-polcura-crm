# CRM Miradores de Polcura

Entra en `/crm`. La primera vez pide crear la cuenta de administrador con la clave del CRM anterior (`CRM_PASSWORD` en Vercel). Después cada persona entra con su email y contraseña.

## Qué hace
| Módulo | Para qué |
|---|---|
| Inicio | Pauta de hoy (a quién atender primero según el manual, con IA opcional), tareas del día, visitas de la semana, leads sin asignar, calientes sin próxima acción, cotizaciones por aprobar |
| Asistente | Chat con el asistente de ventas (Claude) y el manual de ventas. Ver `asistente-ventas.md` |
| Pipeline | Kanban por etapa (nuevo → contactado → visita agendada → visitó → negociación → reserva → vendido / perdido). Se arrastra |
| Contactos | Tabla con filtros (canal, campaña, temperatura, responsable, etapa), asignación y cambio de etapa en lote, importar CSV, exportar a Excel |
| Tareas | Mis tareas o las del equipo: atrasadas, hoy, próximas. Las de WhatsApp traen el mensaje listo para enviar con un clic |
| Agenda | Calendario de visitas y tareas |
| Cotizaciones | Inventario de los 6 sitios, cotizaciones con número correlativo (MC-AAAA-NNN), estados, aprobación de descuentos, link para el cliente con aviso cuando la abre |
| Reportes | Equipo (tiempo de primera respuesta, actividades, visitas, cotizaciones, ventas, conversión), campañas y canales (costo por lead, visita y venta), embudo y motivos de pérdida |
| Automatización | Reglas de seguimiento y plantillas de WhatsApp y correo |
| Configuración | Usuarios y roles, sitios y precios, condiciones de pago, campañas e inversión, asignación por turno, integraciones |

## Roles
| Rol | Ve | Puede |
|---|---|---|
| Administrador / Dueño | Todo | Todo, incluidos usuarios y configuración |
| Jefatura | Todo | Asignar, aprobar descuentos, reportes, automatizaciones, sitios, campañas, importar, eliminar |
| Supervisor de ventas | Todo | Asignar, cotizar, reportes del equipo, importar/exportar |
| Marketing | Todo | Campañas, plantillas, automatizaciones, reportes, importar. En los leads solo agrega notas |
| Vendedor | Solo sus leads | Contactar, agendar, cotizar, registrar actividades. Descuentos sobre el máximo quedan «por aprobar» |

## Canales de entrada
- **Formulario web** (`/agenda-tu-visita` → `POST /api/lead`): activo.
- **Presencial, teléfono, WhatsApp, referido, evento**: botón «+ Lead».
- **Formularios de Meta (Lead Ads)**: webhook `POST /api/hook?a=meta`. Necesita en Vercel `META_VERIFY_TOKEN` (texto que inventas), `META_PAGE_TOKEN` (token de página con permiso `leads_retrieval`) y opcional `META_APP_SECRET` (verifica la firma). En la app de Meta: Webhooks › Page › suscribir `leadgen` con la URL y el verify token. Mientras tanto: descargar el CSV del formulario e importarlo en Contactos.
- **WhatsApp entrante**: webhook `/api/hook?a=wa` (misma app de Meta, producto WhatsApp, campo `messages`). Cada mensaje crea o actualiza el lead y deja una tarea «Responder».
- **Zapier / Make / portales**: `POST /api/lead?fuente=externo` con cabecera `x-api-key: <INGEST_KEY>` y JSON `{ nombre, telefono, email, canal, campana, mensaje }`.
- Si el teléfono o el email ya existe, no se duplica: se suma a la ficha («volvió a contactar») y se avisa al responsable.

## Automatizaciones
Cada regla tiene un disparador (lead nuevo, cambio de etapa, días sin actividad, días antes de la visita, cotización enviada), filtros por canal y temperatura, y pasos con espera en días: asignar por turno, WhatsApp, correo, tarea, avisar al equipo o mover de etapa. Se procesan con el cron diario de Vercel (9:00 Chile, `vercel.json`) y cada vez que alguien abre el CRM (máximo cada 20 min).

- **WhatsApp** sin API: queda como tarea con el texto listo; el vendedor toca «Enviar» y se abre su WhatsApp. Con `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID` y el nombre de la plantilla aprobada por Meta en la plantilla del CRM, se envía solo.
- **Correo**: necesita `RESEND_API_KEY` y `EMAIL_FROM` con el dominio del sitio de Miradores de Polcura verificado en Resend. Sin eso los pasos de correo se omiten.

## Datos
Todo vive en un documento JSON privado en Vercel Blob (`crm/db.json`), con escritura condicional para que dos personas no se pisen y un respaldo diario en `crm/respaldos/AAAA-MM-DD.json`. Al primer uso se migran los leads del CRM anterior (`leads/*.json`). Aguanta varios miles de leads; si el volumen crece mucho, el paso siguiente es Postgres (Neon) desde el Marketplace de Vercel.

## Variables de entorno nuevas (opcionales)
`ANTHROPIC_API_KEY` (asistente con IA), `INGEST_KEY`, `META_VERIFY_TOKEN`, `META_PAGE_TOKEN`, `META_APP_SECRET`, `CRON_SECRET`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `NOTIFY_EMAIL`, `PUBLIC_URL`. Las anteriores siguen igual (ver `integraciones.md`).

## Desarrollo local
`CRM_LOCAL_DB=/tmp/db.json CRM_PASSWORD=algo` guarda en un archivo en vez de Blob.

## Avisos push de clientes nuevos

Cuando entra un lead nuevo (formulario del sitio, planilla de Meta, webhook de Meta o WhatsApp) el CRM manda un aviso
«Nuevo cliente para Miradores de Polcura · Atender: nombre» a cada dispositivo donde un usuario activó los avisos.
Al tocarlo se abre la ficha del cliente. Cada usuario recibe solo los leads que puede ver (vendedor: los suyos).

- Se activan en cada dispositivo: franja en Inicio o Configuración › Mi cuenta › «Activar avisos». Ahí también hay un aviso de prueba.
- iPhone/iPad: solo con el CRM agregado a la pantalla de inicio y iOS 16.4 o más nuevo (regla de Apple).
- Las llaves VAPID se crean solas y quedan en la base (`db.secretos.vapid`). Opcional: fijarlas con `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY`.
- Código: `api/_push.js`, `dist/crm-sw.js` (eventos push y clic) y la sección «avisos push» de `dist/landing/crm.js`.

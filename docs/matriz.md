# Matriz del CRM: cómo copiarlo a otro proyecto

Este CRM (leads, puntaje, cadencia del manual, asistente con IA, voz, cotizaciones, reportes y web app) es una **matriz**:
todo lo propio de un proyecto vive en un solo archivo, **`api/_proyecto.js`**, más unos pocos archivos de marca.
El resto del código es igual para cualquier proyecto inmobiliario y no se toca.

Cada proyecto es una **copia independiente**: su propio repositorio, su propio proyecto en Vercel, su propia base de datos
(Vercel Blob) y su propia llave de IA. Los datos de un proyecto nunca se mezclan con los de otro.

## 1. Qué se cambia en `api/_proyecto.js`

| Sección | Qué es | Ejemplo (Miradores de Polcura) |
|---|---|---|
| `PROYECTO` | Nombre, nombre corto, lugar, dirección del CRM, PDF general, email y WhatsApp de ventas, ejecutivo, dueño, plantilla de WhatsApp, sala de ventas y mapa | Miradores de Polcura · +56 9 7878 6861 · cotizaciones firmadas por el ejecutivo |
| `PANTALLA` | Lo que se ve en el CRM: logo, títulos de las preguntas extra del formulario y el resumen del manual que ven dueño y jefatura | «¿Conoce Matanzas y Puertecillo?» |
| `CAL`, `PTS`, `BONO`, `LABEL` | Preguntas del formulario, puntaje de cada respuesta (0–100) y cómo se muestran | Plazo «0 a 3 meses» = 35 puntos |
| `MOTIVOS` | Motivos de pérdida | Precio, financiamiento… |
| `SITIOS`, `PAGO` | Inventario inicial (lotes, m², precio, plano) y condiciones de pago | 6 sitios en UF · pie 20% |
| `PLANTILLAS`, `PB_PLANTILLAS`, `OFERTA` | Mensajes de WhatsApp y correo, incluida la cadencia del manual (día 0, 1, 4, visita, reserva, referido) | «Quedan solo 5 sitios…» |
| `PLAYBOOK` | El manual de ventas completo que sigue el asistente con IA | Proyecto, oferta, moneda, financiamiento, objeciones |

`SITIOS`, `PAGO`, `PLANTILLAS` y `MOTIVOS` solo se usan la primera vez que se crea la base. Después se editan dentro del CRM, en Configuración y Automatización.
La firma «Creado por Eduardo Ríos · Sistema de crecimiento inmobiliario» (`PROYECTO.autor`) se mantiene en todos los proyectos.

## 2. Archivos de marca

| Archivo | Qué cambiar |
|---|---|
| `dist/img/general/logo-white.png` | Logo blanco del proyecto (login, menú, despedida) |
| `dist/img/general/favicon.png` | Ícono de la pestaña |
| `dist/img/app/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` | Ícono de la web app en el celular |
| `dist/img/app/qr-crm.svg` | QR que apunta a la dirección nueva del CRM (`/crm`) |
| `dist/landing/crm.css` | Colores en `:root` (`--c5` color de acento, `--c6` grafito del menú) y tipografías |
| `dist/crm.html` | `<title>`, `alt` del logo, `apple-mobile-web-app-title`, `theme-color` y fuentes de Google |
| `dist/crm.webmanifest` | `name`, `short_name`, `description`, colores |
| `dist/crm-sw.js` | Subir la versión del caché si se cambian los archivos de arriba |
| `dist/brochure/…pdf` | Brochure general del proyecto (y su ruta en `PROYECTO.brochure`) |
| `dist/cotizacion.html` y `dist/cotizacion-assets/` | Cotización que abre el cliente: logo, figura de marca, planos de loteo (`plano-*.jpg`), textos de contacto y redes |
| `api/brochure.js` | Brochure personal: los contactos ya salen de `_proyecto.js`, pero los textos y fotos de las páginas se reescriben para el proyecto |

## 3. Qué se quita en una copia

El repositorio de origen de la matriz también tiene un sitio web. En una copia para otro proyecto se borra lo que no es CRM:
las páginas del sitio en `dist/` (`index.html`, `master-plan.html`, `arquitectura.html`, `ecologia-y-paisajismo.html`, `comunidad.html`, `comunidad/`, `styles.css`, `site.js`),
las fotos del proyecto de origen en `dist/img/` (salvo `img/app` y `img/general/logo-white.png` y `favicon.png`, que se reemplazan), `comunidad-notas/`, `build.py`, `localize.py`,
`assets/`, `diseno-original/`, y los redirects del proyecto de origen en `vercel.json`.
La landing `/agenda-tu-visita` y `/gracias` se mantienen solo si el proyecto va a tener landing en Vercel; si no, se borran.

Se mantiene: `api/`, `dist/crm.html`, `dist/crm.webmanifest`, `dist/crm-sw.js`, `dist/landing/crm.*`, `dist/cotizacion.html`, `dist/cotizacion-assets/`, `dist/img/app/`, `docs/`, `package*.json`, `vercel.json`.

## 4. Vercel

1. Proyecto nuevo conectado al repositorio nuevo (sin build, carpeta de salida `dist`, ya viene en `vercel.json`).
2. Storage › **Blob** › crear un almacén **privado** nuevo (región São Paulo) y conectarlo al proyecto. Crea `BLOB_READ_WRITE_TOKEN`.
3. Variables de entorno:

| Variable | Valor |
|---|---|
| `CRM_PASSWORD` | Clave para crear el primer administrador |
| `CRM_SECRET` | Texto largo al azar (firma de sesiones y links) |
| `ANTHROPIC_API_KEY` | Llave de IA propia del proyecto (la carga el dueño) |
| `INGEST_KEY` | Texto largo al azar: la clave que usa la planilla de Meta para mandar leads |
| `PUBLIC_URL` | Dirección del CRM, ej. `https://miradores-polcura-crm.vercel.app` |
| `CORS_ORIGINS` | Dominios del sitio externo que mandan leads, ej. `https://www.miradoresdepolcura.cl,https://miradoresdepolcura.cl` |
| Opcionales | `GOOGLE_SHEETS_WEBHOOK_URL`, `GOOGLE_SHEETS_SECRET`, `GOOGLE_CHAT_WEBHOOK_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, `NOTIFY_EMAIL`, `WHATSAPP_*`, `META_*`, `CRON_SECRET` (ver `integraciones.md` y `crm.md`) |

4. Redeploy. Entrar a `/crm`, crear el administrador con `CRM_PASSWORD` y después los usuarios del equipo.

## 5. Leads de Meta que llegan a una Google Sheet

Script: `docs/apps-script-meta-a-crm.js`.
1. En la planilla donde llegan los leads de Meta: Extensiones › Apps Script. Pegar el script.
2. Cambiar `CRM_URL` (dirección del CRM) y `CLAVE` (= `INGEST_KEY`). Guardar.
3. Elegir la función `instalar` y Ejecutar. Autorizar. Queda revisando cada 10 minutos y manda de inmediato las filas que ya están.
4. Cada lead entra con canal «Formulario Meta», su campaña, anuncio y las respuestas del formulario, recibe su puntaje y arranca la cadencia del manual.
   El script marca la columna `crm` con la fecha de envío; si el lead ya existe (mismo teléfono o email), el CRM no lo duplica.

Más adelante se puede conectar Meta directo al CRM (webhook `/api/hook?a=meta`, ver `crm.md`) y dejar la planilla solo como respaldo.

## 6. Sitio en otro hosting (ej. un .cl)

El sitio se queda donde está. Solo se agrega el formulario de `docs/formulario-sitio-externo.html` (en WordPress: bloque «HTML personalizado»),
con `CRM_URL` cambiado, y el dominio del sitio en `CORS_ORIGINS` en Vercel. Cada envío entra al CRM con su puntaje, UTM y la cadencia del manual.
El botón de WhatsApp del sitio no cambia.

## 7. Prueba antes de usarlo

- `/crm` abre con el logo y los colores del proyecto, y el menú › Instalar en tu celular dice el nombre correcto.
- Un lead de prueba desde el formulario del sitio y otro desde la planilla de Meta aparecen en Contactos con su puntaje.
- El asistente responde con el nombre, la oferta y el financiamiento del proyecto nuevo (nunca los del proyecto de origen).
- Borrar los leads de prueba.

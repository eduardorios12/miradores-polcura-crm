# CRM Miradores de Polcura

CRM de ventas de Miradores de Polcura (La Polcura, Navidad). Copia de la matriz de CRM: todo lo propio del proyecto vive en `api/_proyecto.js` (sitios y precios en UF, condiciones de pago, promoción, preguntas y puntaje, plantillas, manual del asistente).

El sitio web .cl del proyecto **no está aquí** y no se toca: solo se le pega el formulario de `docs/formulario-sitio-externo.html`.

## Qué hay
- `/crm`: el CRM (instalable en el teléfono). Leads, pauta del día, simulador de crédito, cotizaciones, reportes y asistente de ventas con IA.
- `/cotizacion?n=…&k=…`: cotización pública para el cliente (PDF desde el navegador), firmada por el ejecutivo de `api/_proyecto.js`.
- `/api/brochure`: brochure en PDF (genérico, o personal con `?id=&k=`).
- `api/`: funciones de Vercel (Node 20). Los datos se guardan en un Blob privado de Vercel, solo de Polcura.
- Precios en UF. El CRM toma la UF del día (CMF si existe `CMF_API_KEY`, si no mindicador.cl) y muestra pesos de referencia.

## Publicar en Vercel
1. Vercel › Add New › Project › importar este repositorio. Nombre: `miradores-polcura-crm`. Sin build (publica `dist/`).
2. Storage › Create › Blob, **privado**, región São Paulo, nuevo y solo para este proyecto. Conectarlo al proyecto (crea `BLOB_READ_WRITE_TOKEN`).
3. Settings › Environment Variables:

| Variable | Valor |
|---|---|
| `CRM_PASSWORD` | Clave para crear el primer administrador |
| `CRM_SECRET` | Texto largo al azar (firma las sesiones) |
| `INGEST_KEY` | Texto largo al azar (la misma clave va en el Apps Script de Meta) |
| `ANTHROPIC_API_KEY` | Clave de Anthropic para el asistente |
| `PUBLIC_URL` | `https://miradores-polcura-crm.vercel.app` |
| `CORS_ORIGINS` | Dominio del sitio .cl, con y sin www, separados por coma |
| `CMF_API_KEY` | Opcional: UF oficial de la CMF |

Correo (Resend), WhatsApp Cloud API, Google Chat y planilla de respaldo son opcionales: ver `docs/integraciones.md`.

4. Deploy. Abrir `/crm` y crear el administrador con `CRM_PASSWORD`.

## Leads de Meta (Google Sheet)
`docs/apps-script-meta-a-crm.js`, hecho para la planilla «miradores» (formulario «leads 24 nov»):
1. En la planilla: Extensiones › Apps Script. Borrar lo que haya y pegar el archivo completo.
2. Cambiar `CLAVE` por el mismo valor de `INGEST_KEY` (y `CRM_URL` si Vercel dio otra dirección). Guardar.
3. Elegir la función `instalar` y tocar Ejecutar. Aceptar los permisos. Crea el disparador cada 10 minutos y manda las filas que ya están.
4. Para probar sin esperar: elegir `enviarNuevos` y Ejecutar.

El script agrega una columna «crm» y marca cada fila enviada, así no se repite. La fila de prueba de Meta no se envía.

## Formulario del sitio .cl
`docs/formulario-sitio-externo.html` trae las mismas 5 preguntas de Meta. Se pega en la página del sitio donde va el formulario (en WordPress, un bloque «HTML personalizado»). El dominio del sitio debe estar en `CORS_ORIGINS`.

Más detalle: `docs/crm.md`, `docs/integraciones.md`, `docs/asistente-ventas.md`, `docs/matriz.md`.

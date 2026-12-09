# SEO_CAMBIOS — Trío Roma, fase 1

Fecha: 2026-12-09. Nada se publicó: sin commit, sin push, sin cambios en DNS ni en Cloudflare.

## 1. Diagnóstico (comprobado)

| Punto | Resultado |
|---|---|
| Git antes de editar | Rama `main` limpia. El `index.html` local era idéntico al publicado. |
| `https://trio-musical-cdmx.com/` | 200, `text/html`, sin `X-Robots-Tag`, sin redirecciones (probado con user-agent de Googlebot). |
| `/robots.txt` | 200, `text/plain`, contenido correcto. Sin cambios. |
| `/sitemap.xml` | 200, `application/xml`: es XML real, no una página HTML de respaldo. |
| Rutas inexistentes | 404 real (no hay respaldo de SPA). |
| Favicon, apple-touch-icon y `og:image` | Existen y responden 200 (`icono.svg`, PNG 180×180, `trio-guitarras.jpg` 1536×1024 = coinciden con `og:image:width/height`). |
| Dominio anterior `roma.mcastty.workers.dev` | **Sigue sirviendo una copia del sitio con 200.** Su canonical apunta al dominio oficial, lo cual ya mitiga el contenido duplicado. |
| Referencias al dominio anterior en el repositorio | Ninguna. |
| `http://trio-musical-cdmx.com/` | **Responde 200 sin redirigir a HTTPS.** |
| `www.trio-musical-cdmx.com` | No resuelve en DNS (no es un problema mientras no se use). |
| `js/config.js` | Está en `.gitignore` (clave de Google) → **en producción da 404**. El autocompletado usa el respaldo gratuito (Photon) y el navegador registra un error 404 en la consola. El comentario menciona `js/config.example.js`, que no existe. |
| Configuración de Workers/Pages | No hay `wrangler.toml` ni `_headers`/`_redirects` en el repositorio: la configuración vive en el panel de Cloudflare y no pude revisarla. |
| GTM | Instalación no estándar: cargaba `gtm.js` sin el evento `gtm.start`/`gtm.js` (los activadores de «Vista de página» de GTM dependen de él) y no tenía `noscript`. Además llamaba a `gtag('js')`, que es de gtag.js, no de GTM. Nadie más usaba `gtag()`. |
| GA4 | No hay ningún ID de medición en el código. |

## 2. Cambios realizados

### `index.html`
1. **GTM estándar** (`GTM-PBFVG2R2`): el fragmento oficial va al inicio de `<head>` y el `noscript` inmediatamente después de `<body>`. Se carga una sola vez; se quitó `gtag('js')`. El `dataLayer` se crea con `w[l]=w[l]||[]`, así que no se sobrescriben eventos.
2. **Título y descripción** según la propuesta. La descripción dice «Serenatas entre semana desde $1,800 MXN», así queda clara la condición y coincide con el cotizador.
3. **`og:title` y `og:description`** alineados con el título y la descripción. `og:url`, `og:site_name`, `og:locale`, `og:image` y `twitter:card` ya eran correctos y se conservaron. No agregué etiquetas `twitter:*` porque X usa las de Open Graph.
4. **H1**: «Trío musical en vivo en CDMX y Estado de México» (misma clase `serif`, longitud similar a la anterior).
5. **JSON-LD**: los dos bloques se unieron en un solo `@graph` con `WebSite`, `WebPage`, `MusicGroup`+`LocalBusiness` y `FAQPage`, con `@id` estables:
   - Se quitó `geo` (19.40, −99.01): eran coordenadas genéricas, no la ubicación de un establecimiento.
   - `address` conserva solo localidad, estado y país (Nezahualcóyotl, que en `app.js` figura como punto de salida). No se inventó una calle.
   - Se quitó de `sameAs` el video de YouTube (no es un perfil oficial): ahora va como `subjectOf` → `VideoObject`. Se conserva Facebook.
   - Las ofertas usan `priceSpecification.minPrice` («desde») con su condición en `description`, porque el precio cambia con la distancia. Las cuatro coinciden con `SERVICES` en `app.js` (1,800 / 2,500 / 3,000 / 3,000).
   - `priceRange` pasó de «$1,800 - $3,000 MXN» (incorrecto: con los cargos por distancia puede ser mayor) a «Desde $1,800 MXN».
   - Se agregó Iztapalapa a `areaServed`, porque ya aparece en el texto visible.
   - Se quitó `alternateName`, que solo repetía palabras clave.
   - Las preguntas frecuentes son idénticas a las visibles. No hay `aggregateRating` ni `review`.
6. **Enlaces que funcionan sin JavaScript**: `href="https://wa.me/525528276864"` en los botones `.wa-direct` y `#wa-social`, y `href="https://m.me/648121918380718"` en `#fb-open`. `app.js` sigue sustituyéndolos por los enlaces con mensaje, igual que antes. El botón del cotizador (`#wa`) y el de opiniones (`#r-send`) no cambiaron: dependen del mensaje generado.
7. **Dimensiones para evitar saltos (CLS)**: `width`/`height` reales en `patio-1.jpg` (1536×1536), `patio-2.jpg` (1536×1152) y la miniatura de YouTube (480×360). El CSS sigue controlando el tamaño mostrado (`aspect-ratio`, `object-fit`).

### `js/app.js`
Solo se agregó código; ninguna función existente cambió de comportamiento.
- `measure(event, params)`: un `dataLayer.push` dentro de `try/catch`. Si GTM está bloqueado, nada se rompe.
- `quote_start`: la primera vez que se elige un servicio (`service`: nombre corto del servicio).
- `quote_completed`: cuando hay dirección en el mapa y se calcula el precio. Se envía una vez por cada combinación servicio+resultado, no en cada tecla (`quote_type`: `precio_exacto` o `por_mensaje`).
- Un solo escucha de clics en fase de captura que **no** llama a `preventDefault` ni modifica enlaces:
  - `whatsapp_click`, `phone_click` y `messenger_click`, con `origin` = `portada` | `cotizador` | `galeria` | `redes` | `contacto`.
  - `review_click`, con `action` = `enviar_opinion` (solo si eligió estrellas, es decir, si el clic sí abre WhatsApp) o `ver_facebook`.
  - `share_click`, con `method` = `menu` | `copiar`. Registra el clic; no afirma que se compartió.
  - `video_click`, una sola vez. No se usa `video_start` porque sin la API de YouTube no se puede confirmar la reproducción.
- **Datos personales**: ningún evento envía nombre, teléfono, dirección, coordenadas, kilómetros, canciones, fechas, textos ni URL con `?text=`.
- `page_view` no se envía desde el código: lo debe enviar la etiqueta de GA4 en GTM, para que no se duplique.

### `sitemap.xml`
`<lastmod>` pasó a `2026-12-09`, porque cambiaron el título, el H1 y el contenido estructurado. Si se despliega otro día, ajústalo a la fecha real de publicación.

### Sin cambios
`robots.txt`, CSS, imágenes, precios, teléfonos, zonas, redes, opiniones, librerías (Leaflet y Flatpickr) y el orden de los scripts.

## 3. Pruebas ejecutadas

| Prueba | Resultado |
|---|---|
| `node --check js/app.js` | ✅ Sin errores. Detectó un choque de nombre (`track` ya existía en la vitrina de carteles), que se corrigió renombrando la función a `measure`. |
| JSON-LD con `JSON.parse` | ✅ Válido: un bloque con 4 nodos. |
| Precios JSON-LD vs `SERVICES` | ✅ Coinciden. |
| Los 39 IDs que usa `app.js` existen en el HTML | ✅ Ninguno falta; no hay IDs duplicados. |
| Etiquetas únicas (`title`, `description`, `canonical`, `robots`, `og:*`, `h1`) | ✅ Una de cada una. GTM: 1 script + 1 noscript. |
| Referencias a `workers.dev` | ✅ 0. |
| HTTP en producción (página, robots, sitemap, imágenes, 404, dominio anterior, http) | ✅ Ejecutado (resultados en §1). |
| Fin de línea de los archivos | ✅ Sin cambios (LF). |

### Pendientes, NO aprobadas
- **Prueba en navegador (escritorio y móvil)**: el sistema de permisos bloqueó el servidor local y la extensión de Chrome no estaba conectada. Antes de desplegar, abre `index.html` con un servidor local y revisa: cotizador (los 4 servicios, precio por distancia, aviso de fin de semana en serenata), calendario, horas, autocompletado, «Usar mi ubicación», «¿No encuentras tu dirección?», WhatsApp (mensaje completo), Messenger (copiar y abrir), video, carrusel, galería, opiniones (sin estrellas no envía), compartir y la consola.
- **`dataLayer`**: en la consola, `dataLayer.filter(e => e.event && !e.event.startsWith('gtm'))` después de cada acción.
- **Lighthouse/PageSpeed**: no se midió. Toma la línea base en https://pagespeed.web.dev/ antes y después de desplegar.
- **Schema Markup Validator / Rich Results Test**: hazlo después de desplegar. Nota: Google exige dirección completa para el resultado enriquecido de LocalBusiness. Como es un negocio de área de servicio, es normal que no sea elegible; no es un error de sintaxis. Tampoco esperes resultados enriquecidos FAQ.

## 4. Riesgos

- El texto del H1 es nuevo: revisa en móvil que el salto de línea se vea bien (la longitud es parecida a la anterior).
- Con el GTM estándar, las etiquetas del contenedor que usen el activador «All Pages» ahora sí se disparan. Revisa en GTM qué etiquetas hay antes de publicar el sitio.
- Los enlaces estáticos de WhatsApp sin mensaje solo se ven si JS falla. Con JS se conserva el mensaje anterior.

## 5. Cómo validar y desplegar

1. Revisa `git diff`. Prueba en local (lista de §3).
2. Haz commit y push (lo despliega Cloudflare desde GitHub).
3. Comprueba en vivo: `view-source:` muestra el nuevo título; robots y sitemap siguen respondiendo 200.
4. En Search Console: Inspección de URL → «Probar URL publicada» → si todo es correcto, «Solicitar indexación» (una vez).

## 6. Configuración pendiente (requiere tu acceso o aprobación)

| Pendiente | Qué hacer |
|---|---|
| **HTTP → HTTPS** | Cloudflare → SSL/TLS → Edge Certificates → activa «Always Use HTTPS» (301). |
| **Copia en `roma.mcastty.workers.dev`** | Workers → tu Worker → Settings → Domains & Routes: desactiva la ruta `workers.dev` (o redirígela con 301 a `https://trio-musical-cdmx.com` + la misma ruta). Comprueba primero que el dominio propio funcione, para no crear un bucle. No borres el TXT de verificación de Google. |
| **`js/config.js` da 404** | Decide: (a) quitar `<script src="js/config.js">` y quedarte con Photon, o (b) publicar la clave de Google restringida por HTTP referrer a `trio-musical-cdmx.com/*` (de todas formas es visible en el navegador) mediante un archivo desplegado. Mientras tanto, el 404 es inofensivo pero aparece en la consola. |
| **GA4** | Falta el ID `G-…`. Crea la propiedad y el flujo web → en GTM, etiqueta «Google tag» con ese ID en «Initialization – All Pages». Crea etiquetas «GA4 Event» con activadores «Custom Event» para: `quote_start`, `quote_completed`, `whatsapp_click`, `phone_click`, `messenger_click`, `review_click`, `share_click` y `video_click`, pasando sus parámetros (`service`, `quote_type`, `origin`, `action`, `method`) como variables de dataLayer. Marca como eventos clave `whatsapp_click`, `phone_click` y `quote_completed`. |
| **Privacidad (importante)** | En GA4 → Flujo web → Medición mejorada, **desactiva «Clics salientes»**: los enlaces de WhatsApp llevan en `?text=` la dirección, la fecha y las canciones del cliente. Tampoco crees en GTM etiquetas que envíen `{{Click URL}}`. Prueba con Tag Assistant y DebugView. |
| **Aviso de privacidad / consentimiento** | El sitio carga GTM sin aviso de privacidad. Evalúa publicar un aviso de privacidad (LFPDPPP) y, si quieres, configurar el Modo de consentimiento en GTM. No lo implementé porque cambia el diseño y requiere tu decisión. |
| **Imágenes** | `patio-1.jpg` (394 KB) y `patio-2.jpg` (464 KB) miden 1536 px y se muestran a menos de la mitad del ancho. Redimensionarlas a unos 800 px o convertirlas a WebP ahorraría unos 600 KB. No se hizo porque en este equipo no hay herramienta de conversión y conviene que revises el resultado visual. La portada (225 KB) ya tiene `fetchpriority="high"`. |
| **Scripts de Leaflet y Flatpickr** | Ya están al final del `<body>`. Sus CSS en `<head>` bloquean el renderizado; se podrían cargar bajo demanda, pero eso solo debe hacerse con pruebas en navegador. |

## 7. Fases 2 y 3 (propuesta, no implementada)

**Fase 2 — páginas nuevas** (solo con contenido propio y suficiente):
- Primero: `/serenatas/` (intención clara y precio propio) y `/precios/` (explica zonas, cargos por distancia y eventos foráneos con los datos de `SERVICES`/`ZONES`).
- Después: `/bodas/` y `/cumpleanos/`, solo si hay fotos, repertorio o testimonios propios de esos eventos.
- Páginas por zona (`/nezahualcoyotl/`, `/iztapalapa/`, `/estado-de-mexico/`): solo si tienen contenido real de esa zona (eventos hechos ahí, salones, tiempos de llegada). De lo contrario serían páginas puerta; mejor una sola sección «Zonas» en la página principal.
- Cada página: título, descripción, H1, canonical propios, enlace al cotizador de `/#cotiza` (sin duplicarlo) y su entrada en `sitemap.xml`.

**Fase 3 — fuera del sitio**: Perfil de Negocio de Google como negocio de área de servicio (dirección oculta, nombre «Trío Roma» sin palabras clave), fotos propias y teléfono oficial. Una vez verificado, agrega en «Opiniones» un botón con el enlace oficial de reseñas. Monitorea consultas, CTR y posición en Search Console cada mes, a partir de la línea base.

**Información que falta**: ID de GA4, enlace de reseñas de Google (cuando exista el perfil), confirmar si se atiende en un domicilio (hoy no), y la configuración real del Worker o de Pages en Cloudflare.

## 8. Mensaje de commit sugerido

```
SEO fase 1: metadatos, JSON-LD @graph, GTM estándar y eventos de medición

- Título, descripción, Open Graph y H1 enfocados en CDMX y Edomex
- JSON-LD unificado; sin coordenadas genéricas; ofertas "desde" coherentes con el cotizador
- GTM con fragmento oficial + noscript; eventos dataLayer sin datos personales
- Enlaces de WhatsApp/Messenger con href de respaldo; dimensiones en imágenes
- lastmod del sitemap actualizado; SEO_CAMBIOS.md con pruebas y pendientes
```

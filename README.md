# PROMO-LADV

Sitio de admisiones de la Licenciatura en Animación y Efectos Digitales (LAED) · UDEM.
Se publica con GitHub Pages desde la rama `main`: https://laedudem.github.io/ladd.udem/

## Estructura

```
index.html                 Estructura de la página (solo HTML)
css/                       Estilos, un archivo por sección, en el orden en que se cargan
  base.css                 Variables, tipografía y elementos generales
  componentes.css          Piezas compartidas (botones, títulos, retículas)
  nav.css … legales.css    Una hoja por sección de la página
js/                        Comportamiento, un archivo por sección
data/
  traducciones-en.js       Textos en inglés (clave = data-i18n del HTML)
  medios.json              Fotos de visitas, eventos y destacados: a qué espacio va cada una y si ya se publica
tesis/proyectos.json       Proyectos de tesis del carrusel
img/ · videos/ · logos/    Imágenes y videos (sin cambios de rutas)
laed-ui.js · laed-ui.css   Menú lateral y botón «Volver al inicio» (compartidos con Comunidad LAED)
laed-software.js           Catálogo de herramientas con logos automáticos (img/software/LEEME.md)
```

El orden de las hojas en `index.html` importa: cada sección puede ajustar piezas de `componentes.css`.

## Tareas frecuentes

**Videos**
- Encabezado: `LaedWeb.mp4` / `LaedWeb.webm`. Llamado final: `videos/cta-final.*`.
- Campo profesional: cada tarjeta lee `videos/Campo-<área>.mp4` y `.webm`. Recomendado: MP4 H.264, vertical 3:4 o 4:5, sin audio, máx. ~2 MB. Si falta un archivo, la tarjeta muestra un fondo de respaldo.
- Festivales: el video de fondo está preparado pero apagado. Sube `videos/festivales.mp4` (y `.webm`) y cambia `data-video="off"` por `data-video="on"` en la sección.

**Fotos de visitas, eventos y destacados del plan**
1. Sube la foto en versión web: JPG o WebP de máx. 1600 px y ~300 KB, sin datos de ubicación GPS.
2. En `data/medios.json`, en la entrada de esa foto, escribe el `espacio` (lista en `espacios`), una `descripcion` breve y cambia `"publicar": true`.
3. Hasta entonces el espacio muestra «Fotografía por publicar».

**Testimonios**: sube `img/testimonios/<nombre>.jpg` (ver `img/testimonios/LEEME.md`); la foto aparece sola.

**Proyectos de tesis**: agrega un objeto en `tesis/proyectos.json` (el campo `_info` describe cada dato).

**Textos en inglés**: todo texto con `data-i18n="N"` tiene su traducción en `data/traducciones-en.js` con la clave `"N"`.

**Plan de estudios**: fuente, mapa curricular oficial UDEM (Mapa_Curricular_LAED.pdf). Solo materias propias de LAED, sin tronco común.

## Comunidad LAED

Las secciones con acceso (Bolsa, ExLAED, Prácticas, Guías, Actualiza tus datos) están apagadas: `COMUNIDAD_ACTIVA = false` en `laed-ui.js` muestra sus accesos como «Próximamente». Su código está en la rama `comunidad-laed`.

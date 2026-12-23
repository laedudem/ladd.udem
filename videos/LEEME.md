# Videos

Para cambiar un video, sube el nuevo **con el mismo nombre** y reemplaza al anterior (MP4 H.264 y, si es posible, también WebM). Sin audio.

| Archivo | Dónde aparece | Recomendado |
| --- | --- | --- |
| `../LaedWeb.mp4` / `.webm` (en la raíz) | Encabezado | Horizontal 1920 px, máx. ~10 MB |
| `cta-final.mp4` / `.webm` | Llamado final «Tu historia empieza aquí» (computadora y iPad) | Horizontal 1920 px, máx. ~10 MB |
| `cta-final-movil.mp4` | El mismo llamado final en teléfonos (hasta 767 px) | Misma toma a 960 px, ~2 MB |
| `Campo-Animacion-2d.mp4`, `Campo-Animacion-3D-Vfx`, `Campo-Videojuegos`, `Campo-Cinematics`, `Campo-Efectos-Simulacion`, `Campo-Tecnologia-Pipelines`, `Campo-Experiencias-inmersivas`, `Campo-Emprendimiento` | Tarjetas de Campo profesional | Vertical 3:4 o 4:5, máx. ~2 MB |
| `festivales.mp4` / `.webm` (aún no existe) | Fondo de Festivales | Al subirlo, cambia `data-video="off"` por `data-video="on"` en `index.html` |

## Portadas (`portadas/`)

Cada video de Campo profesional y del llamado final tiene una imagen de portada con el mismo nombre en `portadas/` (ej. `portadas/Campo-Videojuegos.jpg`, `portadas/cta-final.jpg`). Es el primer cuadro del video: se ve mientras carga y cuando el teléfono no reproduce videos automáticamente (modo de ahorro de batería o de datos). **Si reemplazas un video, reemplaza también su portada** con un cuadro del nuevo video.

Si cambias `cta-final.mp4`, genera también `cta-final-movil.mp4` (la misma toma a 960 px de ancho, sin audio).

Las mayúsculas cuentan: `Campo-Videojuegos.mp4` y `campo-videojuegos.mp4` son archivos distintos.

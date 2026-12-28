# PROMO-LADV

Sitio de admisiones de la Licenciatura en Animación y Efectos Digitales (LAED) · UDEM.
Se publica solo con GitHub Pages desde la rama `main`: https://laedudem.github.io/ladd.udem/
Cada cambio que subas aparece en el sitio en 1 o 2 minutos.

## Carpetas

```
index.html                 La página
LaedWeb.mp4 / .webm        Video del encabezado
img/                       Imágenes, una carpeta por sección
  destacados/              Plan de estudios · imagen destacada de cada etapa     → se muestran solas
  visitas/                 Experiencias internacionales · visitas a estudios     → se muestran solas
  eventos/                 Experiencias internacionales · LightBox, Pixelatl…    → se muestran solas
  testimonios/             Fotos de «Lo que dicen nuestros estudiantes»          → se muestran solas
  software/                Herramientas de la industria: logos + catalogo.json   → se muestran solas
  galeria/                 Galería de trabajos de alumnos: imágenes + galeria.json      → se muestran solas
  proyectos-destacados/    Proyectos destacados (2D, 3D, Videojuegos): portadas + proyectos.json → se muestran solos
  festivales/ estudios/ convenios/ proyectos/ logos/   (igual que en el repositorio original)
  originales/              Fotos tal como se subieron, de respaldo (el sitio no las usa)
logos/                     Logos institucionales
videos/                    Videos de Campo profesional y del llamado final
tesis/proyectos.json       Proyectos de tesis del carrusel
alumnos/                   Comunidad · Guías y herramientas (aún sin publicar)
  referencias/             Referencias de VFX: página con acceso (los datos no se publican)
codigo/                    Estilos y programación. No hace falta tocarlo para actualizar contenido
```

Las carpetas marcadas «se muestran solas» tienen un `LEEME.md` que dice exactamente qué nombre ponerle a cada archivo.

## Cómo actualizar

| Quiero… | Qué hago |
| --- | --- |
| Agregar una foto de visita o evento | Súbela a `img/visitas/` o `img/eventos/` con el nombre del espacio libre (ej. `pixelatl-04.jpg`). Ver el `LEEME.md` de la carpeta. |
| Poner la imagen destacada de una etapa | Súbela a `img/destacados/` como `fundamentos.jpg`, `estudio.jpg` o `avanzados.jpg`. |
| Agregar un programa a Herramientas | Sube su logo a `img/software/` y regístralo en `img/software/catalogo.json`. Ver `img/software/LEEME.md`. |
| Cambiar la foto de un testimonio | Súbela a `img/testimonios/` con el nombre de la persona (ver su `LEEME.md`). |
| Cambiar una imagen o video que ya existe | Sube el archivo nuevo **con el mismo nombre y en la misma carpeta**; reemplaza al anterior. |
| Poner el video de un proyecto de tesis | En `index.html`, sección «Proyectos de tesis», pega el enlace dentro de `data-video=""` del proyecto (ver abajo). |
| Agregar un proyecto de tesis | Llena uno de los espacios de `tesis/proyectos.json` (ver «Proyectos de tesis» abajo). |
| Agregar un trabajo a la Galería | Sube la imagen a `img/galeria/` y regístrala en `img/galeria/galeria.json`. Ver `img/galeria/LEEME.md`. |
| Agregar un proyecto a Proyectos destacados | Sube la portada a `img/proyectos-destacados/` y regístrala en `proyectos.json` de esa carpeta. Ver `img/proyectos-destacados/LEEME.md`. |
| Agregar una referencia de VFX | Copia un bloque en `alumnos/referencias/referencias.json`. Ver `alumnos/referencias/LEEME.md`. |

**Para subir archivos en GitHub:** abre la carpeta → *Add file* → *Upload files* → arrastra el archivo → *Commit changes*.
**Para editar un .json:** ábrelo → ícono de lápiz → edita → *Commit changes*. Si falta una coma o una comilla, GitHub lo marca en rojo.

**Video de tesis:** cada proyecto empieza así en `index.html` (busca el título, p. ej. `Krisper`, y sube unas líneas):

```html
<article class="tc-slide tes-vacio" data-video="" data-portada="" data-breakdown="" …>
```

- `data-video`: enlace de **YouTube** (`https://www.youtube.com/watch?v=…` o `https://youtu.be/…`), **Vimeo** (`https://vimeo.com/…`), **Google Drive** (compartido como «Cualquier persona con el enlace») o un archivo subido al repositorio (`./videos/tesis/kisper.mp4`).
- `data-portada` (opcional): imagen de portada, p. ej. `./img/tesis/kisper.jpg` (16:9, 1600 px). Con YouTube, si se deja vacío, se usa la miniatura del video.
- `data-breakdown` (opcional): enlace al que lleva «Conoce más».

Ejemplo: `data-video="https://youtu.be/AbCdEfGhIjK" data-portada="" data-breakdown=""`. Al tocar la portada el video se reproduce dentro de la tarjeta y se detiene al pasar a otro proyecto.

**Fotos:** JPG o WebP, máximo 1600 px de ancho y unos 300 KB. Las fotos de celular pesan mucho y guardan la ubicación GPS; antes de subirlas pásalas por https://squoosh.app (elige JPG, ancho 1600). Las fotos HEIC de iPhone no se ven en Chrome: conviértelas a JPG.

## Proyectos de tesis

Los 9 proyectos están escritos en `index.html`, sección «Proyectos de tesis»: Krisper, Sirenas Atropelladas, Pepe Pincho, You know my name, Escape of the tortured Artist, Echoes of the Tree, A Hellish Show, Proyecto Ánima e Imaginarium. Cada uno es un bloque `<article class="tc-slide" …>` con su video en `videos/` y su portada en `img/tesis/` (para los últimos seis, la portada es un cuadro de su propio video; súbela de nuevo con el mismo nombre para cambiarla).

**Agregar un proyecto:** copia un bloque `<article class="tc-slide" …>` … `</article>` completo, pégalo después del último y cambia video, portada, etiqueta, título y ficha. Los campos sin dato se dejan como `<dd data-i18n="399">Por publicar</dd>`. El contador y los puntos se actualizan solos.

También puedes agregar proyectos sin tocar el HTML en `tesis/proyectos.json` (6 espacios vacíos): un espacio con `"titulo"` aparece después de los del HTML; un título que ya está en el HTML no se repite.

Agregar elementos nuevos a Festivales, Egresados trabajando en, Convenios o Historias de éxito sí requiere editar `index.html`; reemplazar una imagen existente, no.

## Comunidad LAED

**Referencias de VFX** (`alumnos/referencias/`) es parte de Guías y herramientas; está publicada con acceso: nadie entra hasta que se den de alta las cuentas (`codigo/js/laed-firebase-config.js`). El listado `referencias.json` no se sube al sitio hasta entonces, porque se podría abrir por su dirección directa. La página de Guías todavía no se publica; en el menú aparece como «Próximamente».

Bolsa, ExLAED, Prácticas, Guías y Actualiza tus datos están apagadas (`COMUNIDAD_ACTIVA = false` en `codigo/js/laed-ui.js`); el sitio las muestra como «Próximamente». Su código está en la rama `comunidad-laed`.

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
  festivales/ estudios/ convenios/ proyectos/ logos/   (igual que en el repositorio original)
  originales/              Fotos tal como se subieron, de respaldo (el sitio no las usa)
logos/                     Logos institucionales
videos/                    Videos de Campo profesional y del llamado final
tesis/proyectos.json       Proyectos de tesis del carrusel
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

Krisper, Sirenas Atropelladas y Pepe Pincho están escritos en `index.html` (instrucciones de video arriba). Los demás proyectos se agregan en **`tesis/proyectos.json`**, que ya tiene 6 espacios preparados. Un espacio con `"titulo": ""` no se publica; en cuanto le escribes un título, aparece en el carrusel después de los tres anteriores, con la misma tarjeta, reproducción de video y «Conoce más».

```json
{ "titulo": "Nombre", "tipo": "Teaser de animación 3D", "director": "Nombre del director o integrantes",
  "descripcion": "", "disciplina": "Producción de animación 3D para Cine/TV", "software": ["Autodesk Maya", "Nuke"],
  "anio": 2026, "portada": "./img/tesis/nombre.jpg", "video": "https://youtu.be/…", "breakdown": "" }
```

- Campos vacíos se muestran como «Por publicar». No escribas matrículas.
- `video` acepta YouTube, Vimeo, Google Drive («Cualquier persona con el enlace») o `./videos/nombre.mp4`. Sin portada ni video, la tarjeta muestra «Video y portada por publicar».
- Para más de 6 proyectos, copia una línea `{ … }` completa (con su coma).

Agregar elementos nuevos a Festivales, Egresados trabajando en, Convenios o Historias de éxito sí requiere editar `index.html`; reemplazar una imagen existente, no.

## Comunidad LAED

Bolsa, ExLAED, Prácticas, Guías y Actualiza tus datos están apagadas (`COMUNIDAD_ACTIVA = false` en `codigo/js/laed-ui.js`); el sitio las muestra como «Próximamente». Su código está en la rama `comunidad-laed`.

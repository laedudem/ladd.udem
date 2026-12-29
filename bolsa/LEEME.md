# Bolsa de trabajo · Comunidad LAED

Solo para **ExLAED** (decisión de la coordinación, 28 de diciembre de 2026). Los alumnos usan Prácticas profesionales a partir de 7.º semestre.

## Qué hay en la página

| Parte | Dónde vive | Quién la ve |
| --- | --- | --- |
| Vacantes | `catalogos/vacantes` en Firestore; lo publica cada día `.github/workflows/actualizar-vacantes.yml` | ExLAED con sesión |
| Mis postulaciones | `postulaciones/{uid}/items/{id}` | Solo la persona dueña |
| Cover letter (versiones) | `cartas/{uid}/versiones/{id}` | Solo la persona dueña |
| Guía para postularse | En la página (`index.html`), con sus fuentes | ExLAED con sesión |

Ni otros miembros ni la administración pueden leer o cambiar el seguimiento de postulaciones o las cartas de alguien: lo garantizan las reglas de Firestore (`comunidad/firestore.rules`) y lo comprueban las pruebas con varias cuentas (`comunidad/test/reglas.test.mjs`).

## Archivos

- `index.html`: la página, sus estilos y el filtrado de vacantes.
- `bolsa-personal.js`: lectura y escritura del seguimiento de postulaciones y de las cartas (Firestore; en demostración, solo en memoria).
- `bolsa-herramientas.js`: interfaz del seguimiento de postulaciones, la herramienta de cover letter (plantillas fijas en inglés y español) y el PDF.
- `../codigo/vendor/jspdf/`: jsPDF 2.5.2 (licencia MIT), se carga solo al descargar un PDF.

## Bitácora

- Estados: Por aplicar, Aplicado, En revisión, Entrevista, Seleccionado, Rechazado.
- Cada cambio de estado se agrega al historial con su fecha (máximo 60 entradas; las reglas no dejan borrarlo).
- No se duplican: cada vacante de la bolsa tiene un id fijo, y una postulación manual usa empresa + puesto.

## Cover letter

- La plantilla está en el código y nunca se modifica: cada persona edita una copia en su editor y guarda sus versiones.
- Estructura tomada de la guía: una página, puesto y estudio, por qué ese estudio, contribución concreta, enlace al reel, ubicación y disponibilidad.
- PDF tamaño carta, márgenes de 1 pulgada, Helvetica 11 pt.

## Fuentes de vacantes

- La hoja comunitaria «Animation/VFX/Game Industry Job Postings».
- 41 portales oficiales de estudios (`scripts/fuentes-estudios.mjs`). 21 se agregaron el 28/12/2026 después de sondearlos en vivo con `scripts/sondear-fuentes.mjs`.
- Las vacantes verificadas por LAED (`vacantes-curadas.json` en la carpeta privada de Drive).

## Limitaciones conocidas

- Las reglas de Firestore no pueden contar documentos: no hay un tope de postulaciones o cartas por persona, solo de tamaño por documento.
- El PDF usa Helvetica: caracteres fuera del alfabeto latino (por ejemplo, emojis) no se imprimen.
- El texto de las cartas y las notas no admite `< > { } \` (las reglas los rechazan y la página los quita).
- Algunos portales limitan las consultas (Workday de Activision Blizzard y Paramount responden 429 a veces): se reintenta y, si sigue fallando, se conservan sus vacantes del día anterior.
- No se leen LinkedIn ni ArtStation: no tienen una API pública para leer vacantes.
- Las vacantes de los portales nuevos solo aparecen cuando son de nivel inicial o aceptan candidatos de México, LATAM o de todo el mundo, y tienen menos de 30 días.

## Galería «Reels de quienes van empezando»

- Datos en `galeria-reels.js` (arreglo `REFERENCIAS`): 36 reels y portafolios de estudiantes, recién egresados y artistas en busca de su primer puesto, en las 23 disciplinas de `DISCIPLINAS`. Para agregar o quitar una referencia se edita ese arreglo.
- Criterio: cada enlace se abrió y verificó en diciembre de 2026; el nivel es el que declara la persona o su escuela; no se incluyó a nadie cuyo nivel no estuviera declarado ni videos cuyo autor no coincidiera.
- Miniaturas: las publica cada plataforma (oEmbed de Vimeo y YouTube, portadas de ArtStation, imagen de The Rookies o de ArtCenter). Si una deja de cargar, la tarjeta muestra las iniciales de la disciplina.
- Visor: los reels de Vimeo y YouTube se reproducen dentro del sitio en una ventana (Vimeo con `dnt=1`, YouTube con `youtube-nocookie.com`); el iframe se carga solo al abrir y se elimina al cerrar.
- Limitaciones: ArtStation, The Rookies, ArtCenter y Behance no permiten mostrarse dentro de otro sitio, así que esos portafolios se abren en una pestaña nueva. Algunas imágenes de origen son pesadas (The Rookies solo ofrece 1400 px); se cargan de forma diferida. Los enlaces pueden cambiar si sus autores editan o retiran el trabajo: conviene revisarlos cada semestre.

## Prácticas profesionales (internships)

La pestaña **Prácticas profesionales** muestra solo las vacantes con nivel `Internship` que no están vencidas y que aceptan candidatos en México por escrito o son en México (`mx: "g"`). Las que no lo aclaran (`mx: "y"`, «Ubicación por confirmar») o piden permiso de trabajo en otro país (`mx: "r"`) no aparecen en esa pestaña. Las prácticas para alumnos, con la validación completa de requisitos, están en `practicas/` (pestaña Vacantes de prácticas).

Para agregar una práctica en `vacantes-curadas.json`, usa `nivel: "Internship"` y el campo `pago` con uno de estos formatos: `Pagada · monto`, `No pagada` o `No especificado`. Abre siempre la publicación original antes de marcar `verif: true`; un puesto junior no se registra como práctica.

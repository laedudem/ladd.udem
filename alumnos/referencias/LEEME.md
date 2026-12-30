# Referencias de VFX (Guías y herramientas)

Página pública: `alumnos/referencias/index.html`. Todo el contenido está en `referencias.json`; no hace falta tocar código.

La página usa el mismo armazón que el resto de Comunidad LAED (menú superior, encabezado `c-head`, pie `c-foot`). Se llega desde Guías y herramientas: submenú del encabezado («Referencias de VFX»), recurso destacado `referencias-vfx` de `biblioteca.json` y tarjeta 07 de admisiones. La miga de pan y el pie regresan a Guías.

## Acceso

- La página pide cuenta (`laed-auth.js`). Mientras `enabled` sea `false` en `laed-firebase-config.js`, en el sitio publicado no entra nadie; en `localhost` hay una demostración para probar.
- `referencias.json` no está en la rama `main`. GitHub Pages no puede proteger un archivo: quien tenga su dirección lo abre sin cuenta.
- Pueden entrar alumno, egresado (ExLAED) y profesor. En Firestore el listado se publica como `catalogos/referencias` con audiencia `alumno`, `exlaed` y `profesor` (lo sube `cargarCatalogos` del procesador).
- Al dar de alta las cuentas: configurar Firebase, servir el listado desde ahí con reglas que pidan sesión y cambiar `enabled` a `true`.

## Qué entra y qué no

- Entra: proyectos publicados (película, serie, animación, videojuego o comercial), en el canal original del estudio o artista que hizo el trabajo.
- Cada ficha debe mostrar VFX en una secuencia, escena o gameplay: magia, partículas, fuego, agua, humo, explosiones, destrucción, simulaciones, atmósfera o shaders.
- De videojuegos entran gameplays, demos de habilidades y reels de VFX en tiempo real de quien hizo los efectos. Una cinemática entra solo si el efecto es protagonista.
- No entran breakdowns dedicados solo a modelos, personajes, criaturas, props, wireframes o topología, ni entrevistas donde el efecto casi no se ve.
- No entra: escuelas, cursos, mentorías, tutoriales, charlas de fabricantes, prácticas personales, copias en canales de terceros ni reels generales sin un proyecto.
- Un video se registra una sola vez. Una obra puede repetirse si otro estudio publicó su propia parte.

La clasificación por elemento y efecto se adaptó de Game Effect Reference (Rinban Academy); ninguno de sus contenidos se usa aquí.

## Agregar una referencia

1. Abre `referencias.json`, copia un bloque completo de `"referencias"` (de `{` a `}`) y pégalo donde quieras que aparezca. El orden del archivo es el orden de la página.
2. Cambia los datos:

| Campo | Qué lleva |
| --- | --- |
| `id` | Nombre corto único, sin espacios ni acentos (`arcane-humo`). No lo cambies después: se usa en los enlaces y en las guardadas. |
| `titulo` / `titulo_en` | Qué efecto se ve, no el nombre del video. |
| `obra` (y `obra_en` si cambia en inglés) | Película, serie, juego o herramienta. |
| `canal` | Estudio o artista que publica el video en su propio canal. |
| `youtube` | Los 11 caracteres después de `watch?v=`. |
| `medio`, `estilo` | Un solo `id` de `"clasificacion"`. |
| `elemento`, `efecto`, `ambito` | Lista de `id`; el primero es el principal. |
| `observa` / `observa_en` | Una frase que diga qué efecto se ve y en qué fijarse. Solo lo que se comprueba en el video o en su descripción oficial; en juegos, aclara si es gameplay, reel o cinemática. |
| `momentos` (opcional) | Segundo exacto (`t`) y descripción en español e inglés. |
| `cuadro` (opcional) | `1`, `2` o `3`: fotograma del video que se usa como miniatura cuando la portada es un logotipo o no muestra el efecto. |
| `inicio` (opcional) | Segundo en que empieza el video. |

3. Revisa antes de subir: que el canal sea del estudio o artista que hizo el trabajo, que permita insertarse, y que el momento muestre lo que dice la ficha.

## Agregar una categoría o un sinónimo

En `"clasificacion"`, agrega `{"id": "…", "es": "…", "en": "…"}` al grupo que corresponde. En `"sinonimos"` van otras palabras que la búsqueda debe entender, por ejemplo «llamarada» para Fuego.

## Cómo filtra

- Elemento, estilo y «para qué sirve»: suman opciones (fuego **o** agua).
- Estudio y obra: suman opciones y se arman solos con los datos de cada ficha.
- Tipo de efecto: exige todas (explosión **y** humo).
- Los filtros quedan en la dirección, así que un profesor puede compartir una búsqueda: `alumnos/referencias/#medio=cine&elemento=fuego`. Con `#ref=nitsa` se abre una ficha.

## Probar en tu computadora

Desde la carpeta principal del repositorio: `python3 -m http.server 8000` y abre `http://localhost:8000/alumnos/referencias/`. Con doble clic en el archivo no funciona, porque el navegador bloquea la lectura del JSON.

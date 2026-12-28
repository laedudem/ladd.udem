# Referencias de VFX (Guías y herramientas)

Página pública: `alumnos/referencias/index.html`. Todo el contenido está en `referencias.json`; no hace falta tocar código.

## Qué entra y qué no

- Entra: proyectos publicados (película, serie, animación, videojuego o comercial), en el canal original del estudio o artista que hizo el trabajo.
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
| `observa` / `observa_en` | Una o dos frases que digan qué estudiar. |
| `momentos` (opcional) | Segundo exacto (`t`) y descripción en español e inglés. |
| `inicio` (opcional) | Segundo en que empieza el video. |

3. Revisa antes de subir: que el canal sea del estudio o artista que hizo el trabajo, que permita insertarse, y que el momento muestre lo que dice la ficha.

## Agregar una categoría o un sinónimo

En `"clasificacion"`, agrega `{"id": "…", "es": "…", "en": "…"}` al grupo que corresponde. En `"sinonimos"` van otras palabras que la búsqueda debe entender, por ejemplo «llamarada» para Fuego.

## Cómo filtra

- Elemento, estilo y «para qué sirve»: suman opciones (fuego **o** agua).
- Estudio y obra: suman opciones y se arman solos con los datos de cada ficha.
- Tipo de efecto: exige todas (explosión **y** humo).
- Los filtros quedan en la dirección, así que un profesor puede compartir una búsqueda: `alumnos/referencias/#medio=cine&elemento=fuego`. Con `#ref=anaxa` se abre una ficha.

## Probar en tu computadora

Desde la carpeta principal del repositorio: `python3 -m http.server 8000` y abre `http://localhost:8000/alumnos/referencias/`. Con doble clic en el archivo no funciona, porque el navegador bloquea la lectura del JSON.

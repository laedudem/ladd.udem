# Proyectos destacados

La sección «Proyectos destacados» del sitio se arma sola con el archivo `proyectos.json` de esta carpeta. No hace falta tocar `index.html`.

## Agregar un proyecto

1. **Sube la portada** a esta carpeta: imagen 16:9 de unos 1600 px de ancho, de preferencia `.webp` o `.jpg` (ej. `corto-2d-01.webp`).
2. **Si el video es un archivo**, súbelo también aquí (`.mp4`). Si está en YouTube o Vimeo, solo copia el enlace.
3. **Abre `proyectos.json`** (ícono de lápiz en GitHub), copia el bloque `"_ejemplo"` y pégalo dentro de `"proyectos": [ ]`. Si ya hay proyectos, sepáralos con una coma.
4. **Llena los campos** y guarda (Commit changes). El sitio se actualiza en uno o dos minutos.

Ejemplo:

```json
"proyectos": [
  {"categoria": "2d", "titulo": "Título del corto", "titulo_en": "", "equipo": "Dirección: Nombre Apellido", "anio": "2026", "portada": "corto-2d-01.webp", "video": "https://www.youtube.com/watch?v=XXXXXXXXXXX", "sinopsis": "Una o dos frases sobre la historia.", "sinopsis_en": "", "software": "Toon Boom Harmony, After Effects", "selecciones": ["Selección oficial, Festival X 2026"], "enlace": "", "evaluacion": "", "principal": true}
]
```

## Campos

| Campo | Obligatorio | Qué poner |
| --- | --- | --- |
| `categoria` | Sí | `2d`, `3d` o `videojuegos` |
| `titulo` | Sí | Título del proyecto. Sin título no se publica |
| `titulo_en` | No | Título en inglés; si se deja vacío se usa el mismo |
| `equipo` | No | Dirección o equipo, tal como debe aparecer |
| `anio` | No | Año |
| `portada` | No | Imagen de la tarjeta (en esta carpeta). Sin portada, la tarjeta muestra un fondo neutro con el título |
| `video` | No | YouTube, Vimeo o `./img/proyectos-destacados/archivo.mp4`. La tarjeta muestra «Video» y la vista ampliada lo reproduce |
| `sinopsis` / `sinopsis_en` | No | Texto breve para la vista ampliada |
| `software` | No | Programas usados, separados por comas |
| `selecciones` | No | Festivales, selecciones o premios: `["Festival X 2026", "Premio Y"]` |
| `enlace` | No | Página externa: Steam, itch.io, Vimeo, portafolio |
| `evaluacion` | No | Si el proyecto también está en «Proyectos de evaluación final», escribe su título exacto: la tarjeta abrirá esa ficha en lugar de repetirla |
| `principal` | No | `true` para que sea la tarjeta grande de su categoría. Si ninguno lo tiene, el primero de la categoría es el principal |

## Categorías y espacios

En `"categorias"` están las tres pestañas. `espacios` es cuántos lugares «Proyecto por publicar» se muestran mientras una categoría no tiene proyectos. Cuando agregas el primer proyecto de una categoría, los espacios de esa categoría desaparecen.

Para agregar otra categoría en el futuro, copia una línea de `"categorias"` con una `clave` nueva y úsala en el campo `categoria` de sus proyectos.

## Cómo se ve

- Tres pestañas: Cortometrajes 2D, Cortometrajes 3D y Videojuegos, con el número de proyectos de cada una.
- La primera tarjeta (o la marcada como `principal`) es grande; las demás van en cuadrícula de 3 columnas en PC, 2 en iPad y 1 en móvil.
- Al abrir una tarjeta aparecen la portada, el botón para reproducir el video, la ficha (equipo, año, software, selecciones) y flechas para pasar al proyecto anterior o siguiente de la misma categoría.

# Herramientas de la industria · logos y datos

La sección **Herramientas de la industria** se arma completa con dos cosas de esta carpeta:

1. **Los logos**: archivos de imagen en `img/software/`.
2. **Los datos**: `catalogo.json`, la lista de programas (nombre, categoría, logo y descripción en español e inglés). El sitio los muestra **en el mismo orden** que tienen en este archivo.

No hace falta tocar `index.html` ni ningún archivo de `codigo/`.

> Antes la lista estaba repartida: 9 programas escritos dentro del HTML y 6 más en este catálogo, y los logos se asociaban por un nombre especial que generaba otro archivo automático (`logos.json`). Ahora todo sale de `catalogo.json`.

## Agregar un programa

**1. Sube el logo** a esta carpeta (*Add file → Upload files*).

| | |
| --- | --- |
| Formato | PNG con fondo transparente (o SVG o WebP) |
| Tamaño | Cuadrado, 256 × 256 px (mínimo 96 × 96). En el sitio se ve a 44 × 44 px |
| Peso | Máximo 100 KB |
| Color | Pensado para fondo oscuro: logo claro o a color, nunca negro |
| Nombre | Minúsculas, sin acentos ni espacios, palabras separadas con `-`. Ej.: `blender.png`, `davinci-resolve.png` |

**2. Regístralo en `catalogo.json`** (ícono de lápiz). Copia el bloque de `"_ejemplo"` que está al inicio del archivo y pégalo dentro de `"software"`, en la posición donde quieres que aparezca:

```json
    {
      "slug": "blender",
      "nombre": "Blender",
      "categoria": "3d-y-animacion",
      "logo": "blender.png",
      "es": "Modelado, animación y render de código abierto",
      "en": "Open-source modeling, animation and rendering"
    },
```

| Campo | Qué es |
| --- | --- |
| `slug` | Identificador único, mismo estilo que el nombre de archivo (`blender`) |
| `nombre` | Como se escribe en el sitio (`Blender`) |
| `categoria` | Una de las categorías de la lista `"categorias"` (abajo) |
| `logo` | Nombre exacto del archivo que subiste, con su extensión. Vacío (`""`) = se muestra un monograma con las iniciales |
| `es` / `en` | Descripción breve en español e inglés |

Cuida las comas: cada bloque `{ … }` termina en `,` excepto el último de la lista.
En 1 o 2 minutos el programa aparece en el sitio. Si el nombre del logo está mal escrito o el archivo aún no se sube, se ve el monograma en su lugar.

## Cambiar un logo existente

Sube el archivo nuevo **con el mismo nombre** que indica su campo `logo` (por ejemplo `fx-y-simulacion--houdini.png`) y reemplaza al anterior. Los programas que hoy no tienen logo (Katana, Arnold, RenderMan, Nuke, After Effects y Perforce) solo necesitan que subas el archivo y escribas su nombre en `"logo"`.

## Categorías

| `categoria` | Se muestra como |
| --- | --- |
| `3d-y-animacion` | 3D y animación |
| `escultura-digital` | Escultura digital |
| `texturizado` | Texturizado y materiales |
| `fx-y-simulacion` | FX y simulación |
| `tiempo-real` | Tiempo real y entornos |
| `animacion-2d` | Animación 2D |
| `look-dev-e-iluminacion` | Look dev e iluminación |
| `motores-de-render` | Motores de render |
| `composicion` | Composición |
| `motion-graphics` | Motion graphics |
| `control-de-versiones` | Control de versiones |

Para una categoría nueva, agrega una línea en `"categorias"` con su `id`, `es` y `en`.

Los campos `documentacion`, `modulos` y `canales` de algunos programas los usa la sección Guías para alumnos (Comunidad LAED); puedes dejarlos como están.

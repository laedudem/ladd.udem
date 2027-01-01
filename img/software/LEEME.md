# Herramientas de la industria · logos y datos

Todo lo de la sección **Herramientas de la industria** vive en esta carpeta:

- **Logos:** `img/software/` (esta carpeta).
- **Datos:** `img/software/catalogo.json`: nombre, categoría, logo y descripción en español e inglés de cada programa. El sitio los muestra **en el mismo orden** que tienen en este archivo.

No hace falta tocar `index.html` ni ningún archivo de `codigo/`.

## Formato de los logos

| | |
| --- | --- |
| Formato | SVG, o PNG con fondo transparente (también WebP) |
| Tamaño | Cuadrado, 256 × 256 px recomendado (mínimo 96 × 96). En el sitio se ve en una caja de 44 × 44 px |
| Proporción | Se ajusta sin deformarse: un logo horizontal se ve completo y centrado. Deja poco margen alrededor |
| Peso | Máximo 100 KB |
| Color | Pensado para fondo oscuro: logo claro o a color, nunca negro |
| Nombre | Recomendado: el **slug** del programa + extensión, en minúsculas y sin espacios (`blender.png`). Se aceptan espacios si el nombre se escribe igual en `"logo"` |

## Logos actuales

Cada programa usa el archivo que indica su campo `"logo"` en `catalogo.json`:

| Programa | Archivo |
| --- | --- |
| Houdini | `houdini.png` |
| Autodesk Maya | `maya.png` |
| Blender | `blender.png` |
| Maxon ZBrush | `zbrush.png` |
| Adobe Substance Painter | `painter.png` |
| Adobe Substance Designer | `designer.png` |
| Marvelous Designer | `marvelous.png` |
| Unreal Engine 5 | `unreal.png` |
| ToonBoom Harmony | `toonBoom Harmony.png` |
| SpeedTree | `speedtree.png` |
| Katana | `katana.png` |
| Arnold | `arnold.png` |
| RenderMan | `renderman.png` |
| Nuke | `nuke.png` |
| Adobe After Effects | `After Effects.png` |
| Perforce | `perforce.png` |
| Gaea | `gaea.png` · **pendiente de subir**: mientras no exista, la tarjeta muestra el monograma |

Para **cambiar** un logo, sube el archivo nuevo con el mismo nombre y reemplaza al anterior.
Sin usar en la sección: `ST_Square_Green-1.png` (otra versión de SpeedTree) y los archivos antiguos `categoria--programa.png`.

## Agregar un programa nuevo

**1. Sube su logo** a esta carpeta con el nombre `<slug>.png`, por ejemplo `blender.png`.

**2. Regístralo en `catalogo.json`** (ícono de lápiz en GitHub). Copia el bloque `"_ejemplo"` del inicio del archivo y pégalo dentro de `"software"`, en el lugar donde quieres que aparezca:

```json
    {
      "slug": "blender",
      "nombre": "Blender",
      "categoria": "3d-y-animacion",
      "logo": "",
      "es": "Modelado, animación y render de código abierto",
      "en": "Open-source modeling, animation and rendering"
    },
```

| Campo | Qué es |
| --- | --- |
| `slug` | Identificador único en minúsculas y con guiones. Es también el nombre del logo (`blender` → `blender.png`) |
| `nombre` | Como se escribe en el sitio |
| `categoria` | Una de la tabla de abajo |
| `logo` | Déjalo vacío (`""`) si el logo se llama como el slug. Solo escribe un nombre si el archivo se llama distinto. Escribe `"-"` si el programa todavía no tiene logo: se muestran sus iniciales sin buscar archivos |
| `es` / `en` | Descripción breve en español e inglés |

Cuida las comas: cada bloque `{ … }` termina en `,` excepto el último. GitHub marca en rojo si falta alguna.
Si el logo aún no se sube, se muestra un monograma con las iniciales (por ejemplo **BL**) y se reemplaza solo cuando subas el archivo.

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

Los campos `documentacion`, `modulos` y `canales` de algunos programas los usa Guías para alumnos (Comunidad LAED); déjalos como están.

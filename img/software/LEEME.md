# Logos de software · cómo agregarlos

Sube la imagen a esta carpeta (`img/software/`) con este nombre:

```
<categoria>--<software>.<png | svg | webp>
```

- Todo en **minúsculas**, sin acentos, sin espacios; las palabras se separan con `-`.
- **Dos guiones** (`--`) separan la categoría del software.
- Formato recomendado: SVG, o PNG/WebP cuadrado de 256 × 256 px con fondo transparente, máx. 100 KB.

| Categoría (`categoria`) | Ejemplo de archivo |
| --- | --- |
| `3d-y-animacion` | `3d-y-animacion--maya.png` |
| `escultura-digital` | `escultura-digital--zbrush.png` |
| `texturizado` | `texturizado--substance-painter.png` |
| `fx-y-simulacion` | `fx-y-simulacion--houdini.png` |
| `tiempo-real` | `tiempo-real--unreal-engine.png` |
| `animacion-2d` | `animacion-2d--harmony.png` |
| `look-dev-e-iluminacion` | `look-dev-e-iluminacion--katana.png` |
| `motores-de-render` | `motores-de-render--arnold.png`, `motores-de-render--renderman.png` |
| `composicion` | `composicion--nuke.png` |
| `motion-graphics` | `motion-graphics--after-effects.png` |
| `control-de-versiones` | `control-de-versiones--perforce.png` |

## Qué pasa al subirlo

1. **Software que ya está en el catálogo** (los de la tabla): su logo aparece solo en la página de admisiones y en Guías. Mientras no tenga logo, se muestra un monograma con sus iniciales.
2. **Software nuevo** (por ejemplo `composicion--davinci-resolve.png`): la acción de GitHub *Índice de logos de software* lo agrega solo a `logos.json`, en su categoría, con el nombre sacado del archivo ("Davinci Resolve"). Tarda 1 o 2 minutos después del push.
3. **Categoría nueva** (por ejemplo `realidad-virtual--gravity-sketch.png`): se crea sola con el nombre "Realidad virtual".

## Opcional

Para cambiar cómo se escribe un nombre (por ejemplo "DaVinci Resolve"), agregar descripción o enlace a la documentación, añade el software en `catalogo.json`. No hace falta tocar ningún archivo `.js` ni `.html`.

No edites `logos.json` a mano: lo regenera `scripts/logos-software.mjs`.

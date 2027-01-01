# Cómo agregar recursos a la biblioteca de alumnos

La página **Guías y herramientas de soporte para tu trayectoria** (`alumnos/index.html`) se arma sola a partir de `alumnos/biblioteca.json`. Para publicar algo nuevo solo se agrega una entrada en ese archivo; no hay que tocar el diseño ni el código.

> **Profesores autorizados:** ya no necesitas GitHub para compartir un recurso. Si la coordinación te dio permiso de carga, entra con tu cuenta a *Guías y herramientas* y usa «Recursos de profesores»: subes un documento (PDF, Word, PowerPoint, Excel o texto, hasta 20 MB) o una imagen (hasta 10 MB), o pegas el enlace de un video de Google Drive u OneDrive; se genera su miniatura y la coordinación lo revisa antes de publicarlo. Desde ahí también editas, ordenas, reemplazas o eliminas tus recursos. Esta guía sigue sirviendo para la biblioteca curada de `biblioteca.json`.

## Tipos de recurso

| Tipo (`tipo`) | Qué es | Dónde vive |
| --- | --- | --- |
| `guia` | Guía breve paso a paso | `alumnos/guias/<nombre>.html` (usa `plantilla-guia.html`) o un sitio externo |
| `tutorial` | Tutorial más largo o externo | Enlace externo o página en `alumnos/guias/` |
| `video` | Video corto (máx. 3 min, MP4, máx. 25 MB) | `alumnos/videos/<nombre>.mp4` — se reproduce dentro de la página |
| `repositorio` | Proyecto o archivos de ejemplo en GitHub | Enlace al repositorio |
| `documentacion` | Documentación oficial de un software | Enlace externo |

## Plantilla de entrada

Copia este bloque dentro de la lista `"recursos"` de `biblioteca.json` (separado por coma del anterior):

```json
{
  "id": "maya-ciclo-caminata",
  "tipo": "video",
  "titulo": "Ciclo de caminata en 5 poses",
  "resumen": "Las poses clave de un ciclo de caminata y cómo hacer el loop en el Graph Editor.",
  "disciplinas": ["animacion3d"],
  "software": ["maya"],
  "nivel": "basico",
  "autor": "Prof. Nombre Apellido",
  "url": "./videos/maya-ciclo-caminata.mp4",
  "repo": "",
  "duracion": "3 min",
  "actualizado": "2027-01-20",
  "destacado": false,
  "secciones": []
}
```

### Valores permitidos

- **disciplinas**: `hardware`, `pipeline`, `render`, `modelado`, `texturizado`, `animacion3d`, `rigging`, `fx`, `animacion2d`, `concept`, `videojuegos`
- **software**: `unreal`, `maya`, `houdini`, `zbrush`, `painter`, `designer`, `marvelous`, `harmony`, `speedtree`
- **nivel**: `basico`, `intermedio`, `avanzado`, `todos`
- **url**: siempre `https://…` o una ruta del sitio (`./guias/…`, `./videos/…`). Cualquier otra cosa se ignora por seguridad.
- **secciones** (opcional): lista de `{ "titulo": "…", "ancla": "id-de-la-seccion" }` para enlazar directo a partes de una guía larga.

## Agregar una disciplina o un software nuevo

- Disciplina: agrega `{ "id": "...", "nombre": "...", "descripcion": "..." }` a `"disciplinas"`.
- Software: no hace falta tocar este archivo. Sube el logo a `img/software/` con la nomenclatura `<categoria>--<software>.png` (ver `img/software/LEEME.md`) y aparece solo en su categoría. Para que un recurso se filtre por ese software, usa su `slug` (el nombre del archivo después de `--`) en el campo `software` del recurso.

## Revisión antes de publicar

1. Valida que el JSON no tenga errores (por ejemplo en <https://jsonlint.com>).
2. Abre `alumnos/index.html` desde el sitio publicado o un servidor local y busca tu recurso.
3. Coordinación aprueba el cambio en GitHub (pull request).

No subas videos con audio o imágenes con derechos de terceros sin permiso, ni datos personales de alumnos.

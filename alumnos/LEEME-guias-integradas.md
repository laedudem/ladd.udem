# Guías integradas en Guías y herramientas

Tres guías de LAED, que antes vivían en sitios aparte de GitHub Pages, ahora forman parte de Guías y herramientas de Comunidad LAED:

| Guía | Página | Repositorio original |
| --- | --- | --- |
| Manual de hardware | `alumnos/hardware/` | `laedudem/HARDWARE-LAED` |
| Render en UE5: variables de consola de Movie Render Queue | `alumnos/unreal-render/` | `laedudem/UE-console-Variables` |
| Proyectos en UE5: nomenclatura y estructura de carpetas | `alumnos/unreal-estructura/` | `laedudem/Estructura-de-proyecto-Unreal-Engine` |

## Qué se conservó

- **Todo el contenido**: textos, tablas, comandos, valores, presets y datos de equipos, sin cambios.
- **La estructura** de secciones y sus anclas (`#lumen`, `#equipos`, …), que siguen funcionando.
- **La identidad de cada guía**: su paleta, su tipografía y su hero. Su CSS está en `alumnos/<guía>/<guía>.css`, acotado a `.rec-<guía>` para no mezclarse con Comunidad.
- **Las funciones originales**: botones «COPIAR», pestañas de etapas, fichas de equipos y comparador con filtros.

## Homologación con Comunidad LAED (30 dic 2026)

Las guías usan los mismos componentes que el resto de la plataforma; solo conservan su color.

| Pieza | Componente de Comunidad (`laed-comunidad.css`) |
| --- | --- |
| Encabezado (antes el hero de cada guía) | `.c-head` con `.c-miga`, `.c-eye`, `.c-title`, `.c-sub` y `.c-cifras` |
| Pasar entre guías | `.herr-nav` |
| Índice de secciones (antes lateral o barra propia) | `.c-subnav` con `.c-subnav-links` y grupos `.c-subnav-g`, fijo bajo la barra superior |
| Botones (comenzar, copiar, fabricante, tienda) | `.c-btn` y `.c-btn.ghost` |
| Etapas del manual de hardware | `.c-tabs` (con teclado: flechas, Inicio y Fin) |
| Tablas | `.c-tabla` |
| Filtros del comparador | `.c-select` |
| Pie | `.c-foot` |

- **Tipografía**: Bebas Neue (títulos), DM Sans (texto) y DM Mono (etiquetas y código), en lugar de Space Grotesk, Quicksand y Space Mono.
- **Radio**: 3 px (`--radius`) en tarjetas, bloques de código, etiquetas y avisos.
- **Fondos, bordes y textos**: los neutros de Comunidad.
- **Color de identidad** (`--accent` en encabezado, submenú, botones, pestañas, enlaces y foco):
  - Manual de hardware: `#a78bfa`;
  - Render en UE5: `#00e5ff`;
  - Proyectos en UE5: `#4f8eff`.

  Los colores de categoría del contenido (niveles, etiquetas, medidores) se conservan.
- **Sin accesos a GitHub**:
  - se quitaron el enlace «Repositorio de la guía» y los botones «Repositorio» de la biblioteca;
  - la biblioteca ya no muestra repositorio cuando la guía vive en Comunidad;
  - `biblioteca.json` ya no trae `repo` en estas entradas.

## Qué cambió para integrarlas

- **Navegación de Comunidad**: barra superior, ruta (Comunidad LAED / Guías y herramientas / guía), guías hermanas y pie de Guías y herramientas.
- **Índice propio de cada guía**: queda fijo bajo la barra de Comunidad y marca la sección que estás leyendo.
  - En tablet y móvil, el índice lateral de las guías de Unreal (antes desaparecía) es una barra deslizable.
  - El manual de hardware ya no usa menú de hamburguesa: sus secciones se deslizan.
- **Seguridad de Comunidad**: no permite scripts en línea. Los `onclick` y `onerror` se pasaron a `codigo/js/guia-recurso.js` (común) y a `alumnos/hardware/hardware.js`.
- **Imágenes**: las que estaban incrustadas en base64 (logos) son archivos en `alumnos/hardware/img/`.
- **Movimiento** homologado con Comunidad:
  - transiciones de 150 a 300 ms, sin `transition: all`;
  - el levantamiento de tarjetas al pasar el cursor solo ocurre con mouse;
  - el panel de cada etapa entra con un fundido breve;
  - con movimiento reducido no hay desplazamientos.
- **Detalles corregidos**:
  - la pestaña de etapa elegida queda marcada;
  - etiquetas y fichas ya no se cortan en móvil;
  - títulos h4 bajo h2 pasan a h3 (mismo aspecto);
  - las imágenes decorativas tienen `alt=""`;
  - la letra mínima es de 11 px.
- **Acceso**: con la cuenta de Comunidad (alumno, ExLAED o profesor), igual que Guías y herramientas. El contenido de estas guías ya es público en sus repositorios: la cuenta ordena la experiencia, no protege datos.

## Dónde aparecen

- **Guías y herramientas**: submenú del encabezado, guías destacadas y biblioteca. Las entradas `manual-hardware-laed`, `mrq-cvars` y `ue5-naming` de `biblioteca.json` apuntan a estas páginas.
- **Página de admisiones**: tarjetas 02, 03 y 04 de «Comunidad LAED». Mientras Comunidad esté apagada en el sitio publicado, se muestran como «Próximamente», igual que el resto.

## Para actualizar una guía

1. Edita el contenido en `alumnos/<guía>/index.html`, dentro de `<div class="rec … rec-<guía>">`.
2. Los estilos propios van en `<guía>.css`, siempre empezando con `.rec-<guía>`. Los ajustes de integración van en `codigo/css/guia-recurso.css`.
3. No agregues `onclick`, `onerror` ni `<script>` dentro del HTML: la política de seguridad los bloquea.

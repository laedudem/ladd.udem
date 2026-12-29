# Prácticas profesionales

Página para alumnos desde 7.º semestre y profesores. Tiene tres partes:

- **Estudios** (`practicas.js`): directorio de estudios (catálogo privado `estudios`) y solicitudes que el profesor revisa antes de que LAED las envíe.
- **Vacantes de prácticas** (`vacantes-practicas.js`): internships y prácticas publicados por estudios y agencias, actualizados cada mañana.
- **Mis solicitudes / Revisión de solicitudes**: seguimiento de cada solicitud.

## Vacantes de prácticas: cómo se actualizan

Todos los días, después de la bolsa de trabajo, `.github/workflows/actualizar-vacantes.yml` corre `scripts/actualizar-practicas.mjs`:

1. Reúne prácticas de tres fuentes: las verificadas por LAED (`practicas-curadas.json`, que la coordinación sube a la carpeta de catálogos en Drive), los portales oficiales de estudios (los de la bolsa y los programas universitarios de `PROGRAMAS`) y la hoja comunitaria de la industria.
2. Abre cada publicación original y lee ahí si acepta candidatos desde México, el pago, la fecha de cierre y los requisitos (estudios, disponibilidad, idioma, software, portafolio). La lógica está en `scripts/practicas-analisis.mjs` y sus pruebas en `scripts/test/practicas.test.mjs`.
3. Publica el resultado en `catalogos/practicas-vacantes` (solo lo leen alumnos y profesores con sesión).

Cada práctica se clasifica con criterios obligatorios (`clasificar` en `scripts/practicas-analisis.mjs`). No basta la palabra «Intern»: se leen los requisitos reales de la publicación.

| Clasificación | Qué significa | Dónde aparece |
|---|---|---|
| **Elegible** | Acepta estudiantes inscritos (lo dice por escrito); se puede hacer a distancia desde México, es en México o acepta candidatos de México por escrito; no exige permiso de trabajo, visa ni residencia en otro país; no exige título, ser egresado ni 2 años o más de experiencia; sigue abierta y su publicación responde. | Lista principal: es lo único que se muestra como oportunidad. |
| **Por confirmar** | Falta evidencia escrita de alguno de esos puntos (países que acepta, estudiantes, vigencia). | Lista aparte «Por confirmar», con lo que falta. No cuenta como disponible. |
| **No elegible** | Exige algo que excluye a un alumno de LAED, es presencial fuera de México sin aceptar candidatos de México, cerró o ya no existe. | Lista «No elegibles», con el motivo, solo como referencia. |

Además: un puesto Junior, Graduate o Entry Level nunca se convierte en práctica; no hay duplicados (misma URL o mismo estudio, puesto y país; manda la verificada por LAED).

## Estudios con convenio

Cada estudio con convenio y una opción abierta muestra **Solicitar prácticas aquí** en su tarjeta, en su ventana (una por opción si tiene varias) y en cualquier vacante de prácticas de ese estudio. El botón abre la solicitud que revisa el profesor; LAED la envía al contacto privado del estudio (`contactos-estudios.json` → `estudios_privado`), que nunca se muestra en la página. Los profesores ven el botón desactivado: solo los alumnos pueden solicitar.

## Agregar una práctica verificada a mano

Copia una entrada de `practicas-curadas.json`, cambia los datos y súbelo a la carpeta de catálogos en Drive (el procesador lo carga cada 30 minutos). Usa `mx: "g"` solo si la publicación dice que acepta México o es en México; si no lo dice, `mx: "y"`. Pon `estudiantes: true` solo si la publicación dice que acepta estudiantes inscritos. No agregues prácticas que exijan permiso de trabajo en otro país. `verificado` es la fecha en que abriste la publicación: se muestra 30 días desde ahí, o hasta su cierre si es posterior.

## Limitación conocida

Indeed, OCC, Computrabajo y LinkedIn no ofrecen una forma pública de leer sus vacantes y sus condiciones prohíben extraerlas automáticamente. Las prácticas en México publicadas ahí entran por `practicas-curadas.json`.

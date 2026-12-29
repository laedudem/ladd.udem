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

Reglas:

- Solo prácticas (internship, trainee, practicante, becario). Un puesto junior nunca se convierte en práctica.
- **Abierta a México**: la publicación lo dice por escrito o la práctica es en México.
- **Ubicación por confirmar**: la publicación no dice si acepta residentes en México.
- Las que piden permiso de trabajo o residencia en otro país, las vencidas y las que ya no existen no se muestran; quedan en la lista de descartadas con el motivo.
- Sin duplicados: misma URL o mismo estudio, puesto y país. Ante duplicados manda la verificada por LAED.

## Agregar una práctica verificada a mano

Copia una entrada de `practicas-curadas.json`, cambia los datos y súbelo a la carpeta de catálogos en Drive (el procesador lo carga cada 30 minutos). Usa `mx: "g"` solo si la publicación dice que acepta México o es en México; si no lo dice, `mx: "y"`. No agregues prácticas que exijan permiso de trabajo en otro país. `verificado` es la fecha en que abriste la publicación: se muestra 30 días desde ahí, o hasta su cierre si es posterior.

## Limitación conocida

Indeed, OCC, Computrabajo y LinkedIn no ofrecen una forma pública de leer sus vacantes y sus condiciones prohíben extraerlas automáticamente. Las prácticas en México publicadas ahí entran por `practicas-curadas.json`.

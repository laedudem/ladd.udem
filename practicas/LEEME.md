# Prácticas profesionales

Página para alumnos desde 7.º semestre y profesores. El portal es una herramienta de **registro, evidencia y seguimiento**: no envía solicitudes a ningún estudio ni aplica en nombre del alumno. El alumno siempre contacta o aplica por su cuenta.

- **Estudios** (`practicas.js`): directorio de estudios (catálogo privado `estudios`) con los pasos para postularse a cada uno.
- **Vacantes de prácticas** (`vacantes-practicas.js`): internships y prácticas elegibles, actualizados cada mañana.
- **Mis registros** (alumno) y **Seguimiento** (profesor).

## Dos modalidades

| | Estudios con convenio LAED | Otras empresas y vacantes |
|---|---|---|
| Quién contacta | El alumno, desde su correo UDEM | El alumno, por correo, portal o formulario |
| Cuándo se registra | Solo si el estudio **no respondió** | En cuanto el alumno envía su aplicación |
| Evidencia | Captura o PDF del correo enviado | Correo enviado o confirmación de la plataforma |
| Qué hace el profesor | Coteja la evidencia y da continuidad al caso | Coteja la evidencia y registra el resultado |

Estados (`practicas/{id}`, campo `v: 2`): `registrado` → (profesor) `en_seguimiento` → `cerrada` con resultado; el profesor también puede `devuelta` (el alumno completa con evidencia nueva) o `no_valida`; el alumno puede `retirada`. Nada avanza solo: cada cambio lo hace una persona y queda en el historial. Ver la tabla de transiciones en `comunidad/firestore.rules`.

Reglas que garantizan registros reales:

- Un registro solo se crea **junto con su evidencia** (`practicas/{id}/evidencias/{eid}`, imagen o PDF de hasta ~650 KB guardado en Firestore; el plan sin costo no incluye Storage). La evidencia no se puede editar ni borrar.
- El id es `clave__convenio-<estudio>` o `clave__externa-<empresa>-<puesto>`: un alumno no puede registrar dos veces lo mismo.
- La fecha de envío no puede ser futura. En convenio, el alumno confirma que no recibió respuesta.
- El procesador solo manda **un aviso a la coordinación** cuando hay un registro nuevo con evidencia. Ya no envía correos a los estudios.
- Los registros del formato anterior se conservan como historial de solo lectura.

### Contacto de los estudios

La ficha de cada estudio muestra, en este orden, lo que exista en `estudios.json`: `contacto_publico.correo` (un correo que el estudio publica para prácticas), `contacto_publico.url` (su página de vacantes) o su `sitio`. Llena `contacto_publico` solo con datos que el estudio publique o autorice. Los contactos privados (`contactos-estudios.json` → `estudios_privado`) nunca se muestran en la página.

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

## Agregar una práctica verificada a mano

Copia una entrada de `practicas-curadas.json`, cambia los datos y súbelo a la carpeta de catálogos en Drive (el procesador lo carga cada 30 minutos). Usa `mx: "g"` solo si la publicación dice que acepta México o es en México; si no lo dice, `mx: "y"`. Pon `estudiantes: true` solo si la publicación dice que acepta estudiantes inscritos. No agregues prácticas que exijan permiso de trabajo en otro país. `verificado` es la fecha en que abriste la publicación: se muestra 30 días desde ahí, o hasta su cierre si es posterior.

## Limitación conocida

Indeed, OCC, Computrabajo y LinkedIn no ofrecen una forma pública de leer sus vacantes y sus condiciones prohíben extraerlas automáticamente. Las prácticas en México publicadas ahí entran por `practicas-curadas.json`.

## Semestres

- Cada registro nuevo nace en el semestre en curso (`sistema/periodo_practicas`, por ejemplo `OT27`) y su id lleva el semestre.
- Lo atiende el responsable de prácticas del semestre en curso; los registros abiertos de semestres anteriores también pasan a él, sin cambiar de semestre.
- El administrador propietario los consulta todos.
- Si la coordinación no ha abierto el semestre, el alumno ve un aviso y no puede registrar.
- En «Seguimiento» se marcan los registros con más de 5 días hábiles sin cotejar.
- En el formulario, «Semestre que cursas» es el 7.º a 10.º de la carrera; el periodo de prácticas (PR/OT) se asigna solo.

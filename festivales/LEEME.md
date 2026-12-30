# Ruta de festivales (Comunidad LAED)

Guía de festivales de animación integrada en Comunidad LAED. Viene del repositorio `laedudem/festivales_LAED`, que no se modificó.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `index.html` | Mi panel (00), guía (01–09), checklist (10), calendario (11) y ficha de festival |
| `festivales.css` | Estilos con la paleta original de la guía, bajo `body.fx` |
| `festivales.js` | Mi panel (proyectos, postulaciones, fechas, avisos, recomendaciones), ficha de festival, checklist, calendario, exportaciones y guardado |
| `festivales-datos.js` | Calendario base (70 registros, con correcciones comprobadas que se describen en su encabezado), los 30 puntos de la checklist y los festivales clave |
| `../acceso/festivales.html` y `../codigo/js/comunidad/festivales-admin.js` | Administración del calendario (solo el propietario) |

## Acceso

- La página se lista en la portada, pero para entrar pide una sesión de Comunidad.
- Pueden entrar alumnos, ExLAED y profesores (`LAEDAuth.guard` con `alumno`, `egresado` y `profesor`).
- Mientras `COMUNIDAD_ACTIVA=false`, `laed-ui.js` oculta el enlace igual que el resto de las secciones privadas.

## Datos

### Calendario (lo administra el propietario)

- Vive en Firestore, en `festivales_catalogo/f<num>`: un documento por festival externo.
- Se edita en **Administración › Festivales** (`acceso/festivales.html`). Solo el administrador propietario lo escribe, y cada cambio deja su entrada en la bitácora (Historial › Actividad administrativa).
- **Estados:** `borrador` → `publicado` → `archivado`. La Ruta muestra solo lo publicado. Nada se borra.
- **Campos de verificación:** `edicion`, `deadline` (AAAA-MM-DD), `fuente` (enlace a la convocatoria consultada) y `verificado` (fecha de revisión). Una fecha solo puede marcarse como «Fecha confirmada» si lleva deadline y fecha de verificación.
- **El número (`num`) no cambia ni se reutiliza.** Lo usan los favoritos y la ruta de cada persona. Los duplicados retirados (69 y 72) quedan como alias de 37 y 49.
- **Primera vez:** el panel ofrece «Importar calendario base». Copia `festivales-datos.js` a Firestore, ya publicado, en lotes de 25 con una entrada de bitácora por lote.
- **Calendario base:** mientras no haya nada publicado en Firestore, y en la demostración, la Ruta usa `festivales-datos.js`.

### Avance personal (versión 2: Mi panel)

`festivales/{uid}` guarda el avance de cada persona. Solo la persona dueña lo lee o lo escribe.

| Campo | Contenido |
| --- | --- |
| `v` | 2 |
| `proyectos` | Hasta 6 cortometrajes. Cada uno lleva sus datos y sus 30 materiales |
| `activo` | Id del proyecto que se está trabajando |
| `postulaciones` | Hasta 150, una por festival y proyecto (ver abajo) |
| `preferencias` | `region` (todas, mexico, latam, internacional) y `presupuesto` (cualquiera, bajo, gratis) para las recomendaciones |
| `favoritos` | Números de festival marcados con estrella |
| `proyecto`, `checks` | Reflejan el proyecto activo, para compatibilidad con la versión 1 |
| `propios`, `ruta` | Quedan vacíos después de convertir la versión 1 |

**Campos de cada postulación:** `id`, `proyecto`, `festival` (número del calendario, o 0 si se registró a mano), `nombre`, `pais`, `url`, `categoria`, `plataforma`, `estado`, `deadline`, `enviado`, `aviso` (fecha de resultados), `costo`, `costoUsd`, `estreno` (requisito de estreno), `notas` e `historial` (`[{e, f}]`, hasta 30).

**Estados:** planeada (por inscribir), inscrita, seleccionada, finalista, premiada, no_seleccionada y retirada. Se tomaron de los estados que usan las plataformas de inscripción, como FilmFreeway.

**Conversión de la versión 1.** Se hace una sola vez, al abrir la página:

- la ruta pasa a postulaciones «por inscribir»;
- los festivales propios pasan a postulaciones con su estado: pendiente → planeada, enviado → inscrita, seleccionado → seleccionada, rechazado → no_seleccionada;
- el deadline escrito como texto se conserva en las notas.

El avance que la guía original dejó en el navegador se importa una vez con la misma conversión.

**Lo que hace el panel con estos datos:**

- **Próximas fechas:** deadlines de lo que falta inscribir y fechas de resultados de lo inscrito, con cuenta regresiva. Se exportan a `.ics` con un aviso 7 días antes.
- **Revisa esto:** conflictos de estreno mundial, deadlines vencidos o en menos de 7 días, resultados que ya debieron publicarse, postulaciones sin deadline, gasto mayor al presupuesto de la guía (150–200 USD) y materiales por debajo de 50 %.
- **Recomendados:** aplica la «Tabla de priorización» y las fases de la guía (secciones 04 y 06) solo con datos del calendario: técnica del corto, categoría estudiantil, costo, región y nivel según las selecciones del proyecto. Excluye lo que ya está en la ruta y los deadlines verificados que ya pasaron.
- **Ficha de cada festival:** se abre al tocar el nombre. Muestra todos los datos, la prioridad para el proyecto activo y los pasos para participar.
- **Exportaciones:** las del original (resumen TXT, ruta TXT/CSV y calendario CSV), más postulaciones CSV, selecciones y premios TXT (para CV o portafolio) y fechas `.ics`.
- **Guardado:** tras 0.7 s sin cambios, o en ese momento si la página se cierra o se recarga.

En la demostración y en la simulación de rol, el avance se queda solo en la pestaña (`sessionStorage`).

### Respaldo

El respaldo administrativo cifrado (`scripts/respaldo-admin.mjs`) incluye `festivales_catalogo`. El avance personal no se respalda: es de cada persona.

## Publicar

Para que la sección funcione en un proyecto, primero despliega las reglas y después el hosting:

```
cd ~/ladd.udem/comunidad && npx -y firebase-tools@latest deploy --only firestore --project <proyecto>
```

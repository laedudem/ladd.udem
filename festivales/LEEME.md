# Ruta de festivales (Comunidad LAED)

Guía de festivales de animación integrada en Comunidad LAED. Viene del repositorio `laedudem/festivales_LAED`, que no se modificó.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `index.html` | Mi panel (00), guía (01–09), checklist (10), calendario (11) y ficha de festival |
| `festivales.css` | Estilos con la paleta original de la guía, bajo `body.fx` |
| `festivales.js` | Mi panel (proyectos, postulaciones, fechas, avisos, recomendaciones), ficha de festival, checklist, calendario, exportaciones y guardado |
| `festivales-curso.js` | Programa de 13 módulos (objetivos, lecciones con fuentes, casos, ejercicio con acciones en la plataforma, recursos) y plantillas descargables |
| `festivales-casos.js` | 10 casos de cortometrajes estudiantiles y trayectorias de directores, con ruta documentada, fuentes y video solo cuando es público y autorizado |
| `../codigo/css/laed-visor.css` | Visor compartido con «Reels de quienes van empezando» (Bolsa): tarjetas 16:9 y ventana con reproductor |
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

## Plataforma de formación (diciembre de 2026)

### Directorio ampliado

- **Rangos de números:**
  - 1–72: calendario original;
  - 1001–4999: ampliaciones que llegan con el código;
  - 5001 en adelante: altas del administrador desde el panel.
- **Campos nuevos (opcionales):**

  | Campo | Valores |
  | --- | --- |
  | `tipo` | festival, premio, mercado, laboratorio, residencia, pitching, showcase, competencia, jam, plataforma |
  | `obras` | corto, largo, serie, videoclip, motion, videojuego, xr, documental |
  | `periodicidad` | Texto libre |
  | `ultima` | Última edición confirmada |
  | `actividad` | activo, abierta, no_confirmado |
  | `estreno` | Requisito de estreno |
  | `calificador` | Calificación al Óscar, BAFTA u otros, solo con fuente |
  | `consultado` | Fecha en que se revisó la fuente |

  Las categorías nuevas son «Inmersivo» e «Industria»; las etiquetas nuevas, «Stop Motion» y «XR».
- **Importación:** el panel de administración ofrece importar los registros del calendario base que aún no están en Firestore. Lo archivado no se vuelve a importar.
- **Fechas:** los registros nuevos traen `deadline` y `verificado` vacíos. Las fechas se confirman en la convocatoria antes de marcarlas.

### Perfil del proyecto y rutas

Cada proyecto guarda su perfil y su dossier:

- **Perfil:** `tipoObra`, `perfil` (estudiante, egresado, profesional), `objetivos` (exhibición, reconocimiento, distribución, networking, desarrollo, industria), `presupuesto` (gratis, bajo, medio, alto), `viaje`, `genero` y `estilo`.
- **Dossier:** logline, sinopsis corta, sinopsis larga, statement, biografía, ficha técnica y enlaces.

Con el perfil se calculan dos cosas:

- **Recomendaciones:** solo registros que reciben el tipo de obra y caben en el presupuesto. La prioridad suma técnica, estudiantes, costo, región, nivel según el historial, objetivos, viaje y actividad confirmada.
- **Itinerario razonado:** las etapas de la «Ruta crítica» de la guía, con opciones principales, alternativas y motivos. Las etapas son:
  1. preparación;
  2. estreno y prestigio (si el objetivo o el historial lo justifican);
  3. nacional y latinoamericano;
  4. estudiantil;
  5. especializados;
  6. industria (si los objetivos lo piden);
  7. cierre y publicación.

  En videojuegos, las etapas son festivales, premios y showcases de videojuegos.

### Curso y casos

- **Avance del curso:** se guarda en `curso` (lista de módulos completados, hasta 40) dentro de `festivales/{uid}`.
- **Módulos:** cada uno abre en una ventana con objetivos, lecciones con fuentes, casos, ejercicio, recursos y plantillas. El ejercicio tiene botones que llevan a la herramienta correspondiente: dossier, perfil, itinerario, postulaciones, fechas o calendario.
- **Plantillas:** `dossier` y `presupuesto` se calculan con los datos del proyecto. Las demás son texto con `{{campos}}` del proyecto activo.
- **Casos:** usan el visor de la galería de reels de Bolsa (`laed-visor.css`), con el color de festivales. El reproductor es de YouTube (sin cookies) o de Vimeo, como permite la CSP. Solo se inserta un video cuando lo publicaron los creadores, la escuela, la distribuidora o un medio curado; si no, se enlaza la fuente.

## Diseño: homologado con Comunidad LAED

Festivales usa los mismos componentes que el resto de Comunidad y solo conserva su paleta.

- Encabezado: `c-head`, `c-eye`, `c-title`, `c-sub` y `herr-nav` (la barra de botones vive en `codigo/css/laed-comunidad.css` y la comparte Bolsa). Ya no lleva logotipos institucionales, insignia ni cifras grandes: la barra superior de la Comunidad ya identifica el sitio.
- Secciones: línea superior, ceja (`c-eye`) y título `fx-h2` con la misma escala que Bolsa (34–54 px). Sin franjas de fondo alternas ni numeración «NN —».
- Pie: `c-foot`, igual que en las demás páginas.
- Fichas y ventanas (`.fx-ficha`, `.fx-lector`): mismas medidas que la ventana de Prácticas (`pp-dlg`): 760 px, borde superior de 3 px, cierre de 44 px sin recuadro.
- Filtros, etiquetas, barras y botones: radio de 3 px, DM Mono 12 px, mínimo 44 px de alto. Cifras del panel como `mp-resumen` de Bolsa.
- Color: dentro de `body.fx` las variables de Comunidad (`--accent`, `--card`, `--rule`, `--muted`, `--white`) se redirigen a la paleta de festivales (violeta, superficies azul noche), así que los componentes compartidos toman los colores de Festivales sin duplicar reglas.

## Reorganización de diciembre de 2026 (auditoría 2)

- **Mi panel organiza, la Checklist verifica.**
  - El perfil del proyecto (datos, tipo de obra, objetivos, presupuesto, viaje) vive en el panel, en el desplegable «Perfil y objetivos».
  - El panel tiene tres pestañas: Resumen, Ruta (itinerario por etapas en acordeón y «Más opciones» sin repetir festivales) y Postulaciones.
  - La Checklist solo tiene Materiales (grupos desplegables con contador) y Dossier, y muestra el proyecto activo en solo lectura.
  - «Recomendaciones finales» pasó a la guía 06 (Estrategia).
  - Panel, Checklist y Directorio quedan juntos como «Herramientas» al inicio.
- **Acordeón único** (`.fx-acc`, botón `[data-acc]` con `aria-expanded` y `aria-controls`), con el patrón de las etapas de la carrera. Se usa en panel, checklist, programa y recursos.
- **Programa:** cuatro etapas desplegables con tarjetas de módulo y columna lateral con el avance y las plantillas por etapa. El lector del módulo muestra un índice de lecciones desde 1200 px.
- **Recursos:** cinco apartados desplegables. Las «Cifras del sector» se marcan «Por verificar» porque no tienen fuente citada.
- **Directorio:** muestra 24 registros y el botón «Mostrar más»; los filtros reinician la cuenta.
- **Ficha de festival:** panel lateral desde 1200 px; ventana centrada en iPad y móvil.
- **Casos y trayectorias:**
  - Entran *Nube*, *La Bestia* y *Balam* (con Magic Hammer); salen *Inanimate*, *Hermana* y *El festín de las bestias*, que siguen citados en las lecciones.
  - *Amélie y los secretos de la lluvia* entra como trayectoria de Maïlys Vallade y Liane-Cho Han.
  - Las trayectorias usan el patrón de «Historias de éxito real»: portada de la obra, retrato y crédito de la foto.
  - Los retratos se suben a `img/trayectorias/` con los nombres y créditos de `img/trayectorias/CREDITOS.md`. Mientras falte una imagen se muestran las iniciales y se oculta el crédito.

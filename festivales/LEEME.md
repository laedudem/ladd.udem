# Ruta de festivales (Comunidad LAED)

Guía de festivales de animación integrada en Comunidad LAED. Viene del repositorio `laedudem/festivales_LAED`, que no se modificó.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `index.html` | Guía (secciones 01–09), checklist (10) y calendario (11) |
| `festivales.css` | Estilos con la paleta original de la guía, bajo `body.fx` |
| `festivales.js` | Checklist, calendario, filtros, favoritos, ruta, exportaciones y guardado |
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

### Avance personal

- El avance de cada persona se guarda en `festivales/{uid}`. Solo la persona dueña lo lee o lo escribe.
- El documento guarda `proyecto`, `checks`, `propios`, `favoritos`, `ruta` y `actualizado`. Las reglas limitan cuántos elementos y caracteres admite cada uno.
- La primera vez, si no hay documento, se importa una sola vez el avance que la guía original dejó en el navegador (`festivalProjectV2`, `cal2_starred`, `cal2_route`).
- En la demostración y en la simulación de rol, el avance se queda solo en la pestaña (`sessionStorage`).

### Respaldo

El respaldo administrativo cifrado (`scripts/respaldo-admin.mjs`) incluye `festivales_catalogo`. El avance personal no se respalda: es de cada persona.

## Publicar

Para que la sección funcione en un proyecto, primero despliega las reglas y después el hosting:

```
cd ~/ladd.udem/comunidad && npx -y firebase-tools@latest deploy --only firestore --project <proyecto>
```

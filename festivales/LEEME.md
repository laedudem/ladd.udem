# Ruta de festivales (Comunidad LAED)

Guía de festivales de animación integrada en Comunidad LAED. Viene del repositorio `laedudem/festivales_LAED`, que no se modificó.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `index.html` | Guía (secciones 01–09), checklist (10) y calendario (11) |
| `festivales.css` | Estilos con la paleta original de la guía, bajo `body.fx` |
| `festivales.js` | Checklist, calendario, filtros, favoritos, ruta, exportaciones y guardado |
| `festivales-datos.js` | Los 72 festivales, los 30 puntos de la checklist y los festivales clave, copiados sin cambios del original |

## Acceso

- La página se lista en la portada, pero para entrar pide una sesión de Comunidad.
- Pueden entrar alumnos, ExLAED y profesores (`LAEDAuth.guard` con `alumno`, `egresado` y `profesor`).
- Mientras `COMUNIDAD_ACTIVA=false`, `laed-ui.js` oculta el enlace igual que el resto de las secciones privadas.

## Datos

- El avance de cada persona se guarda en `festivales/{uid}` de Firestore. Solo la persona dueña lo lee o lo escribe (ver `comunidad/firestore.rules`).
- El documento guarda estos campos: `proyecto`, `checks`, `propios`, `favoritos`, `ruta` y `actualizado`. Las reglas limitan cuántos elementos y caracteres admite cada uno.
- La primera vez, si no hay documento, se importa una sola vez el avance que la guía original dejó en el navegador (`festivalProjectV2`, `cal2_starred`, `cal2_route`).
- En una sesión de demostración o en la simulación de rol, el avance se queda solo en la pestaña (`sessionStorage`).

## Actualizar el calendario

1. Edita `festivales-datos.js`.
2. Usa solo datos tomados de la convocatoria oficial.
3. Para fechas sin confirmar, conserva `status: 'check'`.
4. El contador de la portada se calcula solo.

El aviso de la sección 11 indica que las fechas son de la edición 2025–2026: actualízalo cuando cambie la edición.

## Publicar

Para que la sección funcione en un proyecto, primero despliega las reglas y después el hosting:

```
cd ~/ladd.udem/comunidad && npx -y firebase-tools@latest deploy --only firestore --project <proyecto>
```

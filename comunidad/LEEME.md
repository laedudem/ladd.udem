# Comunidad LAED · Fase 2 (borrador)

Reglas de Firestore y sus pruebas para el diseño sin costo (plan gratuito de Firebase).
Nada de esta carpeta se publica en el sitio ni se conecta a un proyecto real.

- `firestore.rules`: reglas propuestas.
- `test/reglas.test.mjs`: 55 pruebas (una por celda de la matriz de permisos).
- Las pruebas corren en GitHub Actions con el emulador local (`.github/workflows/reglas-comunidad.yml`).

Para correrlas en una computadora con Node 22 y Java 25: `npm ci && npm test`.

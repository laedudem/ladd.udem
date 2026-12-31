# Comunidad LAED · Fase 3: registro y autorización (entorno de prueba)

Todo lo de esta carpeta funciona solo con el proyecto de Firebase **de pruebas** `comunidad-laed-pruebas`.
No toca el sitio de admisiones ni se publica en GitHub Pages. Comunidad sigue apagada en el sitio (`COMUNIDAD_ACTIVA = false`).

## Qué hay

| Carpeta o archivo | Qué es |
| --- | --- |
| `firestore.rules` | Reglas de Firestore aprobadas en la Fase 2 (cerradas por defecto; bitácora obligatoria). |
| `web/` | Páginas de prueba: **Acceso** (`index.html`: iniciar sesión, solicitar acceso, olvidé mi contraseña), **Solicitudes** (`solicitudes.html`) e **Historial de aprobaciones** (`historial.html`). Las dos últimas son solo para la administración y comparten el menú Inicio · Solicitudes · Historial · Cerrar sesión (`admin.js`). |
| `procesador/` | Procesador en Google Apps Script con tu cuenta institucional. Hace lo que en el plan gratuito no puede hacer Firebase: compara solicitudes con el padrón, crea cuentas, manda invitaciones, aplica bajas y cambios de rol, y envía Prácticas. Guía: `procesador/LEEME.md`. |
| `test/reglas.test.mjs` | 80 pruebas de las reglas en el emulador (55 de la Fase 2, 8 de lo que hacen las páginas, 10 del historial y 7 de los catálogos). |
| `test/procesador.test.mjs` | 39 pruebas del procesador con Firestore y Authentication simulados (coincide, no coincide, repetida, bloqueada, ExLAED, bajas, Prácticas, historial, avisos de la Fase 4 y catálogos de la Fase 5…). |
| `firebase.json`, `.firebaserc` | Configuración para publicar las reglas y las páginas de prueba en el proyecto de pruebas. |

## Cómo funciona

1. La persona llena **Solicitar acceso**. La página guarda la solicitud y siempre responde lo mismo, en el mismo tiempo, esté o no en el padrón. Solo se acepta una solicitud por correo.
2. Cada 5 minutos, el **procesador** la compara con el padrón:
   - **coincide** (clave, correo y tipo): crea la cuenta con una contraseña aleatoria que nadie conoce y Firebase le manda un enlace de un solo uso para **crear su contraseña** (15 caracteres o más);
   - **no coincide**: pasa al **módulo de Solicitudes**, donde la administración aprueba, rechaza o bloquea. Cada decisión queda en la bitácora.
3. Cuando la persona crea su contraseña, el procesador marca su correo como verificado y activa su ficha. Desde ahí puede iniciar sesión.
4. En el mismo paso en que crea cada cuenta, el procesador deja su registro en el **historial de aprobaciones** (`aprobaciones/`): nombre, correo, clave, rol asignado, cómo se aprobó, cuándo y quién lo autorizó. Las reglas no dejan crear, cambiar ni borrar esos registros desde ninguna página, ni siquiera a la administración principal. El estado actual se lee de la ficha y cada cambio posterior (rol, correo, suspensión, baja) queda en la bitácora, que tampoco se puede editar.
5. La matrícula **nunca** es contraseña. El script antiguo `crear-cuentas.mjs` (con `--sin-cambio` y el restablecimiento a la matrícula) no se usa en este diseño y no se trajo a esta rama.

## Pasos de configuración (los haces tú, una sola vez)

### A. Consola de Firebase · proyecto `comunidad-laed-pruebas`

1. **Authentication → Configuración → Actualizar** a *Firebase Authentication with Identity Platform*. Es sin costo hasta 3,000 usuarios activos al día y habilita lo que sigue.
2. **Authentication → Método de acceso:** solo *Correo electrónico/contraseña* activo. *Vínculo por correo electrónico (acceso sin contraseña)* apagado.
3. **Authentication → Configuración → Acciones de usuario:** desmarca **Habilitar creación (registro)** y **Habilitar eliminación**. Así solo el procesador crea cuentas.
4. **Authentication → Configuración → Política de contraseñas:** longitud mínima **15**, sin requisitos de mayúsculas, números ni símbolos, y modo **Requerir** (obligatorio).
5. **Authentication → Configuración → Protección contra la enumeración de correos:** activada.
6. **Authentication → Plantillas → Restablecimiento de contraseña:** nombre del remitente *Comunidad LAED* y el texto de la sección «Texto del correo» de abajo.
7. **Configuración del proyecto → General → Tus apps → Agregar app → Web** (apodo *Comunidad pruebas*). Copia `apiKey`, `appId` y `messagingSenderId` y mándamelos: no son secretos y van en `web/config.js`.
8. **Usuarios y permisos (IAM):** tu cuenta institucional debe ser **Propietario** del proyecto. El procesador usa esa cuenta, sin llaves guardadas.

### B. Publicar las reglas y las páginas de prueba (Cloud Shell, sin instalar nada)

Abre <https://shell.cloud.google.com> con tu cuenta institucional y pega:

```bash
git clone -b comunidad-fase3 https://github.com/laedudem/ladd.udem.git && cd ladd.udem/comunidad
npx -y firebase-tools@latest login --no-localhost
npx -y firebase-tools@latest deploy --only firestore:rules,hosting --project comunidad-laed-pruebas
```

Las páginas quedan en `https://comunidad-laed-pruebas.web.app` (solo pruebas; no se indexan en buscadores).

### C. Procesador

Sigue `procesador/LEEME.md`: crear el proyecto de Apps Script, pegar los 3 archivos, llenar las propiedades, ejecutar `probarConexion`, `crearPrincipal` e `instalarActivador`.

### D. App Check (al final de la fase)

reCAPTCHA clásico (v3) ya no se acepta; se usa **reCAPTCHA Enterprise** (Google Cloud Fraud Defense), sin costo hasta 10,000 evaluaciones al mes y sin cuenta de facturación.

1. En <https://console.cloud.google.com/security/recaptcha>, con el proyecto `comunidad-laed-pruebas`, activa la API si te lo pide y crea una clave **Web** con los dominios `comunidad-laed-pruebas.web.app` y `comunidad-laed-pruebas.firebaseapp.com`. Deja **sin marcar** «Usar desafío de casilla de verificación» (App Check necesita claves por puntuación).
2. **App Check → Apps → tu app web → reCAPTCHA Enterprise**: pega la clave.
3. Mándame la clave (es pública) para ponerla en `web/config.js`.
4. Revisa en **App Check → APIs** que las peticiones lleguen verificadas y luego activa **Aplicar** en Firestore y Authentication.

## Texto del correo de restablecimiento (plantilla de Firebase)

Asunto: `Crea tu contraseña de Comunidad LAED`

```
Hola:

Recibimos una solicitud para crear o cambiar la contraseña de tu cuenta de Comunidad LAED (%EMAIL%).

Usa este enlace para hacerlo. Funciona una sola vez y caduca en una hora:
%LINK%

Tu contraseña debe tener al menos 15 caracteres. Puede ser una frase fácil de recordar.
Si el enlace caducó, entra a la página de acceso y usa «Olvidé mi contraseña».

Si no pediste esto, ignora este correo. LAED nunca te pedirá tu contraseña por correo, mensaje o teléfono.

Comunidad LAED · Universidad de Monterrey
```

## Prueba de aceptación de la Fase 3

Con cuentas de prueba (correos tuyos o de alguien de confianza), en `https://comunidad-laed-pruebas.web.app`:

| Caso | Qué hacer | Resultado esperado |
| --- | --- | --- |
| Coincide | Registra a la persona en la hoja del padrón, carga el padrón y pide acceso con esos mismos datos | Mensaje neutral; en menos de 5 min llega el correo; crea su contraseña; a los 5 min entra |
| No coincide | Pide acceso con una clave que no está en el padrón | El mismo mensaje neutral; no llega correo; aparece en Solicitudes |
| Repetida | Vuelve a pedir acceso con el mismo correo | El mismo mensaje neutral; no se crea otra solicitud |
| Bloqueada | Bloquea una solicitud en el módulo y vuelve a pedir acceso con ese correo | El mismo mensaje neutral; no llega correo |
| Olvidé mi contraseña | Pídelo con un correo que existe y con otro que no | El mismo mensaje en los dos casos; solo llega correo al que existe |

En ningún caso la página dice si la persona está o no en el padrón.

## Cómo consulta el historial la administración

1. Inicia sesión en `https://comunidad-laed-pruebas.web.app` con una cuenta de administración.
2. En el menú de arriba, entra a **Historial** (o al botón «Historial de aprobaciones»).
3. Cada tarjeta muestra la persona, su correo, su clave e id de cuenta, el rol asignado (y el actual si cambió), la fecha y hora de aprobación, quién la autorizó, cómo se aprobó y el **estado actual** de la cuenta.
4. Busca por nombre, correo o clave, o filtra por rol y estado. **Ver trazabilidad** abre todos los movimientos de esa cuenta con fecha, acción y quién los hizo.

Las cuentas creadas antes del historial se agregan una sola vez con la función `reconstruirAprobaciones` del procesador; quedan marcadas como «registro reconstruido».

## Pruebas automáticas

- `npm run test:procesador`: corre en cualquier computadora con Node 22.
- `npm run test:reglas`: necesita Java 25 (emulador). En GitHub Actions corren las dos con cada cambio (`.github/workflows/reglas-comunidad.yml`).

## Fase 5 · el sitio con la Comunidad integrada

Desde la Fase 5 las páginas viven en el sitio: `acceso/` (Acceso, Solicitudes e Historial, con `codigo/js/comunidad/`) y el acceso de las páginas privadas en `codigo/js/laed-auth.js`. Una sola configuración, `codigo/js/laed-firebase-config.js`, elige el proyecto por dirección: `comunidad-laed-pruebas` en su vista previa y `comunidad-laed` en el sitio publicado, donde sigue **cerrado** (`enabled: false`) hasta la autorización de la coordinación. Las páginas de `web/` quedan como la versión de prueba de las fases 3 y 4.

Vista previa del sitio completo (desde la carpeta principal del repositorio, en Cloud Shell; sin los videos, para no agotar la transferencia gratuita de Hosting):

```bash
npx -y firebase-tools@latest deploy --only hosting --config firebase.vista.json --project comunidad-laed-pruebas
```

## Vista de prueba por rol (solo el administrador propietario)

En **Acceso** (`acceso/`), con la sesión del administrador propietario (`admin: "principal"`), aparece **Vista de prueba por rol**. Al elegir Alumno, ExLAED, Profesor o Administración auxiliar, el sitio se recorre como lo vería esa cuenta: navegación, pestañas, botones, páginas permitidas o bloqueadas y catálogos según su audiencia. Una banda naranja fija indica el rol simulado y permite cambiarlo, borrar los datos de prueba o **volver a la vista de propietario**.

Seguridad:

- Solo cambia lo que muestra el navegador del propietario. No modifica fichas, roles, permisos ni reglas de Firestore.
- La marca de simulación (`sessionStorage` → `laed-simulacion`) solo se respeta si la ficha verificada en Firestore es la del propietario; cualquier otra cuenta la pierde al cargar la página.
- Mientras se simula, las acciones (registros de prácticas, postulaciones, cartas) se guardan en un espacio de prueba del navegador y nunca se escriben en Firestore. En Solicitudes, la vista de Administración auxiliar es de solo lectura: ninguna decisión se guarda.
- Los catálogos se leen de Firestore, pero solo se muestran los que la regla real dejaría leer a ese rol.
- Lo que se ve son datos de prueba, no los registros reales de otras personas.

Código: `codigo/js/laed-auth.js` (simAplicar, simulacion) y `codigo/js/comunidad/prueba.js` (panel y páginas de administración). En `localhost`, un correo con «propietario» entra como propietario de demostración para probarla sin servidor.

## Panel del administrador propietario: Cuentas y Contactos

Solo la cuenta con `admin: "principal"` ve y usa estas páginas; las reglas de Firestore repiten la restricción.

- **Cuentas** (`acceso/cuentas.html`): alta directa de profesores y de colaboradores de administración (profesor con nivel `auxiliar`). Escribe `padron/{clave}` con `origen: "alta_manual"` e `invitar: true`; el procesador crea la cuenta, la ficha con el rol correcto y envía el enlace para crear contraseña, aunque `INVITAR_PADRON` esté apagado. Desde la lista se activa o desactiva una cuenta (`miembros/{uid}.estado`), se nombra o quita a un colaborador (`miembros/{uid}.admin`), se editan nombre, correo y cargo (`padron`) y se reenvía la invitación. No hay registro público de profesores ni administradores; nadie puede crear un nivel `principal` desde el sitio; un auxiliar no puede dar altas ni nombrar administradores.
- **Contactos** (`acceso/contactos.html`): contactos de los estudios con convenio en `estudios_privado/{estudio}/contactos/{correo}`. Varios por estudio; el mismo correo no se repite en un estudio; se editan y se desactivan, no se borran. Los profesores los ven en Prácticas › Seguimiento (casos de convenio sin respuesta); los alumnos nunca. Sustituye al archivo `contactos-estudios.json` de Drive.
- **Festivales** (`acceso/festivales.html`): calendario de la Ruta de festivales en `festivales_catalogo/f<num>`, con estados borrador, publicado y archivado y con datos de verificación por festival. Alumnos, ExLAED y profesores ven solo lo publicado. Ver `festivales/LEEME.md`.
- Cada alta y cada cambio va en el mismo lote con su registro en `auditoria` (acciones `alta_cuenta`, `editar_cuenta`, `invitar_cuenta`, `alta_contacto_estudio`, `editar_contacto_estudio`, `desactivar_contacto_estudio`).

## Prácticas descartadas (registro interno)

Las prácticas no elegibles no se publican para alumnos. El workflow diario las guarda en el catálogo `practicas-descartes` (sin audiencia de ningún rol: solo lo lee la administración), con la primera y la última fecha en que se descartaron. Una práctica descartada por un requisito incompatible no vuelve a mostrarse aunque su publicación no se pueda abrir; si su convocatoria cambia y resulta elegible, sí se muestra.

## Semestres, responsable de prácticas y academias

Solo el administrador propietario usa estas páginas (las reglas de Firestore lo exigen; profesores y colaboradores no entran).

- **Semestres PR/OT.** Los ids son `PR27` (Primavera 2027) y `OT27` (Otoño 2027). No hay Verano: en verano sigue en curso el semestre de primavera, y las prácticas que terminan en verano siguen abiertas en él.
- **`acceso/semestres.html` (menú «Responsables»)** marca el semestre en curso (`sistema/periodo_practicas`) y asigna **un** profesor responsable de prácticas por semestre. La pantalla muestra solo semestre, profesor responsable y estado de asignación (Activa, Programada, Finalizada). Puede ser responsable un profesor sin permisos de administración o el propio propietario; nunca un colaborador.
- **Historial de asignaciones.** Cada asignación es un documento en `periodos/{id}/asignaciones/{aid}` con la hora del servidor. Solo se crean; nadie los edita ni los borra.
- **Los registros conservan su semestre de origen.** El responsable del semestre en curso atiende los registros de su semestre y todos los que siguen abiertos de semestres anteriores (prácticas que empiezan en octubre y terminan en febrero, o de marzo al verano). El responsable de un semestre anterior conserva la consulta de los suyos, sin acciones. Cambiar al responsable no mueve ni reinicia registros.
- **Nuevo intento.** El id de cada registro nuevo lleva el semestre (`clave__estudio__OT27`). En un mismo semestre no se repite; en un semestre posterior el alumno puede registrar un nuevo intento con el mismo estudio, salvo que su registro anterior siga abierto (entonces se retoma ese).
- **Sin semestre en curso, los alumnos no pueden registrar.**
- **Formato anterior.** Los semestres creados como `2027-1` aparecen al final de la página para convertirlos una sola vez a PR/OT, con sus registros y su responsable. Queda en la bitácora.
- **`acceso/supervision.html`** muestra al propietario todos los registros, solo para consulta:
  - filtros por semestre, profesor, academia, alumno, empresa y estado;
  - quién atiende cada registro;
  - alerta de más de 5 días hábiles sin cotejar (lunes a viernes, sin contar días festivos);
  - ligar a un semestre los registros anteriores que no tienen uno.
- **Academias y subroles** se administran en `acceso/cuentas.html` (`academias/{id}` y `perfiles_docentes/{uid}`). Ser líder de academia es una etiqueta organizativa: permite publicar materiales de su academia en Guías (`alumnos/academias.js`, con bitácora) y nada más.
- **Actividad administrativa.** En Historial se consulta toda la bitácora del panel, por tipo, con quién y cuándo.
- **Índice.** `firestore.indexes.json` tiene el índice de «Materiales de las academias». Se despliega junto con las reglas: `deploy --only firestore`.
- **Respaldo cifrado** de toda esta información en la rama `respaldo-admin`: ver `respaldo/LEEME.md`.

## Fase 5 · paso 6 · Piloto en el proyecto definitivo

El piloto usa el proyecto definitivo `comunidad-laed` en **su propia dirección**, `https://comunidad-laed.web.app`.

- El sitio publicado (`laedudem.github.io`) sigue cerrado hasta el paso 7.
- `codigo/js/laed-firebase-config.js` abre el definitivo solo en esa dirección (`piloto: true`).
- Entran solo las personas de la **hoja del padrón del piloto**. El padrón real se carga en la Fase 8.

### Participantes sugeridos (7 a 9 personas)

- Tú (administrador propietario).
- 1 colaborador de administración.
- 2 profesores: uno responsable de prácticas del semestre en curso y otro líder de una academia.
- 3 alumnos de 7.º semestre o más.
- 2 ExLAED.

### Pasos (Cloud Shell y consolas, con tu cuenta institucional)

1. **Reglas e índice en el definitivo:**
   `cd ~/ladd.udem && git pull origin comunidad-fase5 && cd comunidad && npx -y firebase-tools@latest deploy --only firestore --project comunidad-laed`
2. **App Check del definitivo:**
   - En Google Cloud → reCAPTCHA (proyecto `comunidad-laed`), crea una clave **Web** por puntuación (sin casilla) con los dominios `comunidad-laed.web.app`, `comunidad-laed.firebaseapp.com` y `laedudem.github.io`.
   - En Firebase → App Check → app web → reCAPTCHA Enterprise, pega la clave.
   - Manda la clave (es pública) para ponerla en `appCheckSiteKey`.
   - Activa **Aplicar** en Firestore y Authentication solo cuando las métricas muestren peticiones verificadas.
3. **Restringir la clave de la API:**
   - Google Cloud → APIs y servicios → Credenciales → *Browser key (auto created by Firebase)*.
   - En **Restricciones de aplicación**, elige *Sitios web* y agrega `https://comunidad-laed.web.app/*`, `https://comunidad-laed.firebaseapp.com/*` y `https://laedudem.github.io/*`.
   - No cambies las restricciones de API.
4. **Hoja del padrón del piloto:** una hoja nueva, privada, con los mismos encabezados del padrón (`procesador/LEEME.md`) y solo los participantes. Los correos se escriben en la hoja, nunca en el chat.
5. **Procesador de producción:**
   - Crea otro proyecto de Apps Script, *Procesador Comunidad LAED (producción)*, y pega `appsscript.json`, `Nucleo.gs`, `Servicios.gs` y `Procesador.gs` actuales.
   - Propiedades:

     | Propiedad | Valor |
     | --- | --- |
     | `PROYECTO_ID` | `comunidad-laed` |
     | `PADRON_HOJA_ID` | la hoja del piloto |
     | `PRINCIPAL_CLAVE` | tu clave |
     | `PRINCIPAL_NOMBRE` | tu nombre |
     | `PRINCIPAL_CORREO` | tu correo |
     | `INVITAR_PADRON` | `si` (la hoja solo tiene a los participantes) |
     | `INVITACIONES_DIA` | `20` |
     | `CATALOGOS_CARPETA_ID` | carpeta de Drive de producción con los `.json` |

   - Ejecuta, en orden: `probarConexion`, `crearPrincipal`, `revisarPadron`, `cargarPadron`, `revisarCatalogos`, `cargarCatalogos` e `instalarActivador`.
   - **Apaga el activador del procesador de pruebas** si ya no lo usas, para no gastar el cupo de correos.
6. **Publicar las páginas del piloto:**
   `cd ~/ladd.udem && npx -y firebase-tools@latest deploy --only hosting --config firebase.vista.json --project comunidad-laed`
7. **En el panel del piloto** (`https://comunidad-laed.web.app/acceso/`):
   - Responsables: semestre en curso y responsable.
   - Cuentas: academias.
   - Contactos de los estudios con convenio.
8. **Respaldo:** cuando el piloto tenga datos, crea la variable `RESPALDO_PROYECTO = comunidad-laed` (ver `respaldo/LEEME.md`).

### Qué prueba cada participante (una semana)

- **Todos:**
  - Recibir la invitación.
  - Crear contraseña.
  - Entrar.
  - Cerrar sesión.
  - «Olvidé mi contraseña».
- **Alumno:**
  - Estudios y vacantes de prácticas.
  - Registrar un contacto con convenio y una aplicación externa con evidencia.
  - Completar un registro devuelto.
- **Profesor responsable:**
  - Cotejar.
  - Devolver.
  - Dar seguimiento.
  - Cerrar.
- **Líder de academia:** publicar y archivar un material en Guías.
- **ExLAED:**
  - Bolsa.
  - Bitácora de postulaciones.
  - Cover letter.
- **Colaborador:** solicitudes de acceso (aprobar o rechazar una de prueba).
- **Propietario:**
  - Supervisión.
  - Actividad administrativa.
  - Cuentas.
  - Responsables.
  - Avisos por correo.

**Terminado cuando:**
- Todos entraron sin ayuda.
- Ningún rol vio algo que no le corresponde.
- Un visitante sin sesión no obtiene contenido restringido.
- Los problemas encontrados están corregidos.


## Fase 5 · paso 7 · Comunidad abierta en el sitio publicado (31 de diciembre de 2026)

- `codigo/js/laed-firebase-config.js`: `definitivo.enabled = true`.
- `codigo/js/laed-ui.js`: `COMUNIDAD_ACTIVA = true`.
- La rama `comunidad-fase5` se integra a `main`, que es lo que publica GitHub Pages en `https://laedudem.github.io/ladd.udem/`.
- El padrón sigue siendo el del piloto hasta la Fase 8: solo entran sus personas y quien sea aprobado por solicitud.

**Antes de integrar:**
1. App Check: **Aplicar** en Firestore y luego en Authentication (consola de Firebase, proyecto `comunidad-laed`).
2. Clave de la API restringida a `comunidad-laed.web.app`, `comunidad-laed.firebaseapp.com` y `laedudem.github.io`.

**Después de integrar (Apps Script de producción → Propiedades):**
- `ACCESO_URL` = `https://laedudem.github.io/ladd.udem/acceso/index.html?listo=1` (regreso después de crear la contraseña).
- `PANEL_URL` = `https://laedudem.github.io/ladd.udem/acceso/solicitudes.html` (enlace de los avisos a la administración).

**Comprobación:**
- Entrar, salir y «Olvidé mi contraseña» desde `laedudem.github.io/ladd.udem/acceso/`.
- Abrir cada módulo desde el menú.
- Un visitante sin sesión no ve contenido restringido.

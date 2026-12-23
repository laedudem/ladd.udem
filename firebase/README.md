# Comunidad LAED · Firebase

Esta carpeta tiene todo lo que el sitio necesita del lado del servidor. El sitio (GitHub Pages) funciona en **modo demostración** hasta que completes estos pasos y pongas `enabled: true` en `laed-firebase-config.js`.

## Qué protege cada pieza

| Riesgo | Protección |
| --- | --- |
| Registros falsos | Solo pueden entrar cuentas creadas por la coordinación desde el padrón (`admin/crear-cuentas.mjs`). No hay registro abierto. Las reglas exigen que la matrícula exista en `padron`. |
| Suplantar a otra persona | Cada quien solo puede escribir `registros/{su matrícula}`; la matrícula y el perfil salen del token firmado por Firebase, no del formulario. |
| Bots y spam | App Check con reCAPTCHA Enterprise, campo trampa invisible, tiempo mínimo de llenado, una actualización por minuto (en el navegador y en las reglas) y aviso agrupado si hay más de 30 altas en 10 minutos. |
| Datos basura o inyección | Validación en el navegador y otra vez en `firestore.rules`: campos permitidos, tipos, longitudes, sin enlaces en textos, sin `< > { } \`. La Cloud Function vuelve a revisar y marca `revision.estado = "sospechoso"`. |
| Phishing | El correo de aviso va en texto plano con enlaces desactivados (`hxxps`, `[.]`). El portafolio solo acepta https directo, sin acortadores, IPs ni usuario/contraseña en la URL. La página del formulario tiene una Content-Security-Policy que solo deja correr scripts del sitio y de Google/Firebase. |
| Acceso no autorizado | Lectura de un registro: solo su dueño o una cuenta con claim `admin`. Listado: solo `admin`. `padron`, `mail` y todo lo demás están cerrados al navegador. Sesión solo por pestaña. Firebase Auth bloquea intentos repetidos. |

## Pasos para activarlo

1. **Proyecto.** En [console.firebase.google.com](https://console.firebase.google.com) crea el proyecto y una app web. Copia `firebaseConfig` en `laed-firebase-config.js`.
2. **Authentication.** Activa el proveedor *Correo electrónico/contraseña*. En *Configuración → Dominios autorizados* agrega `laedudem.github.io`. Desactiva la creación de cuentas por usuarios: *Configuración → Acciones del usuario → desmarca "Habilitar creación"*.
3. **Firestore y Storage.** Crea Firestore en modo producción (región `us-central1` o `nam5`) y activa Cloud Storage (para los PDF de prácticas; requiere plan Blaze, igual que las Cloud Functions).
4. **App Check.** Registra la app con reCAPTCHA Enterprise usando el dominio `laedudem.github.io`, pega la clave de sitio en `appCheckSiteKey` y activa *Aplicar* (enforce) para Firestore y Authentication.
5. **Correo de avisos.** Instala la extensión **Trigger Email from Firestore** (colección `mail`) con un SMTP institucional, por ejemplo una cuenta de Google Workspace o Microsoft 365 con contraseña de aplicación.
6. **Desplegar reglas y función** (desde esta carpeta):
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add            # elige tu proyecto
   cd functions && npm install && cd ..
   firebase deploy --only firestore,storage,functions
   ```
   Al desplegar te pedirá `NOTIFY_EMAIL`: el correo que recibe un aviso por cada registro nuevo.
7. **Cargar el padrón** (en tu computadora, nunca en el repositorio):
   ```bash
   cd admin && npm install firebase-admin
   export GOOGLE_APPLICATION_CREDENTIALS=/ruta/segura/cuenta-servicio.json
   node crear-cuentas.mjs padron.csv
   node crear-cuentas.mjs --admin <tu matrícula>
   ```
   Cada persona recibe en su correo un enlace para elegir su contraseña.
8. **Prácticas.** En `padron.csv` agrega a los profesores con perfil `profesor` (su número de nómina como matrícula). Carga el correo de prácticas de cada estudio con `node cargar-contactos.mjs contactos-estudios.csv` y llena `vigencia` y `opciones` de cada convenio en `practicas/estudios.json`.
9. Cambia `enabled: true` en `laed-firebase-config.js` y sube el cambio.

## Prácticas profesionales: nada sale sin el profesor

| Paso | Quién | Qué lo garantiza |
| --- | --- | --- |
| Aplicar (`pendiente`) | Alumno | Solo cuentas `alumno` del padrón; correo `@udem.edu`; portafolio https sin acortadores; motivo sin enlaces; PDF ≤ 15 MB solo en su carpeta. |
| Revisar, aprobar, devolver, no aprobar | Profesor | Las reglas solo aceptan esos cambios de cuentas `profesor`, en el orden correcto, y guardan quién aprobó. El historial solo crece; no se puede reescribir. |
| Autorizar envío (`enviando`) | Profesor | Solo desde `aprobada`, con casilla de confirmación y registro de quién autorizó. |
| Enviar al estudio (`enviada`) | Cloud Function `enviarPractica` | Vuelve a comprobar en el servidor que hubo aprobación y que ambos son profesores; usa solo el contacto de `estudios_privado` que cargó la coordinación. Si falta algo, marca `error_envio` y no envía. El navegador no puede poner `enviada`. |
| Respuesta del estudio | Profesor | Entrevista, aceptada, no seleccionada o sin respuesta. |

`estudios_privado` (correos de los estudios) está cerrado al navegador; `practicas/estudios.json` es público y no lleva correos.

## Nunca subas al repositorio

- El JSON de la cuenta de servicio.
- `padron.csv`, `contactos-estudios.csv` ni ningún archivo con matrículas o correos.
- Contraseñas SMTP (van solo en la configuración de la extensión).

Hay un `.gitignore` en esta carpeta que ya excluye esos archivos.

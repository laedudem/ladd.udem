# LAED · Sitio y Comunidad LAED en Firebase

Guía para organizar el proyecto en tu computadora, publicarlo en Firebase Hosting y dar de alta a alumnos, ExLAED y profesores.

---

## 1. Estructura de carpetas

Descomprime `laed-sitio.zip` donde quieras (por ejemplo en `Documentos/`). Debe quedar así:

```
laed-sitio/
├── firebase.json            Configuración de Firebase (hosting, base de datos, funciones)
├── .firebaserc              El ID de tu proyecto de Firebase (lo editas una vez)
├── .gitignore               Evita subir contraseñas y listas de alumnos
├── firestore.rules          Reglas de seguridad de la base de datos
├── firestore.indexes.json
├── storage.rules            Reglas de los archivos (PDF de prácticas)
├── GUIA.md                  Este documento
│
├── public/                  ← EL SITIO. Todo lo que está aquí se publica.
│   ├── index.html           Página principal de admisiones
│   ├── laed-firebase-config.js   ← aquí pegas los datos de tu proyecto
│   ├── laed-auth.js · laed-ui.js · laed-software.js · laed-*.css
│   ├── LaedWeb.mp4 / .webm  Video del header
│   ├── alumnos/             Guías y herramientas (requiere acceso)
│   ├── bolsa/               Bolsa de trabajo (requiere acceso)
│   ├── practicas/           Prácticas profesionales (requiere acceso)
│   ├── exlaed/              Red de egresados (requiere acceso)
│   ├── actualiza/           Actualiza tus datos (solo ExLAED)
│   ├── tesis/proyectos.json Datos de los proyectos de tesis
│   ├── img/                 Imágenes (ver la sección 7)
│   └── videos/              Videos de fondo
│
├── functions/               Funciones en la nube (avisos por correo, envío de prácticas)
├── admin/                   ← SOLO para la coordinación. NO se publica.
│   ├── crear-cuentas.mjs    Da de alta alumnos, ExLAED y profesores
│   ├── cargar-contactos.mjs Correos de prácticas de cada estudio
│   ├── padron-EJEMPLO.csv   Formato de la lista de alumnos
│   └── package.json
└── herramientas/            Scripts opcionales (vacantes, logos). NO se publican.
```

Regla de oro: **todo lo que está en `public/` es visible para cualquiera en internet.** Nunca pongas ahí listas de alumnos, archivos `.csv` ni la llave de la cuenta de servicio.

Para ver el sitio en tu computadora sin Firebase, abre una terminal en `laed-sitio/public` y escribe `npx serve` (o `python -m http.server 8000`). Después abre la dirección que aparece en pantalla. Mientras no actives Firebase, el sitio está en **modo demostración**: cualquier nombre y una matrícula de 5 a 8 dígitos entran.

---

## 2. Lo que necesitas instalar (una sola vez)

1. **Node.js 20 o más reciente**: descárgalo de nodejs.org (versión LTS).
2. **Firebase CLI**: en una terminal escribe

   ```
   npm install -g firebase-tools
   firebase login
   ```

   `firebase login` abre el navegador para que entres con la cuenta de Google que administrará el proyecto (de preferencia una cuenta institucional de LAED, no personal).

---

## 3. Crear el proyecto en Firebase (consola web)

Entra a console.firebase.google.com con esa cuenta.

1. **Crear proyecto** → ponle un nombre, por ejemplo `laed-udem`. Anota el **ID del proyecto** (aparece debajo del nombre, p. ej. `laed-udem-1a2b3`).
2. **Authentication** → *Comenzar* → *Método de acceso* → activa **Correo electrónico/contraseña**. No actives el «vínculo por correo». No actives ninguna «política de contraseñas» que exija letras, porque la contraseña inicial (la matrícula) solo tiene números.
3. **Firestore Database** → *Crear base de datos* → modo **producción** → ubicación `nam5 (us-central)`. La ubicación no se puede cambiar después.
4. **Storage** → *Comenzar* → misma ubicación. Solo hace falta para los PDF de Prácticas.
5. **Configuración del proyecto** (engrane) → *Tus apps* → ícono **`</>` (Web)** → registra la app con el nombre `LAED sitio`. **No** marques Firebase Hosting en este paso. Copia los valores que aparecen (`apiKey`, `authDomain`, `projectId`, `appId`).

### Conectar el sitio a tu proyecto

- Abre `public/laed-firebase-config.js`, pega los cuatro valores en `config` y cambia `enabled: false` por `enabled: true`. Estos valores **no son secretos**: Firebase los muestra en cualquier sitio web, y la protección real está en las reglas.
- Abre `.firebaserc` y reemplaza `ESCRIBE-AQUI-EL-ID-DE-TU-PROYECTO` por el ID del proyecto.

---

## 4. Publicar el sitio

En una terminal, dentro de la carpeta `laed-sitio`:

```
firebase deploy --only hosting,firestore,storage
```

Al terminar te muestra la dirección del sitio, por ejemplo `https://laed-udem-1a2b3.web.app`. Cada vez que cambies algo en `public/`, vuelve a correr:

```
firebase deploy --only hosting
```

Opcional:

- **Probar antes de publicar:** `firebase hosting:channel:deploy prueba` crea una dirección temporal de prueba que vence en 7 días.
- **Dominio propio:** en *Hosting* → *Agregar dominio personalizado*, sigue los pasos de DNS. Después agrega ese dominio en *Authentication* → *Configuración* → *Dominios autorizados*.

### Funciones y correos (opcional, requiere el plan Blaze)

Los avisos por correo de registros nuevos y el envío automático de prácticas aprobadas usan Cloud Functions, que necesitan el plan **Blaze** (de pago por uso; con el tráfico de LAED normalmente queda dentro de la capa gratuita, pero pide tarjeta).

1. *Configuración* → *Uso y facturación* → cambia a Blaze y pon una **alerta de presupuesto** (por ejemplo, 5 USD).
2. *Extensions* → instala **Trigger Email from Firestore**, con la colección `mail` y los datos SMTP de un correo institucional.
3. Publica las funciones:

   ```
   cd functions && npm install && cd ..
   firebase deploy --only functions
   ```

   La primera vez te pregunta `NOTIFY_EMAIL`: es el correo que recibirá los avisos.

Sin Blaze el sitio, el acceso, Actualiza tus datos y Prácticas funcionan igual. Lo único que no ocurre es el envío automático de correos.

---

## 5. Dar de alta a alumnos, ExLAED y profesores

### Cómo entran

| | Qué escriben |
|---|---|
| **Usuario** | Su nombre completo, en el mismo orden en que está en la lista. Da igual si usan mayúsculas, acentos o espacios de más. |
| **Contraseña** | Su matrícula UDEM (profesores: su número de nómina). |
| **Primer ingreso** | El sitio les pide crear una contraseña propia de al menos 8 caracteres, con letras y números y sin la matrícula. Desde ese momento entran con su nombre y esa nueva contraseña. |

Además eligen en pantalla si son *Alumno actual* o *ExLAED*. El sitio comprueba que coincida con lo que diga tu lista.

> **Por qué se pide cambiar la contraseña:** la matrícula aparece en listas, constancias y correos, y la conocen compañeros y profesores. Con el nombre más la matrícula, cualquiera podría entrar a la cuenta de otra persona y ver o cambiar sus datos de contacto o sus solicitudes de prácticas. El cambio obligatorio cierra ese hueco desde el primer día. Si aun así prefieres que la matrícula sea la contraseña permanente, agrega `--sin-cambio` al cargar la lista (ver abajo). Hazlo sabiendo ese riesgo.

### Paso 1 · Llave de la cuenta de servicio (una sola vez)

*Configuración del proyecto* → *Cuentas de servicio* → **Generar nueva clave privada**. Se descarga un archivo `.json`.

- Guárdalo **fuera** de la carpeta `laed-sitio`, por ejemplo en `Documentos/llaves/cuenta-servicio-laed.json`.
- Esa llave da control total del proyecto: no la mandes por correo, WhatsApp ni la subas a GitHub o Drive compartido.

### Paso 2 · Preparar la lista (padron.csv)

Haz una hoja de Excel o Google Sheets con estas columnas, en este orden:

| nombre | matricula | perfil | correo |
|---|---|---|---|
| Regina Garza López | 512345 | alumno | regina@correo.com |
| Ignacio Fernández Ruiz | 498765 | egresado | |
| Ana Pérez Ruiz | 100234 | profesor | ana.perez@udem.edu |

- **nombre**: usa siempre el mismo orden (recomendado: nombres y después apellidos). Es exactamente lo que escribirá la persona como usuario.
- **matricula**: de 6 a 8 dígitos. Firebase exige contraseñas de al menos 6 caracteres; si alguna matrícula tiene 5, el script te avisa y la salta.
- **perfil**: `alumno`, `egresado` (ExLAED) o `profesor`.
- **correo**: opcional. Sirve para contactar a la persona y para los avisos de prácticas.

Guárdala como **CSV UTF-8 (delimitado por comas)** con el nombre `padron.csv` dentro de `admin/`. El archivo `.gitignore` impide que se suba a GitHub. Tienes un ejemplo en `admin/padron-EJEMPLO.csv`.

### Paso 3 · Cargar la lista

En una terminal, dentro de `laed-sitio/admin`:

```
npm install
```

En macOS o Linux:

```
export GOOGLE_APPLICATION_CREDENTIALS=~/Documentos/llaves/cuenta-servicio-laed.json
node crear-cuentas.mjs padron.csv
```

En Windows (PowerShell):

```
$env:GOOGLE_APPLICATION_CREDENTIALS="C:\Users\TU-USUARIO\Documents\llaves\cuenta-servicio-laed.json"
node crear-cuentas.mjs padron.csv
```

Al terminar verás algo como `Altas: 120 · Actualizadas: 0 · Con error: 2`, y se crea **`usuarios-asignados.csv`** con el usuario exacto de cada persona y el resultado de cada fila. Revisa las filas marcadas con `ERROR` y corrígelas en `padron.csv`. Puedes volver a correr el script cuantas veces quieras: no duplica cuentas ni cambia contraseñas ya creadas.

### Paso 4 · Avisar a cada persona

Mándales un mensaje como este:

> Ya tienes acceso a Comunidad LAED en [dirección del sitio]. Usuario: tu nombre completo, tal como aparece en tu registro de LAED. Contraseña: tu matrícula. La primera vez te pedirá crear una contraseña nueva. LAED nunca te pedirá tu contraseña por correo ni por mensaje.

**Nombres repetidos:** si dos personas se llaman exactamente igual, la segunda recibe un número al final del usuario (por ejemplo `jose.garcia.lopez.2`). Búscala en `usuarios-asignados.csv` y dile que entre escribiendo ese usuario tal cual.

### Tareas frecuentes

| Necesito… | Comando (en `admin/`, con la llave configurada) |
|---|---|
| Agregar alumnos nuevos o pasar alumnos a ExLAED | Edita `padron.csv` (cambia `alumno` por `egresado`) y corre `node crear-cuentas.mjs padron.csv` |
| Alguien olvidó su contraseña | `node crear-cuentas.mjs --restablecer 512345` (vuelve a ser su matrícula y se le pedirá una nueva al entrar) |
| Desactivar una cuenta | `node crear-cuentas.mjs --baja 512345` |
| Dar permisos de coordinación (ver todos los registros, aprobar prácticas) | `node crear-cuentas.mjs --admin 512345` |
| Cargar los correos de prácticas de los estudios | `node cargar-contactos.mjs contactos-estudios.csv` (el formato está al inicio de ese archivo) |

Por seguridad, **no** se puede consultar la contraseña de nadie, ni siquiera desde la consola: solo restablecerla.

---

## 6. Qué protege a las cuentas

- Nadie puede crearse una cuenta solo: todas salen de tu lista.
- El perfil (alumno, ExLAED, profesor) y la matrícula van firmados por Firebase dentro de la sesión, así que no se pueden falsificar desde el navegador.
- Las reglas de `firestore.rules` impiden ver o editar datos de otra persona. «Actualiza tus datos» es solo para ExLAED, y los datos de alumnos actuales no se guardan en este sistema.
- Firebase bloquea por sí mismo los intentos repetidos de contraseña, y el sitio además espera cada vez más entre intentos fallidos.
- Recomendado: en *App Check* registra el sitio con reCAPTCHA Enterprise y pega la clave en `appCheckSiteKey` de `laed-firebase-config.js`. Así solo tu sitio puede hablar con tu base de datos.

---

## 7. Imágenes y videos pendientes

El sitio ya tiene los espacios listos. Sube el archivo con el nombre exacto, vuelve a publicar (`firebase deploy --only hosting`) y aparece solo.

| Qué | Carpeta y nombre |
|---|---|
| Imagen destacada de cada etapa | `public/img/destacados/fundamentos.jpg`, `estudio.jpg`, `avanzados.jpg` (el nombre del proyecto y la materia se editan en `index.html`) |
| Visitas a estudios (10) | `public/img/visitas/visita-01.jpg` … `visita-10.jpg` |
| LightBox Expo (10) | `public/img/eventos/lightbox-expo-01.jpg` … `-10.jpg` |
| Pixelatl (10) | `public/img/eventos/pixelatl-01.jpg` … `-10.jpg` |
| GDC 2027 / Annecy 2027 (10 c/u, después del evento) | `public/img/eventos/gdc-2027-01.jpg` …, `annecy-2027-01.jpg` … |
| Proyectos de tesis | Llena `public/tesis/proyectos.json` (incluye un ejemplo); portadas en `public/img/tesis/`, videos en `public/videos/tesis/` o un ID de YouTube |
| Fotos de testimonios | `public/img/testimonios/` (ver el `LEEME.md` de esa carpeta) |
| Logos de estudios sin logo | `public/img/practicas/logos/` (ver su `LEEME.md`) |
| Video «Experiencias inmersivas» (falta) | `public/videos/Campo-Experiencias-inmersivas.mp4` (y `.webm`) |
| Video de fondo de Festivales | `public/videos/festivales.mp4`; después cambia `data-video="off"` por `data-video="on"` en la sección `festivales` de `index.html` |

Tamaños recomendados: fotos en JPG o WebP de máximo 1600 px de ancho y menos de 400 KB; videos de fondo sin audio y de menos de 8 MB.

---

## 8. Bolsa de trabajo

En GitHub, las vacantes se actualizaban solas cada día con GitHub Actions. En Firebase Hosting tienes dos opciones:

- **A mano:** desde `laed-sitio`, corre `node herramientas/actualizar-vacantes.mjs` y luego `firebase deploy --only hosting`.
- **Automático:** conserva el repositorio de GitHub y agrega al workflow un paso de despliegue a Firebase. Si quieres, lo preparo.

---

## 9. Si algo falla

| Síntoma | Causa probable |
|---|---|
| «Nombre o contraseña incorrectos» con datos correctos | El nombre está escrito en otro orden que en `padron.csv`, o hay un nombre repetido (revisa `usuarios-asignados.csv`). |
| «Tu cuenta está registrada como ExLAED…» | Eligió el perfil equivocado en la pantalla de acceso, o hay que actualizar su perfil en `padron.csv`. |
| El sitio sigue diciendo «modo demostración» | `enabled` sigue en `false` en `public/laed-firebase-config.js`, o no volviste a publicar. |
| `Error: Could not load the default credentials` | Falta configurar `GOOGLE_APPLICATION_CREDENTIALS` en esa terminal (paso 3 de la sección 5). |
| `auth/invalid-password` al cargar | Esa matrícula tiene menos de 6 dígitos. |
| `firebase: command not found` | Falta `npm install -g firebase-tools`, o hay que cerrar y abrir la terminal. |

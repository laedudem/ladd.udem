# Procesador de Comunidad LAED (Google Apps Script)

Corre con **tu cuenta institucional** cada 5 minutos. Usa los permisos de esa cuenta sobre el proyecto de Firebase, así que **no hay llaves ni contraseñas guardadas** en el script ni en el repositorio. Los avisos de Prácticas salen de tu correo.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `Nucleo.gs` | Decisiones (coincide o no con el padrón, sincronización, validaciones). Sin llamadas externas; se prueba con `test/procesador.test.mjs`. |
| `Servicios.gs` | Acceso a Firestore e Identity Toolkit por REST con tu token, y conteo del cupo diario de correos. |
| `Procesador.gs` | El ciclo de cada 5 minutos y las funciones que se ejecutan a mano. |
| `appsscript.json` | Permisos que pide el script. |

## Instalación (una sola vez)

1. Entra a <https://script.google.com> con tu cuenta institucional (la que es **Propietario** del proyecto de Firebase) y crea un proyecto llamado *Procesador Comunidad LAED* (uno por proyecto de Firebase: pruebas y producción; ver «Fase 5 · paso 6» en `../LEEME.md`).
2. **Configuración del proyecto** (engrane) → marca **Mostrar el archivo de manifiesto «appsscript.json»**. Abre `appsscript.json` en el editor y reemplaza su contenido por el de este repositorio.
3. Crea tres archivos de secuencia de comandos con los nombres `Nucleo`, `Servicios` y `Procesador`, y pega en cada uno el contenido del archivo `.gs` correspondiente. Borra el archivo `Código.gs` vacío.
4. **Configuración del proyecto → Propiedades de la secuencia de comandos**. Agrega:

   | Propiedad | Valor |
   | --- | --- |
   | `PROYECTO_ID` | `comunidad-laed-pruebas` |
   | `ADMIN_CORREO` | Tu correo institucional (recibe los avisos de Prácticas) |
   | `PRINCIPAL_CLAVE` | Tu número de empleado |
   | `PRINCIPAL_NOMBRE` | Tu nombre completo |
   | `PRINCIPAL_CORREO` | Tu correo institucional `@udem.edu` |
   | `INVITACIONES_DIA` | `100` (máximo 140; Firebase permite 150 correos de contraseña al día y se deja margen para «Olvidé mi contraseña») |
   | `INVITAR_PADRON` | `no` (con `si`, todo el padrón recibe invitación sin pedir acceso, en tandas diarias) |
   | `PADRON_HOJA_ID` | ID de la hoja de cálculo del padrón (ver abajo) |
   | `PANEL_URL` | Opcional. Por omisión, `https://<PROYECTO_ID>.web.app/acceso/solicitudes.html` (el enlace de los avisos) |

5. En el editor elige la función **`probarConexion`** y pulsa **Ejecutar**. Google te pedirá autorizar los permisos: revisa que la cuenta sea la institucional y acepta. El registro debe terminar con «Conexión correcta. No se escribió nada.»
6. Ejecuta **`crearPrincipal`**. Te llega el correo de Firebase: crea tu contraseña (15 caracteres o más). En el siguiente ciclo tu cuenta queda activa como administrador principal.
7. Ejecuta **`instalarActivador`**. Desde ese momento `procesar` corre cada 5 minutos. Puedes verlo en **Activadores** (reloj) y sus registros en **Ejecuciones**.

## El padrón

Crea una hoja de cálculo **privada** en tu Drive institucional, compartida solo con quien administre. La primera fila lleva estos encabezados:

| matricula | nomina | nombre | rol | correo | generacion | estado |
| --- | --- | --- | --- | --- | --- | --- |
| 100001 | | Nombre Apellido | alumno | nombre.apellido@udem.edu | | activo |
| 200001 | | Nombre Apellido | exlaed | correo.personal@gmail.com | 2019 | activo |
| | 30001 | Nombre Apellido | profesor | nombre.apellido@udem.edu | | activo |

- `matricula` para alumnos y ExLAED; `nomina` para profesores (y colaboradores). Los encabezados aceptan acentos (`matrícula`, `nómina`). Una hoja anterior con una sola columna `clave` también funciona.

- `rol`: `alumno`, `exlaed` o `profesor`. Alumnos y profesores con correo `@udem.edu`; ExLAED con su correo personal y su `generacion`.
- `estado`: `activo` o `baja`. Una baja deshabilita la cuenta y cierra sus sesiones.
- Para pasar a alguien de **Alumno a ExLAED**, cambia su `rol` a `exlaed`, su `correo` al personal, agrega su `generacion` y vuelve a cargar: el procesador cambia el rol y le manda el enlace al correo nuevo.
- El ID de la hoja es la parte de la dirección entre `/d/` y `/edit`.

El ciclo solo revisa las filas del padrón que cambiaron desde el ciclo anterior. **Si cambias `INVITAR_PADRON` a `si` después de cargar el padrón, vuelve a ejecutar `cargarPadron`**: así las filas cuentan como cambiadas y el siguiente ciclo manda las invitaciones (respetando `INVITACIONES_DIA`).

Primero ejecuta **`revisarPadron`**: muestra cuántas filas son válidas, por rol, y los errores, sin escribir nada. Si todo está bien, ejecuta **`cargarPadron`**. La hoja nunca se sube al repositorio.

## Catálogos de consulta (Fase 5)

Los listados que solo ve la comunidad (Referencias de VFX y, después, biblioteca, vacantes y estudios) **no viven en el repositorio público**: son archivos `.json` en una carpeta privada de tu Drive institucional.

1. Sube cada archivo a esa carpeta con su nombre (`referencias.json`, …). Para editar un listado, reemplaza el archivo.
2. Agrega la propiedad `CATALOGOS_CARPETA_ID` con el ID de la carpeta (lo que va después de `/folders/` en su dirección).
3. Ejecuta **`revisarCatalogos`** (vista previa, no escribe) y luego **`cargarCatalogos`**. Después, el ciclo revisa la carpeta cada 30 minutos y solo vuelve a cargar lo que cambió.

Cada archivo se guarda como un solo documento `catalogos/{nombre}` (máximo 900 KB). Por omisión lo leen: `referencias` y `biblioteca` alumnos, ExLAED y profesores; `vacantes` alumnos y ExLAED; `estudios` alumnos y profesores. Otro nombre necesita `"_audiencia": ["alumno", "exlaed", "profesor"]` dentro del archivo. Esta función usa el permiso de **solo lectura de Drive**.

## Avisos a la administración (Fase 4)

Al final de cada ciclo, el procesador te escribe desde tu cuenta institucional (texto plano, sin datos del padrón; el único enlace es el del panel):

| Aviso | Cuándo |
| --- | --- |
| Solicitud por revisar | Cada solicitud que no se pudo aprobar sola o que quedó en revisión. |
| Resumen de ráfaga | Si en una hora llegarían más de 5 avisos, las solicitudes se juntan y llegan en un solo correo una hora después. |
| Resumen diario | Una vez al día, desde las 8:00 (hora de Monterrey), solo si hay solicitudes pendientes. |
| Alertas | Cambio en los permisos de administración; 3 ciclos seguidos con error (máximo una vez al día); cupo diario de invitaciones agotado. |

Para probarlo sin tocar nada real, ejecuta **`probarAvisos`**: manda los cuatro tipos marcados `[PRUEBA]`, con una ráfaga simulada de 8 solicitudes en un solo resumen.

Propiedades opcionales (si no existen, se usan los valores entre paréntesis): `AVISOS` (`si`; `no` los apaga), `AVISOS_POR_HORA` (`5`), `RESUMEN_HORA` (`8`), `PANEL_URL` (la página de Solicitudes del proyecto).

## Historial de aprobaciones

Cada vez que el procesador crea una cuenta, guarda en el mismo paso su registro en `aprobaciones/` con quién fue aprobado, cómo, cuándo y por quién. Ese registro no se vuelve a escribir: el estado actual se lee de la ficha y los cambios quedan en la bitácora.

Para las cuentas que ya existían antes de esta versión, ejecuta una vez **`reconstruirAprobaciones`**. Toma los datos de la ficha, el padrón y la solicitud, marca los registros como «reconstruido» y no cambia ninguna cuenta. Si la vuelves a ejecutar, no duplica nada.

## Solicitudes que ya resolvió una cuenta activa (2/1/2027)

**Error que corrige:** una solicitud que quedó «pendiente» (la persona aún no estaba en el padrón, escribió otro correo o su cuenta estaba suspendida) no volvía a revisarse cuando su cuenta se creaba por otra vía (carga del padrón, alta desde Cuentas, reenvío) y se activaba. El panel de Solicitudes la seguía mostrando.

**Regla:** el procesador pasa la solicitud a `cuenta_activa` solo si la cuenta activa coincide en los tres identificadores del sistema: clave de la ficha, correo de la cuenta de Authentication y rol. Si coincide solo una parte, no decide: deja un aviso en la tarjeta (`otro_rol`, `misma_clave` o `mismo_correo`) y la administración resuelve. Nunca borra solicitudes ni cambia cuentas, roles o el padrón. Cada cierre guarda `estadoAnterior`, `cerrada`, `cuenta` y un registro `cerrar_solicitud` en la bitácora.

**Cuándo corre:** al activarse una cuenta (una lectura) y, cada hora, sobre las solicitudes por decidir.

**Cómo se enciende:**
1. Pega las versiones nuevas de `Nucleo.gs` y `Procesador.gs`.
2. Ejecuta `revisarSolicitudesResueltas()`: solo lee y muestra, sin nombres ni correos, qué se cerraría y qué quedaría con aviso.
3. Si el resultado es correcto, agrega la propiedad `CERRAR_SOLICITUDES_RESUELTAS` = `si`. El siguiente ciclo aplica el cierre (o ejecuta `cerrarSolicitudesResueltas()` para hacerlo ya).
4. Para deshacer: cambia la propiedad a `no` y ejecuta `revertirSolicitudesResueltas()`.

## Qué hace cada ciclo

1. Solicitudes nuevas: si coinciden con el padrón, cuenta + invitación; si no, pasan a revisión.
2. Solicitudes aprobadas en el módulo: cuenta + invitación (y alta manual en el padrón si la persona no estaba).
3. Padrón actualizado: cambios de rol, de correo y bajas.
4. Fichas cambiadas por la administración: suspender, bloquear o reactivar la cuenta.
5. Cuentas invitadas que ya crearon su contraseña: correo verificado y ficha activa.
6. Prácticas: aviso a la coordinación de cada solicitud nueva y envío al estudio de las que un profesor autorizó. La revisión de que quien aprobó es profesor ahora busca la ficha por clave en `miembros` (antes buscaba un correo `<matrícula>@laed.udem` que no existía).
7. Recursos de profesores: guarda en Drive los archivos que suben los profesores autorizados, crea la miniatura y deja la evaluación para la administración (ver abajo).

Cada acción queda en la bitácora (`auditoria`) con actor `procesador`.

## Consumo del plan gratuito

Cada ciclo hace pocas consultas pequeñas (solo lo que cambió desde el ciclo anterior): unas 2,000 lecturas al día de las 50,000 gratuitas. Con cuentas de Google Workspace, Apps Script permite 6 horas de activadores al día; cada ciclo tarda segundos.

## Invitaciones del padrón por prioridad

Con `INVITAR_PADRON = si`, en cada ciclo el procesador invita a quien está en el padrón y todavía no tiene cuenta, hasta el cupo diario `INVITACIONES_DIA` (máximo 140). Primero ExLAED, luego alumnos y al final profesores; dentro de cada grupo, por clave. Manda hasta 25 por ciclo. Al día siguiente sigue con quien falte, sin volver a cargar la hoja. Cuando ya no quedan pendientes, deja de revisar hasta el día siguiente o hasta que se ejecute `cargarPadron`.

## Reenviar invitaciones caducadas

Después de crear la contraseña, la página de Firebase muestra **«Continuar»** y regresa a `acceso/` con el aviso «Tu contraseña quedó lista». La dirección sale de la propiedad `ACCESO_URL`; si no existe, usa `https://<PROYECTO_ID>.web.app/acceso/index.html?listo=1`. Al publicar en `laedudem.github.io`, cambia `ACCESO_URL` a esa dirección (el dominio debe estar en *Authentication → Dominios autorizados*). Si Firebase la rechaza, el correo sale igual, sin el botón.

El enlace para crear contraseña que manda Firebase caduca en 1 hora. Para mandar uno nuevo a quien todavía no creó su contraseña, en el editor de Apps Script elige la función y pulsa **Ejecutar**:

- `reenviarInvitacionesAlumnos`: solo alumnos con la cuenta «invitada».
- `reenviarInvitaciones`: todas las cuentas «invitadas» (alumnos, ExLAED y profesores).

Usa el correo del padrón, respeta el cupo diario (`INVITACIONES_DIA`) y deja cada envío en la bitácora. En el registro de ejecución dice cuántas salieron y cuántas faltan por cupo; si faltan, vuelve a ejecutarla al día siguiente. No toca cuentas activas ni dadas de baja. Cada persona también puede pedir el enlace en **acceso → Olvidé mi contraseña**.

## Recursos de profesores en Guías y herramientas

Los profesores que autoriza el administrador propietario (en **Cuentas**, «Recursos en Guías y herramientas») suben archivos desde *Guías y herramientas*. El plan gratuito de Firebase no incluye Storage, así que el navegador manda el archivo en partes a Firestore (`subidas/{id}/partes`) y el procesador lo junta y lo guarda en una carpeta de Drive de la cuenta institucional. Después borra las partes.

**Puesta en marcha (una vez):**

1. En el Drive de la cuenta institucional, crea una carpeta solo para esto (por ejemplo «Comunidad LAED · Recursos de profesores»). Copia su ID: es la parte de la dirección que sigue a `/folders/`.
2. En Apps Script, **Configuración del proyecto → Propiedades de la secuencia de comandos**, agrega `RECURSOS_CARPETA_ID` con ese ID.
3. Pega las versiones nuevas de `Nucleo.gs`, `Servicios.gs`, `Procesador.gs` y `appsscript.json`. El permiso de Drive cambió de solo lectura a lectura y escritura, así que ejecuta `procesar` una vez a mano y acepta la nueva autorización.

**Qué hace cada ciclo (hasta 3 archivos por ciclo):**

- Revisa formato, tamaño y que el contenido corresponda al formato: PDF, Word, PowerPoint, Excel y texto hasta 20 MB; imágenes JPG, PNG o WebP hasta 10 MB. Videos, audio, ZIP y formatos antiguos de Office no se admiten. Si algo no cuadra, el recurso pasa a «Requiere ajustes» con el motivo.
- **Videos:** no se suben. El profesor pega el enlace de Google Drive u OneDrive y solo se guarda el enlace. En cada ciclo, el procesador revisa los videos de Drive que llegaron a revisión: que el archivo sea un video compartido como «Cualquier persona con el enlace · Lector». Si no, el recurso vuelve al profesor con las instrucciones. Los de OneDrive no se pueden revisar desde aquí; la administración los confirma en la vista previa. El video nunca se descarga ni se copia. **YouTube** solo se acepta para videos propios del profesor, exclusivos para UDEM y sin distribución externa: el profesor lo declara al guardarlo (se recomienda «No listado»). El procesador consulta oEmbed de YouTube: si el video es privado, no permite insertarse o no existe, vuelve al profesor; si está bien, deja en la evaluación el nombre del canal para que la administración confirme que es del profesor.
- Guarda el archivo en la carpeta con acceso de **lectura para quien tenga el enlace** (así se ve la vista previa dentro de la página). El enlace solo se muestra a personas con sesión y al público que la administración elija; aun así, quien lo reciba de otra persona podría abrirlo. No subas material confidencial.
- Si el navegador no pudo hacer la miniatura (PDF, documentos), la toma de Drive.
- Calcula una evaluación orientativa (utilidad, relevancia, aplicabilidad y alcance, de 0 a 3) y la guarda en `recursos_eval`, que solo lee el administrador propietario. Nunca descarta un recurso: solo sugiere si sirve a toda la comunidad o a una materia o grupo.
- Cuando el profesor reemplaza un archivo, el anterior va a la papelera de Drive. Cuando elimina un recurso, el archivo va a la papelera y se borran el recurso y su evaluación.
- Las subidas abandonadas (más de 24 horas sin terminar) se borran.

**Guías y procesos agrupados:** un profesor puede reunir varias partes (videos y documentos) en una guía completa, un flujo de trabajo, una serie por volúmenes o un tutorial por capítulos. El grupo es un recurso más (`estructura`) y cada parte es un recurso con `grupo` y `parte`, que pasa por la misma carga y revisión. El procesador evalúa el grupo con sus partes y, si el profesor lo elimina, borra también sus partes y manda sus archivos a la papelera. El avance de cada alumno se guarda en `avance_recursos/{uid}`.

La decisión (publicar, mantener restringido, pedir ajustes o archivar) se toma en **Administración → Recursos** y queda en la bitácora.

**Consumo:** un archivo de 20 MB ocupa unas 43 partes; escribirlas y leerlas usa unas 90 operaciones del plan gratuito (20,000 escrituras y 50,000 lecturas al día). Firestore cobra por almacenamiento solo arriba de 1 GiB, y las partes se borran al procesarse.

## Contactos de prácticas de los estudios (Fase 5)

El procesador manda una solicitud de prácticas al estudio solo si ese estudio tiene un contacto activo en `estudios_privado/{id}`. Ninguna página puede leer esa colección.

1. En la misma carpeta privada de Drive de los catálogos (`CATALOGOS_CARPETA_ID`), crea un archivo llamado exactamente `contactos-estudios.json`.
2. Usa el mismo `id` que el estudio tiene en `estudios.json`. Ejemplo (los datos son de muestra):

```json
{ "contactos": [
  { "id": "liquid-development", "correo_practicas": "practicas@ejemplo.com", "nombre_contacto": "Nombre Apellido", "activo": true, "vigencia": "2027-12-31" }
] }
```

- `activo`: `true` o `false`. Un estudio que quites del archivo queda inactivo y ya no recibe envíos.
- `vigencia`: opcional, AAAA-MM-DD. Con el convenio vencido el envío se marca como «Error al enviar».
- Se carga junto con los catálogos (cada 30 minutos, o con `cargarCatalogos`). Nunca se publica como catálogo.
- `revisarCatalogos` muestra si el archivo es válido sin escribir nada.

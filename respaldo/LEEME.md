# Respaldo administrativo de Comunidad LAED

Firestore es la fuente operativa. Cada lunes (y cuando se lance a mano), GitHub Actions hace una **copia cifrada** de la información administrativa y la guarda en la rama `respaldo-admin`. El repositorio es público: lo que se guarda solo se puede leer con la **llave privada**, que tiene únicamente el administrador propietario y nunca se sube a GitHub.

## Qué se respalda

- Profesores y colaboradores: padrón (clave, nombre, correo UDEM, cargo, nivel, estado) y ficha (rol, permiso, estado). Sin datos de inicio de sesión.
- Academias y perfiles docentes (academias y liderazgo).
- Semestres, responsable de prácticas e historial de asignaciones; semestre en curso.
- Contactos de estudios con convenio.
- Catálogos administrativos: estudios, prácticas curadas, vacantes curadas, biblioteca y referencias.

## Qué no se respalda nunca

- Alumnos, ExLAED y solicitudes.
- Registros de prácticas y sus evidencias.
- Bitácora.
- Contraseñas: Firebase no las expone.
- Tokens, configuración del procesador y credenciales.

La lista está cerrada en `scripts/respaldo-admin.mjs`: cualquier campo que no esté en ella se descarta, y si aparece un campo con nombre de credencial, el respaldo se detiene.

## Configuración (una sola vez)

1. **Llave de cifrado.** En Cloud Shell:

   ```
   sudo apt-get install -y age && age-keygen -o ~/llave-respaldo-laed.txt
   ```

   El comando muestra `Public key: age1…`.
   - **Llave pública:** se guarda en `respaldo/llave-publica-age.txt` (una sola línea). Puede ser pública.
   - **Llave privada:** es el archivo `~/llave-respaldo-laed.txt`. Descárgalo (menú ⋮ de Cloud Shell → Descargar) y guárdalo en tu gestor de contraseñas o en una unidad personal.
   - Después bórralo de Cloud Shell con `shred -u ~/llave-respaldo-laed.txt`.
   - **Sin la llave privada, los respaldos no se pueden abrir.** No la subas al repositorio, no la mandes por chat ni por correo.

2. **Cuenta de servicio de solo lectura.** En Cloud Shell, con tu cuenta de propietario:

   ```
   gcloud iam service-accounts create respaldo-admin --project=comunidad-laed --display-name="Respaldo administrativo LAED (solo lectura)"
   MIEMBRO=$(gcloud iam service-accounts get-iam-policy bolsa-vacantes@comunidad-laed.iam.gserviceaccount.com --project=comunidad-laed --flatten=bindings --filter='bindings.role:roles/iam.workloadIdentityUser' --format='value(bindings.members)' | head -1)
   echo "$MIEMBRO"
   gcloud iam service-accounts add-iam-policy-binding respaldo-admin@comunidad-laed.iam.gserviceaccount.com --project=comunidad-laed --role=roles/iam.workloadIdentityUser --member="$MIEMBRO"
   for P in comunidad-laed-pruebas comunidad-laed; do gcloud projects add-iam-policy-binding $P --member=serviceAccount:respaldo-admin@comunidad-laed.iam.gserviceaccount.com --role=roles/datastore.viewer --condition=None; done
   ```

   - `$MIEMBRO` es el mismo permiso sin llaves que ya usa la actualización de la bolsa: solo este repositorio puede usar la cuenta.
   - `roles/datastore.viewer` solo permite leer.

3. **Proyecto.** Mientras dure el piloto se respalda `comunidad-laed-pruebas`. Para respaldar el definitivo, crea en GitHub la variable del repositorio `RESPALDO_PROYECTO` con el valor `comunidad-laed` (Settings → Secrets and variables → Actions → Variables).

## Recuperación

En Cloud Shell, con tu cuenta de propietario:

1. Descarga el respaldo de la rama `respaldo-admin`, carpeta `respaldos/` (por ejemplo, `comunidad-laed-pruebas-2027-01-11.json.age`).
2. Sube tu llave privada a Cloud Shell solo mientras restauras.
3. Corre:

   ```
   cd ~/ladd.udem && git pull
   age -d -i ~/llave-respaldo-laed.txt -o /tmp/respaldo.json ~/comunidad-laed-pruebas-2027-01-11.json.age
   export ACCESS_TOKEN=$(gcloud auth print-access-token)
   node scripts/respaldo-admin.mjs restaurar comunidad-laed-pruebas /tmp/respaldo.json                         # simulacro: solo muestra qué haría
   node scripts/respaldo-admin.mjs restaurar comunidad-laed-pruebas /tmp/respaldo.json --aplicar               # crea lo que falta
   node scripts/respaldo-admin.mjs restaurar comunidad-laed-pruebas /tmp/respaldo.json --aplicar --sobrescribir   # además, regresa lo que cambió
   shred -u /tmp/respaldo.json ~/llave-respaldo-laed.txt
   ```

Cómo se comporta la restauración:

- **Nunca borra nada.**
- **No toca las cuentas** (`miembros`). Si las cuentas se recrearon, los uid nuevos se reasignan por clave de profesor.
- **Profesores sin cuenta:** el simulacro los lista por clave. Dalos de alta en Cuentas y vuelve a restaurar.
- **Sin correos:** los profesores del padrón se restauran sin «invitar», así que no se envía ninguna invitación.
- **Bitácora:** cada restauración aplicada queda registrada como «restaurar_respaldo».
- **Archivos alterados:** si el respaldo está dañado o fue modificado, la huella no coincide y no se restaura.

## Pruebas

`scripts/test/respaldo.test.mjs` corre en el emulador en cada cambio (workflow «Pruebas de reglas»). Comprueba cinco cosas:

- Solo se respalda lo administrativo.
- El cifrado y el descifrado funcionan.
- Se recupera con uid nuevos, sin borrar ni enviar invitaciones.
- Un cambio local solo se sobrescribe si se pide.
- Un archivo alterado se rechaza.

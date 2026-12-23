/* ─────────────────────────────────────────────────────────────
   LAED · CONTACTOS DE PRÁCTICAS DE CADA ESTUDIO  (admin/cargar-contactos.mjs)

   Corre SOLO en la computadora de la coordinación. Los correos de los
   estudios NO van en el sitio público (practicas/estudios.json): van en
   Firestore estudios_privado/{id}, que el navegador no puede leer.
   La Cloud Function enviarPractica solo envía a estos contactos.

   Uso:
     export GOOGLE_APPLICATION_CREDENTIALS=/ruta/segura/cuenta-servicio.json
     node cargar-contactos.mjs contactos-estudios.csv

   contactos-estudios.csv (con encabezado; el .gitignore impide subirlo):
     id,correo_practicas,nombre_contacto,vigencia,activo
     exodo,practicas@ejemplo.com,Nombre Apellido,2027-12-31,si

   id = el "id" del estudio en practicas/estudios.json.
   vigencia = fecha de fin del convenio (AAAA-MM-DD) o vacío.
   ───────────────────────────────────────────────────────────── */
import { readFileSync } from 'node:fs';
import admin from 'firebase-admin';

admin.initializeApp();
const db = admin.firestore();
const archivo = process.argv[2];
if (!archivo) { console.error('Uso: node cargar-contactos.mjs contactos-estudios.csv'); process.exit(1); }

const ids = new Set(JSON.parse(readFileSync(new URL('../../practicas/estudios.json', import.meta.url))).estudios.map((e) => e.id));
const filas = readFileSync(archivo, 'utf8').split(/\r?\n/).slice(1).filter((l) => l.trim());
let ok = 0;
for (const l of filas) {
  const [id, correo, nombre, vigencia, activo] = l.split(',').map((x) => (x || '').trim());
  try {
    if (!ids.has(id)) throw new Error(`id "${id}" no existe en practicas/estudios.json`);
    if (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(correo)) throw new Error('correo inválido');
    if (vigencia && !/^\d{4}-\d{2}-\d{2}$/.test(vigencia)) throw new Error('vigencia debe ser AAAA-MM-DD');
    await db.doc(`estudios_privado/${id}`).set({
      correo_practicas: correo.toLowerCase(), nombre_contacto: nombre.slice(0, 80), vigencia: vigencia || null,
      activo: /^(si|sí|true|1)$/i.test(activo), actualizado: admin.firestore.FieldValue.serverTimestamp()
    });
    ok++; console.log('✓', id);
  } catch (e) { console.error('✗', id, '-', e.message); }
}
console.log(`${ok} de ${filas.length} contactos cargados.`);

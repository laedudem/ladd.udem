/* ─────────────────────────────────────────────────────────────
   LAED · ALTA DE CUENTAS DESDE EL PADRÓN  (admin/crear-cuentas.mjs)

   Corre SOLO en la computadora de la coordinación, nunca en el sitio.
   Usa la cuenta de servicio de Firebase (NO la subas a ningún lado).

   ACCESO QUE CREA
     Usuario:     el nombre de la persona (en el sitio puede escribirlo
                  con o sin acentos, mayúsculas o espacios extra).
     Contraseña:  su matrícula (o nómina, para profesores).
     Primer ingreso: el sitio le pide crear una contraseña propia,
                  salvo que uses --sin-cambio.

   Uso:
     cd admin
     npm install
     export GOOGLE_APPLICATION_CREDENTIALS=/ruta/segura/cuenta-servicio.json   (Windows: set GOOGLE_APPLICATION_CREDENTIALS=C:\ruta\cuenta-servicio.json)
     node crear-cuentas.mjs padron.csv                  alta y actualización
     node crear-cuentas.mjs padron.csv --sin-cambio     no pedir contraseña nueva al entrar
     node crear-cuentas.mjs --restablecer 512345        la contraseña vuelve a ser la matrícula
     node crear-cuentas.mjs --admin 512345              da permisos de coordinación
     node crear-cuentas.mjs --baja 512345               desactiva la cuenta (no la borra)

   padron.csv (UTF-8, con encabezado; el correo es opcional):
     nombre,matricula,perfil,correo
     Regina Garza López,512345,alumno,regina@correo.com
     "Fernández, Ignacio",498765,egresado,
     Ana Pérez Ruiz,100234,profesor,ana.perez@udem.edu

   perfil: alumno | egresado | profesor

   Resultado: crea usuarios-asignados.csv con el usuario exacto de cada
   persona. Si dos personas se llaman igual, la segunda recibe un número
   al final (p. ej. «jose.garcia.2»): avísale que entre con ese usuario.
   Ese archivo tiene datos personales: no lo subas a ningún lado.
   ───────────────────────────────────────────────────────────── */
import { readFileSync, writeFileSync } from 'node:fs';
import admin from 'firebase-admin';

const AUTH_EMAIL_DOMAIN = 'laed.udem';   // = authEmailDomain en public/laed-firebase-config.js

admin.initializeApp();
const auth = admin.auth();
const db = admin.firestore();
const args = process.argv.slice(2);
const SIN_CAMBIO = args.includes('--sin-cambio');

/* Nombre → usuario técnico. DEBE ser idéntica a usuarioDe() en public/laed-auth.js */
function usuarioDe(nombre) {
  return String(nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/ñ/g, 'n').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').replace(/\.{2,}/g, '.')
    .slice(0, 60).replace(/\.+$/, '');
}

/* CSV sencillo con soporte de comillas ("Apellido, Nombre") */
function filasCSV(texto) {
  const filas = [];
  for (const linea of texto.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!linea.trim()) continue;
    const celdas = []; let cur = '', q = false;
    for (let i = 0; i < linea.length; i++) {
      const c = linea[i];
      if (q) { if (c === '"' && linea[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === ',' || c === ';') { celdas.push(cur.trim()); cur = ''; } else cur += c;
    }
    celdas.push(cur.trim());
    filas.push(celdas);
  }
  return filas;
}

async function porMatricula(mat) {
  const r = await db.collection('padron').doc(mat).get();
  if (!r.exists || !r.data().uid) throw new Error(`La matrícula ${mat} no está en el padrón.`);
  return r.data();
}

/* ── Comandos de una sola cuenta ── */
if (['--admin', '--restablecer', '--baja'].includes(args[0])) {
  const mat = String(args[1] || '');
  if (!/^\d{5,8}$/.test(mat)) throw new Error('Matrícula inválida');
  const p = await porMatricula(mat);
  if (args[0] === '--admin') {
    const u = await auth.getUser(p.uid);
    await auth.setCustomUserClaims(p.uid, { ...(u.customClaims || {}), admin: true });
    console.log(`Listo: ${p.nombre} (${mat}) ahora tiene permisos de coordinación.`);
  } else if (args[0] === '--restablecer') {
    await auth.updateUser(p.uid, { password: mat, disabled: false });
    await auth.revokeRefreshTokens(p.uid);
    await db.doc(`claves/${p.uid}`).set({ pendiente: !SIN_CAMBIO, restablecida: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    console.log(`Listo: ${p.nombre} entra con usuario «${p.usuario}» y su matrícula como contraseña.`);
  } else {
    await auth.updateUser(p.uid, { disabled: true });
    await auth.revokeRefreshTokens(p.uid);
    await db.doc(`padron/${mat}`).set({ activo: false }, { merge: true });
    console.log(`Listo: la cuenta de ${p.nombre} (${mat}) quedó desactivada.`);
  }
  process.exit(0);
}

/* ── Alta masiva desde padron.csv ── */
const file = args.find((a) => !a.startsWith('--'));
if (!file) { console.error('Uso: node crear-cuentas.mjs padron.csv [--sin-cambio]'); process.exit(1); }

const filas = filasCSV(readFileSync(file, 'utf8'));
const enc = filas.shift().map((h) => usuarioDe(h));
const col = (n) => enc.indexOf(n);
if (col('nombre') < 0 || col('matricula') < 0 || col('perfil') < 0) {
  console.error('El encabezado debe tener al menos: nombre,matricula,perfil'); process.exit(1);
}

const usados = new Map();            // usuario → matrícula (para detectar nombres repetidos)
const salida = [['nombre', 'matricula', 'perfil', 'usuario', 'estado']];
let altas = 0, cambios = 0, errores = 0;

for (const f of filas) {
  const nombre = (f[col('nombre')] || '').replace(/\s+/g, ' ').trim();
  const matricula = (f[col('matricula')] || '').replace(/\D/g, '');
  const perfil = (f[col('perfil')] || '').toLowerCase().trim();
  const correo = col('correo') >= 0 ? (f[col('correo')] || '').trim().toLowerCase() : '';
  try {
    if (nombre.length < 3) throw new Error('falta el nombre');
    if (!/^\d{6,8}$/.test(matricula)) throw new Error('la matrícula debe tener de 6 a 8 dígitos (Firebase exige contraseñas de 6 o más)');
    if (!['alumno', 'egresado', 'profesor'].includes(perfil)) throw new Error('perfil debe ser alumno, egresado o profesor');
    if (correo && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(correo)) throw new Error('correo inválido');

    // ¿Ya existe esta matrícula? Conserva su usuario y su contraseña actual.
    const previo = await db.doc(`padron/${matricula}`).get();
    let usuario = previo.exists && previo.data().usuario;
    let user;
    if (usuario) {
      user = await auth.getUser(previo.data().uid);
      cambios++;
    } else {
      const base = usuarioDe(nombre);
      if (base.length < 3) throw new Error('el nombre no genera un usuario válido');
      usuario = base;
      for (let n = 2; ; n++) {                       // nombres repetidos → .2, .3…
        const ocupado = usados.has(usuario) || await auth.getUserByEmail(`${usuario}@${AUTH_EMAIL_DOMAIN}`).then(() => true, () => false);
        if (!ocupado) break;
        usuario = `${base}.${n}`;
      }
      user = await auth.createUser({ email: `${usuario}@${AUTH_EMAIL_DOMAIN}`, emailVerified: true, password: matricula, displayName: nombre, disabled: false });
      await db.doc(`claves/${user.uid}`).set({ pendiente: !SIN_CAMBIO, creada: admin.firestore.FieldValue.serverTimestamp() });
      altas++;
    }
    usados.set(usuario, matricula);

    await db.doc(`padron/${matricula}`).set({
      nombre, usuario, perfil, uid: user.uid, activo: true,
      ...(correo ? { correo } : {}),
      actualizado: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    await auth.updateUser(user.uid, { displayName: nombre, disabled: false });
    await auth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), matricula, perfil, usuario });
    salida.push([nombre, matricula, perfil, usuario, previo.exists ? 'actualizada' : 'nueva']);
  } catch (e) {
    errores++;
    salida.push([nombre, matricula, perfil, '', 'ERROR: ' + e.message]);
    console.error(`${nombre || '(sin nombre)'} · ${matricula || '(sin matrícula)'}: ${e.message}`);
  }
}

const csv = salida.map((r) => r.map((c) => /[",;\n]/.test(c) ? `"${String(c).replace(/"/g, '""')}"` : c).join(',')).join('\n');
writeFileSync('usuarios-asignados.csv', '\uFEFF' + csv + '\n');
console.log(`Altas: ${altas} · Actualizadas: ${cambios} · Con error: ${errores}`);
console.log('Revisa usuarios-asignados.csv: ahí está el usuario exacto de cada persona.');
process.exit(0);

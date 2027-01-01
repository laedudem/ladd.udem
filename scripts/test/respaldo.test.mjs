// Prueba del respaldo administrativo y su recuperación, en el emulador de Firestore (CI).
// Correr dentro de: firebase emulators:exec --only firestore "node --test ../scripts/test/respaldo.test.mjs"
// Usa age (cifrado) si está instalado, como en el workflow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const P = 'demo-laed', RAIZ = `projects/${P}/databases/(default)/documents`, BASE = `http://${HOST}/v1/${RAIZ}`;
const H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const SCRIPT = new URL('../respaldo-admin.mjs', import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), 'respaldo-'));
const correr = (...a) => execFileSync('node', [SCRIPT, ...a], { env: { ...process.env, FIRESTORE_EMULATOR_HOST: HOST }, encoding: 'utf8' });

const v = (x) => x === null ? { nullValue: null } : typeof x === 'string' ? { stringValue: x } : typeof x === 'boolean' ? { booleanValue: x }
  : typeof x === 'number' ? { integerValue: String(x) } : Array.isArray(x) ? { arrayValue: { values: x.map(v) } }
  : x instanceof Date ? { timestampValue: x.toISOString() } : { mapValue: { fields: Object.fromEntries(Object.entries(x).map(([k, y]) => [k, v(y)])) } };
async function poner(docs) {
  const writes = Object.entries(docs).map(([k, d]) => ({ update: { name: `${RAIZ}/${k}`, fields: Object.fromEntries(Object.entries(d).map(([c, x]) => [c, v(x)])) } }));
  const r = await fetch(`${BASE}:commit`, { method: 'POST', headers: H, body: JSON.stringify({ writes }) });
  assert.ok(r.ok, await r.text());
}
const leer = async (k) => { const r = await fetch(`${BASE}/${k}`, { headers: H }); return r.status === 404 ? null : (await r.json()).fields; };
const vaciar = () => fetch(`http://${HOST}/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' });

const F = new Date('2027-01-05T15:00:00Z');
const ADMIN = {
  'miembros/uidProfeA': { clave: 'P30001', rol: 'profesor', estado: 'activa' },
  'miembros/uidDuenio': { clave: 'P30003', rol: 'profesor', estado: 'activa', admin: 'principal' },
  'miembros/uidAux': { clave: 'P30002', rol: 'profesor', estado: 'activa', admin: 'auxiliar' },
  'padron/P30001': { clave: 'P30001', nombre: 'Pablo Profesor', correo: 'pablo@udem.edu', rol: 'profesor', estado: 'activo', origen: 'alta_manual', invitar: true, nivel: 'profesor', cargo: 'Docente' },
  'padron/P30002': { clave: 'P30002', nombre: 'Aura Auxiliar', correo: 'aura@udem.edu', rol: 'profesor', estado: 'activo', origen: 'alta_manual', nivel: 'auxiliar' },
  'academias/vfx': { nombre: 'VFX', activa: true, orden: 6, actualizado: F, actualizadoPor: 'uidDuenio', ultimaAccion: 'acc_x' },
  'perfiles_docentes/uidProfeA': { academias: ['vfx'], lider: ['vfx'], actualizado: F, actualizadoPor: 'uidDuenio' },
  'periodos/PR27': { nombre: 'Primavera 2027', responsable: 'uidProfeA', ultimaAsignacion: 'as00000001', actualizado: F, actualizadoPor: 'uidDuenio' },
  'periodos/PR27/asignaciones/as00000001': { uid: 'uidProfeA', anterior: '', asignado: F, asignadoPor: 'uidDuenio' },
  'sistema/periodo_practicas': { id: 'PR27', actualizado: F, actualizadoPor: 'uidDuenio' },
  'estudios_privado/exodo/contactos/practicas-exodo-mx': { estudio_id: 'exodo', estudio_nombre: 'Éxodo', nombre: 'Laura Contacto', correo: 'practicas@exodo.mx',
    cargo: '', telefono: '', otros: '', estado: 'activo', relacion: 'practicas', creado: F, creadoPor: 'uidDuenio', actualizado: F, actualizadoPor: 'uidDuenio' },
  'catalogos/estudios': { audiencia: ['alumno', 'profesor'], datos: '{"estudios":[]}', version: 3, actualizado: F },
};
// Lo que nunca debe entrar al respaldo.
const PRIVADO = {
  'miembros/uidAlumno': { clave: '100001', rol: 'alumno', estado: 'activa' },
  'padron/100001': { clave: '100001', nombre: 'Eva Alumna', correo: 'eva@udem.edu', rol: 'alumno', estado: 'activo' },
  'practicas/100001__convenio-exodo__PR27': { matricula: '100001', estado: 'registrado', periodo: 'PR27' },
  'practicas/100001__convenio-exodo__PR27/evidencias/e1': { datos: 'data:image/png;base64,AAAA' },
  'contactos/exlaed2': { correo: 'luis@example.com', telefono: '8112345678' },
  'solicitudes/abc': { correo: 'x@example.com', estado: 'pendiente' },
  'auditoria/acc_1': { accion: 'suspender', actor: 'uidDuenio', objetivo: 'miembros/uidAlumno' },
  'catalogos/vacantes': { audiencia: ['exlaed'], datos: '{}', version: 1 },
};

test('respaldo y recuperación: solo lo administrativo, cifrado, y se recupera con uid nuevos sin borrar nada', async () => {
  await vaciar();
  await poner({ ...ADMIN, ...PRIVADO });
  const json = join(dir, 'respaldo.json');
  const salida = correr('exportar', P, json);
  assert.match(salida, /documentos/);
  assert.doesNotMatch(salida, /Pablo|pablo@|Éxodo|practicas@/);                 // los registros de Actions no muestran datos
  const r = JSON.parse(readFileSync(json, 'utf8'));
  const rutas = Object.keys(r.documentos);
  for (const k of Object.keys(ADMIN)) assert.ok(rutas.includes(k), 'falta ' + k);
  for (const k of Object.keys(PRIVADO)) assert.ok(!rutas.includes(k), 'no debía entrar ' + k);
  assert.equal(r.documentos['padron/P30001'].invitar, undefined);              // nunca se respalda «invitar»
  assert.equal(r.documentos['academias/vfx'].ultimaAccion, undefined);
  const texto = readFileSync(json, 'utf8');
  for (const s of ['Eva Alumna', 'eva@udem.edu', 'luis@example.com', '8112345678', 'base64,AAAA']) assert.ok(!texto.includes(s), 'dato privado en el respaldo: ' + s);

  // Cifrado con age, como en el workflow (si age está instalado).
  let restaurable = json;
  try { execFileSync('age', ['--version']); } catch { console.log('# age no está instalado: se omite el cifrado en esta corrida'); }
  if (existsSync('/usr/bin/age') || existsSync('/usr/local/bin/age')) {
    const llave = join(dir, 'llave.txt');
    execFileSync('age-keygen', ['-o', llave]);
    const pub = readFileSync(llave, 'utf8').match(/public key: (age1\w+)/)[1];
    execFileSync('age', ['-r', pub, '-o', join(dir, 'r.age'), json]);
    assert.ok(!readFileSync(join(dir, 'r.age')).toString('latin1').includes('Pablo'));
    execFileSync('age', ['-d', '-i', llave, '-o', join(dir, 'descifrado.json'), join(dir, 'r.age')]);
    assert.equal(readFileSync(join(dir, 'descifrado.json'), 'utf8'), texto);
    restaurable = join(dir, 'descifrado.json');
  }

  // Proyecto «nuevo»: las cuentas existen con otros uid; no hay datos administrativos.
  await vaciar();
  await poner({ 'miembros/nuevoProfeA': { clave: 'P30001', rol: 'profesor', estado: 'activa' }, 'miembros/nuevoDuenio': { clave: 'P30003', rol: 'profesor', estado: 'activa', admin: 'principal' },
    'academias/extra': { nombre: 'Extra', activa: true, orden: 99 } });
  const simulacro = correr('restaurar', P, restaurable);
  assert.match(simulacro, /Simulacro/);
  assert.match(simulacro, /P30002/);                                            // la colaboradora no tiene cuenta: se avisa
  assert.equal(await leer('academias/vfx'), null);                              // el simulacro no escribe
  correr('restaurar', P, restaurable, '--aplicar');
  assert.equal((await leer('academias/vfx')).nombre.stringValue, 'VFX');
  assert.equal((await leer('periodos/PR27')).responsable.stringValue, 'nuevoProfeA');                 // uid reasignado por clave
  assert.equal((await leer('periodos/PR27/asignaciones/as00000001')).asignadoPor.stringValue, 'nuevoDuenio');
  assert.ok(await leer('perfiles_docentes/nuevoProfeA'));
  assert.equal(await leer('perfiles_docentes/uidProfeA'), null);
  assert.equal((await leer('estudios_privado/exodo/contactos/practicas-exodo-mx')).correo.stringValue, 'practicas@exodo.mx');
  assert.equal((await leer('padron/P30001')).invitar, undefined);               // no dispara invitaciones
  assert.equal((await leer('miembros/nuevoProfeA')).admin, undefined);          // las cuentas no se tocan
  assert.ok(await leer('academias/extra'));                                     // nunca borra
  // Segunda vez: todo igual. Un cambio local solo se pisa con --sobrescribir.
  assert.match(correr('restaurar', P, restaurable, '--aplicar'), /por crear: 0 · distintos: 0/);
  await poner({ 'academias/vfx': { nombre: 'VFX (renombrada)', activa: true, orden: 6, actualizado: F, actualizadoPor: 'nuevoDuenio' } });
  correr('restaurar', P, restaurable, '--aplicar');
  assert.equal((await leer('academias/vfx')).nombre.stringValue, 'VFX (renombrada)');
  correr('restaurar', P, restaurable, '--aplicar', '--sobrescribir');
  assert.equal((await leer('academias/vfx')).nombre.stringValue, 'VFX');
  // Un respaldo alterado no se restaura.
  const alterado = JSON.parse(readFileSync(restaurable, 'utf8')); alterado.documentos['academias/vfx'].nombre = 'Otra';
  writeFileSync(join(dir, 'alterado.json'), JSON.stringify(alterado));
  assert.throws(() => correr('restaurar', P, join(dir, 'alterado.json')), /huella/);
});

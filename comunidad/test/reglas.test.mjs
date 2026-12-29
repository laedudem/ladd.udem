// Pruebas de las reglas de Firestore · Comunidad LAED · Fase 2
// Cada prueba es una celda de la matriz de permisos: lo permitido debe pasar
// y lo denegado debe fallar.
// Correr:  npx firebase emulators:exec --only firestore "node --test test/reglas.test.mjs"
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

const TS = () => firebase.firestore.FieldValue.serverTimestamp();
const sha = (s) => createHash('sha256').update(s.toLowerCase()).digest('hex');
const ANIO = new Date().getFullYear();
let env;

// ── Personas de prueba (datos ficticios) ─────────────────────────
const M = {
  alumno:     { clave: '100001', rol: 'alumno',   estado: 'activa' },
  alumno2:    { clave: '100002', rol: 'alumno',   estado: 'activa' },
  suspendido: { clave: '100003', rol: 'alumno',   estado: 'suspendida' },
  exlaed:     { clave: '200001', rol: 'exlaed',   estado: 'activa' },
  exlaed2:    { clave: '200002', rol: 'exlaed',   estado: 'activa' },
  profesor:   { clave: 'P30001', rol: 'profesor', estado: 'activa' },
  profesor2:  { clave: 'P30004', rol: 'profesor', estado: 'activa' },
  auxiliar:   { clave: 'P30002', rol: 'profesor', estado: 'activa', admin: 'auxiliar' },
  principal:  { clave: 'P30003', rol: 'profesor', estado: 'activa', admin: 'principal' },
};
const PADRON = {
  '200001': { clave: '200001', nombre: 'Ana Prueba', rol: 'exlaed', correo: 'ana@example.com', generacion: 2019, estado: 'activo', origen: 'carga' },
  '200002': { clave: '200002', nombre: 'Luis Prueba', rol: 'exlaed', correo: 'luis@example.com', generacion: 2020, estado: 'activo', origen: 'carga' },
  '100001': { clave: '100001', nombre: 'Eva Prueba', rol: 'alumno', correo: 'eva.prueba@udem.edu', estado: 'activo', origen: 'carga' },
};

const db = (uid) => uid
  ? env.authenticatedContext(uid, { email_verified: true, firebase: { sign_in_provider: 'password' } }).firestore()
  : env.unauthenticatedContext().firestore();

// Escribe un cambio administrado junto con su registro de bitácora, en un solo lote.
async function conBitacora(uid, accion, objetivo, cambio) {
  const d = db(uid);
  const id = 'acc_' + Math.random().toString(36).slice(2, 14);
  const b = d.batch();
  b.set(d.doc('auditoria/' + id), { accion, actor: uid, objetivo, fecha: TS() });
  cambio(d, b, id);
  return b.commit();
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-laed',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    for (const [uid, m] of Object.entries(M)) await d.doc('miembros/' + uid).set(m);
    for (const [k, p] of Object.entries(PADRON)) await d.doc('padron/' + k).set(p);
    await d.doc('recursos/guia1').set({ titulo: 'Guía de render', resumen: '', tipo: 'guia', audiencia: ['alumno', 'exlaed'], estado: 'publicado', enlace: 'https://drive.google.com/x', autor: 'profesor' });
    await d.doc('recursos/doc1').set({ titulo: 'Rúbrica', resumen: '', tipo: 'docente', audiencia: ['profesor'], estado: 'publicado', enlace: 'https://drive.google.com/y', autor: 'profesor' });
    await d.doc('directorio/exlaed2').set({ nombre: 'Luis Prueba', generacion: 2020, trayectoria: [], disciplinas: [], visible: true });
    await d.doc('directorio/oculto').set({ nombre: 'Otro', generacion: 2018, trayectoria: [], disciplinas: [], visible: false });
    await d.doc('contactos/exlaed2').set({ correo: 'luis@example.com', telefono: '', alertas: false, consentimiento: true });
    await d.doc('solicitudes/' + sha('x@example.com')).set({ nombre: 'Equis', clave: '999999', correo: 'x@example.com', tipo: 'exlaed', estado: 'pendiente' });
    await d.doc('auditoria/viejo').set({ accion: 'reactivar', actor: 'principal', objetivo: 'alumno' });
    await d.doc('catalogos/referencias').set({ audiencia: ['alumno', 'exlaed', 'profesor'], version: 1, datos: '{}' });
    await d.doc('catalogos/solo-profes').set({ audiencia: ['profesor'], version: 1, datos: '{}' });
    // Semestre de prácticas en curso: «profesor» es el responsable; «profesor2» no.
    await d.doc('periodos/2027-1').set({ nombre: 'Primavera 2027', inicio: '2027-01-11', fin: '2027-05-29', responsables: ['profesor'], historial: [] });
    await d.doc('sistema/periodo_practicas').set({ id: '2027-1' });
    await d.doc('academias/animacion-3d').set({ nombre: 'Animación 3D', activa: true, orden: 3 });
    await d.doc('perfiles_docentes/profesor2').set({ academias: ['animacion-3d', 'vfx'], lider: ['animacion-3d'] });
    await d.doc('catalogos/practicas-vacantes').set({ audiencia: ['alumno', 'profesor'], version: 1, datos: '{}' });
    await d.doc('aprobaciones/apr_exlaed').set({ uid: 'exlaed', nombre: 'Ana Prueba', correo: 'ana@example.com', rol: 'exlaed', clave: '200001', origen: 'padron_solicitud', aprobadoPor: 'procesador', aprobadoPorNombre: 'Automática: coincidió con el padrón', aprobado: new Date('2026-12-26T14:00:00Z'), solicitud: null, registrado: new Date('2026-12-26T14:00:00Z') });
  });
});

const solicitud = (correo, extra = {}) => ({ nombre: 'Persona Externa', clave: '123456', correo, tipo: 'exlaed', estado: 'nueva', creado: TS(), ...extra });

// ── Visitante sin sesión ─────────────────────────────────────────
test('visitante: crea una solicitud válida', () =>
  assertSucceeds(db().doc('solicitudes/' + sha('nueva@example.com')).set(solicitud('nueva@example.com'))));
test('visitante: no crea solicitud con id que no corresponde al correo', () =>
  assertFails(db().doc('solicitudes/abc').set(solicitud('nueva@example.com'))));
test('visitante: no crea solicitud ya aprobada', () =>
  assertFails(db().doc('solicitudes/' + sha('n2@example.com')).set(solicitud('n2@example.com', { estado: 'aprobada' }))));
test('visitante: no repite solicitud del mismo correo', () =>
  assertFails(db().doc('solicitudes/' + sha('x@example.com')).set(solicitud('x@example.com'))));
test('visitante: no lee solicitudes', () => assertFails(db().doc('solicitudes/' + sha('x@example.com')).get()));
test('visitante: no lee recursos', () => assertFails(db().doc('recursos/guia1').get()));
test('visitante: no lee directorio', () => assertFails(db().doc('directorio/exlaed2').get()));
test('visitante: no lee padrón', () => assertFails(db().doc('padron/200001').get()));

// ── Alumno ───────────────────────────────────────────────────────
test('alumno: lee su ficha', () => assertSucceeds(db('alumno').doc('miembros/alumno').get()));
test('alumno: no lee la ficha de otro', () => assertFails(db('alumno').doc('miembros/alumno2').get()));
test('alumno: no cambia su propio rol', () =>
  assertFails(db('alumno').doc('miembros/alumno').update({ rol: 'profesor' })));
test('alumno: lee guía publicada para alumnos', () => assertSucceeds(db('alumno').doc('recursos/guia1').get()));
test('alumno: no lee material docente', () => assertFails(db('alumno').doc('recursos/doc1').get()));
test('alumno: lee directorio visible', () => assertSucceeds(db('alumno').doc('directorio/exlaed2').get()));
test('alumno: no lee perfil oculto del directorio', () => assertFails(db('alumno').doc('directorio/oculto').get()));
test('alumno: no lee datos de contacto', () => assertFails(db('alumno').doc('contactos/exlaed2').get()));
test('alumno: no escribe en el directorio', () =>
  assertFails(db('alumno').doc('directorio/alumno').set({ nombre: 'Eva Prueba', generacion: 2020, trayectoria: [], disciplinas: [], visible: true, actualizado: TS() })));
test('alumno: envía proyecto a revisión', () =>
  assertSucceeds(db('alumno').doc('proyectos/p1').set({ titulo: 'Corto final', descripcion: 'Animación 2D', disciplina: 'Animación 2D', enlace: 'https://vimeo.com/1', autor: 'alumno', estado: 'en_revision', creado: TS(), actualizado: TS() })));
test('alumno: no publica su proyecto sin revisión', () =>
  assertFails(db('alumno').doc('proyectos/p2').set({ titulo: 'Corto final', descripcion: '', disciplina: 'Animación 2D', enlace: 'https://vimeo.com/1', autor: 'alumno', estado: 'publicado', creado: TS(), actualizado: TS() })));

// ── Cuenta suspendida ───────────────────────────────────────────
test('suspendido: ya no lee recursos', () => assertFails(db('suspendido').doc('recursos/guia1').get()));
test('suspendido: ya no lee directorio', () => assertFails(db('suspendido').doc('directorio/exlaed2').get()));

// ── ExLAED ───────────────────────────────────────────────────────
const perfil = (extra = {}) => ({ nombre: 'Ana Prueba', generacion: 2019, visible: true, disciplinas: ['Animación 3D'], actualizado: TS(),
  trayectoria: [{ puesto: 'Animadora 3D', estudio: 'Estudio Ejemplo', desde: 2020 }], ...extra });
test('exlaed: publica su trayectoria', () => assertSucceeds(db('exlaed').doc('directorio/exlaed').set(perfil())));
test('exlaed: no publica un correo en su trayectoria', () =>
  assertFails(db('exlaed').doc('directorio/exlaed').set(perfil({ trayectoria: [{ puesto: 'Escríbeme a ana@example.com', estudio: 'X', desde: 2020 }] }))));
test('exlaed: no publica un teléfono en su trayectoria', () =>
  assertFails(db('exlaed').doc('directorio/exlaed').set(perfil({ trayectoria: [{ puesto: 'Animadora', estudio: 'Tel 8112345678', desde: 2020 }] }))));
test('exlaed: no usa un nombre distinto al del padrón', () =>
  assertFails(db('exlaed').doc('directorio/exlaed').set(perfil({ nombre: 'Otra Persona' }))));
test('exlaed: no escribe el perfil de otra persona', () => assertFails(db('exlaed').doc('directorio/exlaed2').set(perfil())));
test('exlaed: guarda sus datos de contacto', () =>
  assertSucceeds(db('exlaed').doc('contactos/exlaed').set({ correo: 'ana@example.com', telefono: '', alertas: true, consentimiento: true, actualizado: TS() })));
test('exlaed: no lee datos de contacto de otra persona', () => assertFails(db('exlaed').doc('contactos/exlaed2').get()));

// ── Profesor ─────────────────────────────────────────────────────
const recurso = (extra = {}) => ({ titulo: 'Plantilla de rig', resumen: '', tipo: 'plantilla', audiencia: ['alumno'], estado: 'en_revision',
  enlace: 'https://drive.google.com/z', autor: 'profesor', creado: TS(), actualizado: TS(), ...extra });
test('profesor: lee material docente', () => assertSucceeds(db('profesor').doc('recursos/doc1').get()));
test('profesor: publica material docente directo', () =>
  assertSucceeds(db('profesor').doc('recursos/r1').set(recurso({ tipo: 'docente', audiencia: ['profesor'], estado: 'publicado' }))));
test('profesor: propone guía para alumnos (en revisión)', () => assertSucceeds(db('profesor').doc('recursos/r2').set(recurso())));
test('profesor: no publica directo una guía para alumnos', () =>
  assertFails(db('profesor').doc('recursos/r3').set(recurso({ estado: 'publicado' }))));
test('profesor: publica aviso para alumnos', () =>
  assertSucceeds(db('profesor').doc('avisos/a1').set({ titulo: 'Entrega', cuerpo: 'Viernes', audiencia: ['alumno'], publicado: true, autor: 'profesor', creado: TS(), actualizado: TS() })));
test('profesor: no publica aviso para ExLAED', () =>
  assertFails(db('profesor').doc('avisos/a2').set({ titulo: 'Entrega', cuerpo: 'Viernes', audiencia: ['exlaed'], publicado: true, autor: 'profesor', creado: TS(), actualizado: TS() })));
test('profesor: no lee solicitudes de acceso', () => assertFails(db('profesor').doc('solicitudes/' + sha('x@example.com')).get()));

// ── Administrador auxiliar ──────────────────────────────────────
const revisar = (uid, estado, extra = {}) => (d, b, id) =>
  b.update(d.doc('solicitudes/' + sha('x@example.com')), { estado, revisadoPor: uid, revisado: TS(), ultimaAccion: id, ...extra });
test('auxiliar: lee solicitudes', () => assertSucceeds(db('auxiliar').doc('solicitudes/' + sha('x@example.com')).get()));
test('auxiliar: aprueba con bitácora', () =>
  assertSucceeds(conBitacora('auxiliar', 'aprobar_solicitud', 'x', revisar('auxiliar', 'aprobada', { rolAsignado: 'exlaed' }))));
test('auxiliar: no aprueba sin bitácora', () =>
  assertFails(db('auxiliar').doc('solicitudes/' + sha('x@example.com')).update({ estado: 'aprobada', rolAsignado: 'exlaed', revisadoPor: 'auxiliar', revisado: TS(), ultimaAccion: 'acc_inexistente' })));
test('auxiliar: no aprueba sin asignar rol', () =>
  assertFails(conBitacora('auxiliar', 'aprobar_solicitud', 'x', revisar('auxiliar', 'aprobada'))));
const fichaAdmin = (uid, cambios) => (d, b, id) =>
  b.update(d.doc('miembros/' + cambios.uid), { ...cambios.datos, actualizado: TS(), actualizadoPor: uid, ultimaAccion: id });
test('auxiliar: suspende a un alumno con bitácora', () =>
  assertSucceeds(conBitacora('auxiliar', 'suspender', 'alumno', fichaAdmin('auxiliar', { uid: 'alumno', datos: { estado: 'suspendida' } }))));
test('auxiliar: no nombra administradores', () =>
  assertFails(conBitacora('auxiliar', 'cambiar_admin', 'profesor', fichaAdmin('auxiliar', { uid: 'profesor', datos: { admin: 'auxiliar' } }))));
test('auxiliar: no suspende al administrador principal', () =>
  assertFails(conBitacora('auxiliar', 'suspender', 'principal', fichaAdmin('auxiliar', { uid: 'principal', datos: { estado: 'suspendida' } }))));
test('auxiliar: no lee el padrón', () => assertFails(db('auxiliar').doc('padron/200001').get()));
test('auxiliar: no lee datos de contacto', () => assertFails(db('auxiliar').doc('contactos/exlaed2').get()));
test('auxiliar: no registra una acción a nombre de otro', () =>
  assertFails(db('auxiliar').doc('auditoria/falso').set({ accion: 'suspender', actor: 'principal', objetivo: 'alumno', fecha: TS() })));

// ── Administrador principal ─────────────────────────────────────
test('principal: lee el padrón', () => assertSucceeds(db('principal').doc('padron/200001').get()));
test('principal: lee datos de contacto', () => assertSucceeds(db('principal').doc('contactos/exlaed2').get()));
test('principal: carga una persona al padrón con bitácora', () =>
  assertSucceeds(conBitacora('principal', 'cargar_padron', '100009', (d, b, id) =>
    b.set(d.doc('padron/100009'), { clave: '100009', nombre: 'Nuevo Alumno', rol: 'alumno', correo: 'nuevo.alumno@udem.edu', estado: 'activo', origen: 'carga', actualizado: TS(), ultimaAccion: id }))));
test('principal: no carga alumno con correo no institucional', () =>
  assertFails(conBitacora('principal', 'cargar_padron', '100010', (d, b, id) =>
    b.set(d.doc('padron/100010'), { clave: '100010', nombre: 'Otro Alumno', rol: 'alumno', correo: 'otro@gmail.com', estado: 'activo', origen: 'carga', actualizado: TS(), ultimaAccion: id }))));
// Alta manual desde el panel (Cuentas)
const altaPadron = (uid, clave, extra = {}) => (d, b, id) => b.set(d.doc('padron/' + clave), { clave, nombre: 'Ana Colaboradora', rol: 'profesor',
  correo: 'ana.colabora@udem.edu', estado: 'activo', origen: 'alta_manual', invitar: true, nivel: 'auxiliar', cargo: 'Coordinación', altaPor: uid,
  actualizado: TS(), ultimaAccion: id, ...extra });
test('principal: da de alta a un colaborador de administración con invitación y bitácora', () =>
  assertSucceeds(conBitacora('principal', 'alta_cuenta', 'padron/P40001', altaPadron('principal', 'P40001'))));
test('principal: no puede crear un nivel principal ni dar administración a un alumno', async () => {
  await assertFails(conBitacora('principal', 'alta_cuenta', 'padron/P40002', altaPadron('principal', 'P40002', { nivel: 'principal' })));
  await assertFails(conBitacora('principal', 'alta_cuenta', 'padron/A40003', altaPadron('principal', 'A40003', { rol: 'alumno' })));
});
test('auxiliar y profesor: no dan de alta cuentas', async () => {
  await assertFails(conBitacora('auxiliar', 'alta_cuenta', 'padron/P40004', altaPadron('auxiliar', 'P40004', { nivel: null })));
  await assertFails(conBitacora('profesor', 'alta_cuenta', 'padron/P40005', altaPadron('profesor', 'P40005', { nivel: null })));
});
test('principal: no registra el alta a nombre de otra persona', () =>
  assertFails(conBitacora('principal', 'alta_cuenta', 'padron/P40006', altaPadron('principal', 'P40006', { altaPor: 'auxiliar' }))));
test('principal: no duplica una clave del padrón (create sobre existente falla)', async () => {
  await assertSucceeds(conBitacora('principal', 'alta_cuenta', 'padron/P40007', altaPadron('principal', 'P40007')));
  // Volver a «crear» la misma clave es una actualización: con la acción de alta no pasa.
  await assertFails(conBitacora('principal', 'alta_cuenta', 'padron/P40007', altaPadron('principal', 'P40007')));
  await assertSucceeds(conBitacora('principal', 'invitar_cuenta', 'padron/P40007', (d, b, id) =>
    b.update(d.doc('padron/P40007'), { invitar: true, actualizado: TS(), ultimaAccion: id })));
});

// Contactos de estudios con convenio
const contacto = (uid, extra = {}) => ({ estudio_id: 'estudio-a', estudio_nombre: 'Estudio A', nombre: 'Mara López', correo: 'mara@estudio-a.mx',
  cargo: 'Producción', telefono: '+52 81 1234 5678', otros: '', estado: 'activo', relacion: 'practicas',
  creado: TS(), creadoPor: uid, actualizado: TS(), actualizadoPor: uid, ...extra });
const CID = 'estudios_privado/estudio-a/contactos/mara-estudio-a.mx';
test('principal: da de alta un contacto de estudio con bitácora; el id es el correo (sin duplicados)', async () => {
  await assertSucceeds(conBitacora('principal', 'alta_contacto_estudio', CID, (d, b, id) => b.set(d.doc(CID), { ...contacto('principal'), ultimaAccion: id })));
  await assertFails(conBitacora('principal', 'alta_contacto_estudio', CID, (d, b, id) => b.set(d.doc(CID), { ...contacto('principal'), ultimaAccion: id })));
  await assertFails(conBitacora('principal', 'alta_contacto_estudio', 'otro', (d, b, id) =>
    b.set(d.doc('estudios_privado/estudio-a/contactos/otro-id'), { ...contacto('principal'), ultimaAccion: id })));
});
test('principal: edita y desactiva un contacto; no cambia su correo ni lo borra', async () => {
  await conBitacora('principal', 'alta_contacto_estudio', CID, (d, b, id) => b.set(d.doc(CID), { ...contacto('principal'), ultimaAccion: id }));
  await assertSucceeds(conBitacora('principal', 'editar_contacto_estudio', CID, (d, b, id) =>
    b.update(d.doc(CID), { cargo: 'Dirección de producción', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertSucceeds(conBitacora('principal', 'desactivar_contacto_estudio', CID, (d, b, id) =>
    b.update(d.doc(CID), { estado: 'inactivo', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertFails(conBitacora('principal', 'editar_contacto_estudio', CID, (d, b, id) =>
    b.update(d.doc(CID), { correo: 'otra@estudio-a.mx', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertFails(db('principal').doc(CID).delete());
});
test('contactos de estudios: los profesores los leen; alumnos, ExLAED y visitantes no; nadie más los escribe', async () => {
  await conBitacora('principal', 'alta_contacto_estudio', CID, (d, b, id) => b.set(d.doc(CID), { ...contacto('principal'), ultimaAccion: id }));
  await assertSucceeds(db('profesor').doc(CID).get());
  await assertFails(db('profesor2').doc(CID).get());   // no es responsable del semestre en curso
  for (const quien of ['alumno', 'exlaed']) await assertFails(db(quien).doc(CID).get());
  await assertFails(db().doc(CID).get());
  await assertFails(conBitacora('auxiliar', 'alta_contacto_estudio', 'x', (d, b, id) =>
    b.set(d.doc('estudios_privado/estudio-b/contactos/ana-estudio-b.mx'), { ...contacto('auxiliar', { estudio_id: 'estudio-b', correo: 'ana@estudio-b.mx' }), ultimaAccion: id })));
});

test('principal: nombra un administrador auxiliar', () =>
  assertSucceeds(conBitacora('principal', 'cambiar_admin', 'profesor', fichaAdmin('principal', { uid: 'profesor', datos: { admin: 'auxiliar' } }))));
test('principal: no nombra otro administrador principal desde el sitio', () =>
  assertFails(conBitacora('principal', 'cambiar_admin', 'profesor', fichaAdmin('principal', { uid: 'profesor', datos: { admin: 'principal' } }))));
test('principal: no modifica su propia ficha', () =>
  assertFails(conBitacora('principal', 'cambiar_rol', 'principal', fichaAdmin('principal', { uid: 'principal', datos: { rol: 'alumno' } }))));

// ── Bitácora ─────────────────────────────────────────────────────
test('bitácora: nadie la edita', () => assertFails(db('principal').doc('auditoria/viejo').update({ detalle: 'cambio' })));
test('bitácora: nadie la borra', () => assertFails(db('principal').doc('auditoria/viejo').delete()));
test('bitácora: los miembros no la leen', () => assertFails(db('alumno').doc('auditoria/viejo').get()));

// ── Fase 3: lo que hacen exactamente las páginas de acceso y de Solicitudes ──
test('fase 3 · página de acceso: crea la solicitud con mensaje, como lo hace acceso.js', () =>
  assertSucceeds(db().doc('solicitudes/' + sha('pagina@example.com')).set(solicitud('pagina@example.com', { mensaje: 'Soy de la generación 2019.' }))));
test('fase 3 · página de acceso: rechaza un mensaje con enlace', () =>
  assertFails(db().doc('solicitudes/' + sha('enlace@example.com')).set(solicitud('enlace@example.com', { mensaje: 'Mi portafolio: www.ejemplo.com' }))));
test('fase 3 · página de acceso: rechaza estado distinto de «nueva» y campos extra', () =>
  assertFails(db().doc('solicitudes/' + sha('extra@example.com')).set(solicitud('extra@example.com', { rolAsignado: 'profesor' }))));
test('fase 3 · módulo de Solicitudes: la administración lista las pendientes con «estado in»', () =>
  assertSucceeds(db('auxiliar').collection('solicitudes').where('estado', 'in', ['pendiente', 'en_revision', 'info_solicitada']).get()));
test('fase 3 · módulo de Solicitudes: un alumno no puede listarlas', () =>
  assertFails(db('alumno').collection('solicitudes').where('estado', 'in', ['pendiente', 'en_revision', 'info_solicitada']).get()));
test('fase 3 · módulo de Solicitudes: rechaza con nota interna y detalle en la bitácora, como solicitudes.js', async () => {
  const d = db('principal'), id = 'acc_' + Math.random().toString(36).slice(2, 26), b = d.batch();
  b.set(d.doc('auditoria/' + id), { accion: 'rechazar_solicitud', actor: 'principal', objetivo: 'solicitudes/' + sha('x@example.com'), detalle: '', fecha: TS() });
  b.update(d.doc('solicitudes/' + sha('x@example.com')), { estado: 'rechazada', revisadoPor: 'principal', revisado: TS(), ultimaAccion: id, notaInterna: 'No es de LAED.' });
  await assertSucceeds(b.commit());
});
test('fase 3 · inicio de sesión: con el correo sin verificar no se lee la propia ficha', () =>
  assertFails(env.authenticatedContext('alumno', { email_verified: false, firebase: { sign_in_provider: 'password' } }).firestore().doc('miembros/alumno').get()));
test('fase 3 · inicio de sesión: con el correo verificado sí se lee la propia ficha', () =>
  assertSucceeds(db('alumno').doc('miembros/alumno').get()));

// ── Fase 3: historial de aprobaciones (solo lectura, lo escribe el procesador) ──
const registro = { uid: 'alumno', nombre: 'Eva Prueba', correo: 'eva.prueba@udem.edu', rol: 'alumno', clave: '100001', origen: 'solicitud_aprobada',
  aprobadoPor: 'principal', aprobadoPorNombre: 'Christian', solicitud: null };
test('historial · la administración principal lo consulta, ordenado por fecha, como historial.js', () =>
  assertSucceeds(db('principal').collection('aprobaciones').orderBy('aprobado', 'desc').limit(500).get()));
test('historial · la administración auxiliar lo consulta', () => assertSucceeds(db('auxiliar').doc('aprobaciones/apr_exlaed').get()));
test('historial · un profesor no lo consulta', () => assertFails(db('profesor').collection('aprobaciones').get()));
test('historial · la persona aprobada no lo consulta', () => assertFails(db('exlaed').doc('aprobaciones/apr_exlaed').get()));
test('historial · un visitante no lo consulta', () => assertFails(db().doc('aprobaciones/apr_exlaed').get()));
test('historial · nadie crea registros desde las páginas, ni la administración principal', () =>
  assertFails(db('principal').doc('aprobaciones/apr_alumno').set({ ...registro, aprobado: TS(), registrado: TS() })));
test('historial · nadie edita un registro, ni la administración principal', () =>
  assertFails(db('principal').doc('aprobaciones/apr_exlaed').update({ aprobadoPorNombre: 'Otra persona' })));
test('historial · nadie borra un registro, ni la administración principal', () =>
  assertFails(db('principal').doc('aprobaciones/apr_exlaed').delete()));
test('historial · la administración lee el estado actual de las cuentas y su bitácora, como historial.js', async () => {
  await assertSucceeds(db('auxiliar').collection('miembros').limit(1000).get());
  await assertSucceeds(db('auxiliar').collection('auditoria').where('objetivo', 'in', ['miembros/exlaed', 'padron/200001']).get());
});
test('historial · un miembro no lee la bitácora de su propia cuenta', () =>
  assertFails(db('exlaed').collection('auditoria').where('objetivo', 'in', ['miembros/exlaed']).get()));

// ── Fase 5: catálogos de consulta (Referencias de VFX y otros) ──
test('catálogos · un alumno activo lee el catálogo de su audiencia', () => assertSucceeds(db('alumno').doc('catalogos/referencias').get()));
test('catálogos · un ExLAED activo lee el catálogo de su audiencia', () => assertSucceeds(db('exlaed').doc('catalogos/referencias').get()));
test('catálogos · un alumno no lee un catálogo solo para profesores', () => assertFails(db('alumno').doc('catalogos/solo-profes').get()));
test('catálogos · alumnos y profesores leen las vacantes de prácticas; un ExLAED no', async () => {
  await assertSucceeds(db('alumno').doc('catalogos/practicas-vacantes').get());
  await assertSucceeds(db('profesor').doc('catalogos/practicas-vacantes').get());
  await assertFails(db('exlaed').doc('catalogos/practicas-vacantes').get());
});
test('catálogos · un visitante sin sesión no lo lee', () => assertFails(db().doc('catalogos/referencias').get()));
test('catálogos · nadie los lista salvo la administración', async () => {
  await assertFails(db('alumno').collection('catalogos').get());
  await assertSucceeds(db('auxiliar').collection('catalogos').get());
});
test('catálogos · nadie los escribe desde las páginas, ni la administración principal', async () => {
  await assertFails(db('principal').doc('catalogos/referencias').update({ version: 2 }));
  await assertFails(db('principal').doc('catalogos/nuevo').set({ audiencia: ['alumno'], version: 1, datos: '{}' }));
  await assertFails(db('principal').doc('catalogos/referencias').delete());
});
test('catálogos · una cuenta suspendida no lo lee', () => assertFails(db('suspendido').doc('catalogos/referencias').get()));

// ── Fase 5: bitácora de postulaciones y cover letters (solo la persona, solo ExLAED) ──
const postulacion = (extra = {}) => ({ vacante: 'Junior FX Artist', empresa: 'Rodeo FX', url: 'https://jobs.smartrecruiters.com/RodeoFX/123',
  fechaAplicacion: '2026-12-28', estado: 'aplicado', notas: 'Envié reel', vacanteId: 'h-rodeo-fx-junior',
  historial: [{ estado: 'aplicado', fecha: '2026-12-28' }], creado: TS(), actualizado: TS(), ...extra });
const carta = (extra = {}) => ({ titulo: 'Rodeo FX · Junior FX', contenido: 'Estimado equipo de Rodeo FX:\n\nMe interesa…', campos: '{"nombre":"Ana"}',
  estudio: 'Rodeo FX', puesto: 'Junior FX Artist', creado: TS(), actualizado: TS(), ...extra });

test('bitácora · un ExLAED registra, lee, actualiza y borra su propia postulación', async () => {
  const r = db('exlaed').doc('postulaciones/exlaed/items/rodeo-junior-fx');
  await assertSucceeds(r.set(postulacion()));
  await assertSucceeds(r.get());
  await assertSucceeds(db('exlaed').collection('postulaciones/exlaed/items').get());
  const actual = (await r.get()).data();
  await assertSucceeds(r.update({ estado: 'entrevista', historial: [...actual.historial, { estado: 'entrevista', fecha: '2026-12-30' }], actualizado: TS() }));
  await assertSucceeds(r.delete());
});
test('bitácora · la misma vacante no se registra dos veces (crear sobre una existente falla)', async () => {
  const r = db('exlaed').doc('postulaciones/exlaed/items/rodeo-junior-fx');
  await assertSucceeds(r.set(postulacion()));
  await assertFails(db('exlaed').doc('postulaciones/exlaed/items/rodeo-junior-fx').set(postulacion({ notas: 'otra' })));
});
test('bitácora · otro ExLAED no la lee, no la lista, no la cambia ni la borra', async () => {
  await assertSucceeds(db('exlaed').doc('postulaciones/exlaed/items/rodeo-junior-fx').set(postulacion()));
  const ajena = db('exlaed2').doc('postulaciones/exlaed/items/rodeo-junior-fx');
  await assertFails(ajena.get());
  await assertFails(db('exlaed2').collection('postulaciones/exlaed/items').get());
  await assertFails(ajena.update({ notas: 'x', actualizado: TS() }));
  await assertFails(ajena.delete());
  await assertFails(db('exlaed2').doc('postulaciones/exlaed/items/nueva-ajena').set(postulacion()));
});
test('bitácora · ni la administración principal ni la auxiliar la consultan', async () => {
  await assertSucceeds(db('exlaed').doc('postulaciones/exlaed/items/rodeo-junior-fx').set(postulacion()));
  await assertFails(db('principal').doc('postulaciones/exlaed/items/rodeo-junior-fx').get());
  await assertFails(db('auxiliar').collection('postulaciones/exlaed/items').get());
  await assertFails(db('principal').collectionGroup('items').get());
});
test('bitácora · un alumno no tiene bitácora (la Bolsa es solo para ExLAED)', () =>
  assertFails(db('alumno').doc('postulaciones/alumno/items/rodeo-junior-fx').set(postulacion())));
test('bitácora · valida estado, enlace, fecha, tamaños y que el historial no se borre', async () => {
  const r = db('exlaed').doc('postulaciones/exlaed/items/rodeo-junior-fx');
  await assertFails(r.set(postulacion({ estado: 'contratado' })));
  await assertFails(r.set(postulacion({ url: 'javascript:alert(1)' })));
  await assertFails(r.set(postulacion({ fechaAplicacion: 'ayer' })));
  await assertFails(r.set(postulacion({ notas: 'x'.repeat(2001) })));
  await assertFails(r.set(postulacion({ notas: '<script>' })));
  await assertFails(r.set(postulacion({ extra: 1 })));
  await assertSucceeds(r.set(postulacion()));
  await assertFails(r.update({ historial: [], actualizado: TS() }));
});
test('cartas · un ExLAED guarda, lee, actualiza y borra sus versiones', async () => {
  const r = db('exlaed').doc('cartas/exlaed/versiones/v1');
  await assertSucceeds(r.set(carta()));
  await assertSucceeds(db('exlaed').collection('cartas/exlaed/versiones').get());
  await assertSucceeds(r.update({ contenido: 'Texto corregido', actualizado: TS() }));
  await assertSucceeds(r.delete());
});
test('cartas · nadie más las lee ni las cambia (otro ExLAED, alumno, administración)', async () => {
  await assertSucceeds(db('exlaed').doc('cartas/exlaed/versiones/v1').set(carta()));
  for (const quien of ['exlaed2', 'alumno', 'principal', 'auxiliar']) {
    await assertFails(db(quien).doc('cartas/exlaed/versiones/v1').get());
    await assertFails(db(quien).doc('cartas/exlaed/versiones/v1').update({ contenido: 'x', actualizado: TS() }));
  }
});
test('cartas · tamaño y campos limitados', async () => {
  await assertFails(db('exlaed').doc('cartas/exlaed/versiones/v2').set(carta({ contenido: 'x'.repeat(12001) })));
  await assertFails(db('exlaed').doc('cartas/exlaed/versiones/v2').set(carta({ firma: 'x' })));
});

/* ── Prácticas v2: el portal registra contactos y aplicaciones que el alumno ya hizo, con evidencia ── */
const AHORA = () => firebase.firestore.Timestamp.now();
const ev = (estado, por, nota = '') => firebase.firestore.FieldValue.arrayUnion({ estado, por, fecha: AHORA(), nota });
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const evidencia = (extra = {}) => ({ matricula: '100001', tipo: 'imagen', nombre: 'correo-enviado.png', datos: PNG, bytes: 70, creado: TS(), ...extra });
const registroP = (extra = {}) => ({
  v: 2, modalidad: 'convenio', clave_registro: 'convenio-estudio-a', matricula: '100001', nombre: 'Eva Prueba', correo: 'eva.prueba@udem.edu',
  semestre: 7, estudio_id: 'estudio-a', empresa: 'Estudio A', puesto: '', vacante_url: null, contacto: 'practicas@estudio-a.mx', medio: 'correo',
  fecha_envio: firebase.firestore.Timestamp.fromMillis(Date.now() - 10 * 864e5), sin_respuesta: true, portafolio: 'https://www.artstation.com/evaprueba',
  nota_alumno: '', evidencias: ['e0000001'], estado: 'registrado', resultado: null, revisor: null, periodo: '2027-1',
  creado: TS(), actualizado: TS(), historial: [{ estado: 'registrado', por: '100001', fecha: AHORA(), nota: '' }], ...extra,
});
const externa = (extra = {}) => registroP({ modalidad: 'externa', clave_registro: 'externa-empresa-b-3d-intern', estudio_id: null, empresa: 'Empresa B',
  puesto: '3D Intern', vacante_url: 'https://empresa-b.com/vacantes/3d', contacto: 'Portal de la empresa', medio: 'plataforma', sin_respuesta: false, ...extra });
// Registro y evidencia se escriben juntos, como lo hace la página.
async function registrar(quien, id, doc, ev = evidencia()) {
  const d = db(quien), b = d.batch();
  b.set(d.doc('practicas/' + id), doc);
  b.set(d.doc('practicas/' + id + '/evidencias/' + doc.evidencias[doc.evidencias.length - 1]), ev);
  return b.commit();
}
const ID = '100001__convenio-estudio-a', IDX = '100001__externa-empresa-b-3d-intern';

test('prácticas · un alumno de 7.º semestre registra un contacto con convenio CON evidencia', () => assertSucceeds(registrar('alumno', ID, registroP())));
test('prácticas · sin evidencia adjunta no se puede registrar nada', () => assertFails(db('alumno').doc('practicas/' + ID).set(registroP())));
test('prácticas · convenio: hay que confirmar que no hubo respuesta y a quién se escribió', async () => {
  await assertFails(registrar('alumno', ID, registroP({ sin_respuesta: false })));
  await assertFails(registrar('alumno', ID, registroP({ contacto: '' })));
});
test('prácticas · externa: pide empresa y puesto; no se registra como convenio', async () => {
  await assertSucceeds(registrar('alumno', IDX, externa()));
  await assertFails(registrar('alumno', '100001__externa-empresa-c-x', externa({ clave_registro: 'externa-empresa-c-x', puesto: '' })));
});
test('prácticas · de 6.º semestre, otro alumno, un ExLAED o un id que no corresponde: no', async () => {
  await assertFails(registrar('alumno', ID, registroP({ semestre: 6 })));
  await assertFails(registrar('alumno', '100002__convenio-estudio-a', registroP({ matricula: '100002' })));
  await assertFails(registrar('exlaed', '200001__convenio-estudio-a', registroP({ matricula: '200001' })));
  await assertFails(registrar('alumno', 'cualquier-id', registroP()));
});
test('prácticas · no se registra dos veces el mismo contacto', async () => {
  await assertSucceeds(registrar('alumno', ID, registroP()));
  await assertFails(registrar('alumno', ID, registroP({ evidencias: ['e0000002'] })));
});
test('prácticas · nadie puede crear un registro ya avanzado ni con fecha futura', async () => {
  await assertFails(registrar('alumno', ID, registroP({ estado: 'en_seguimiento', historial: [{ estado: 'en_seguimiento', por: '100001', fecha: AHORA(), nota: '' }] })));
  await assertFails(registrar('alumno', ID, registroP({ fecha_envio: firebase.firestore.Timestamp.fromMillis(Date.now() + 5 * 864e5) })));
});
test('prácticas · la evidencia: solo imagen o PDF, la ve el dueño y los profesores, nadie la cambia', async () => {
  await assertFails(registrar('alumno', ID, registroP(), evidencia({ datos: 'data:text/html;base64,PGgxPg==' })));
  await assertSucceeds(registrar('alumno', ID, registroP()));
  await assertSucceeds(db('alumno').doc('practicas/' + ID + '/evidencias/e0000001').get());
  await assertSucceeds(db('profesor').doc('practicas/' + ID + '/evidencias/e0000001').get());
  await assertFails(db('alumno2').doc('practicas/' + ID + '/evidencias/e0000001').get());
  await assertFails(db('alumno').doc('practicas/' + ID + '/evidencias/e0000001').update({ nombre: 'otra.png' }));
  await assertFails(db('alumno').doc('practicas/' + ID + '/evidencias/e0000001').delete());
});
test('prácticas · el alumno ve solo sus registros; el profesor, los de su semestre', async () => {
  await assertSucceeds(registrar('alumno', ID, registroP()));
  await assertSucceeds(db('alumno').collection('practicas').where('matricula', '==', '100001').get());
  await assertFails(db('alumno2').doc('practicas/' + ID).get());
  await assertSucceeds(db('profesor').collection('practicas').where('periodo', '==', '2027-1').get());
  await assertFails(db('profesor').collection('practicas').orderBy('actualizado', 'desc').limit(50).get());   // sin filtrar por su semestre, no
});
test('prácticas · el profesor coteja y da seguimiento; el alumno no puede avanzar su propio registro', async () => {
  await assertSucceeds(registrar('alumno', ID, registroP()));
  const a = db('alumno').doc('practicas/' + ID), p = db('profesor').doc('practicas/' + ID);
  await assertFails(a.update({ estado: 'en_seguimiento', revisor: '100001', actualizado: TS(), historial: ev('en_seguimiento', '100001') }));
  await assertSucceeds(p.update({ estado: 'en_seguimiento', revisor: 'P30001', actualizado: TS(), historial: ev('en_seguimiento', 'P30001', 'Evidencia cotejada.') }));
  await assertFails(p.update({ actualizado: TS(), historial: ev('en_seguimiento', 'P30001', 'corta') }));
  await assertSucceeds(p.update({ actualizado: TS(), historial: ev('en_seguimiento', 'P30001', 'Escribí a la coordinación del estudio el 5 de enero.') }));
  await assertSucceeds(a.update({ actualizado: TS(), historial: ev('en_seguimiento', '100001', 'El estudio me respondió hoy.') }));
  await assertFails(p.update({ estado: 'cerrada', resultado: 'inventado', actualizado: TS(), historial: ev('cerrada', 'P30001') }));
  await assertSucceeds(p.update({ estado: 'cerrada', resultado: 'entrevista', actualizado: TS(), historial: ev('cerrada', 'P30001') }));
});
test('prácticas · devuelto: el alumno completa con una evidencia nueva; sin evidencia nueva no', async () => {
  await assertSucceeds(registrar('alumno', IDX, externa()));
  const a = db('alumno').doc('practicas/' + IDX), p = db('profesor').doc('practicas/' + IDX);
  await assertFails(p.update({ estado: 'devuelta', actualizado: TS(), historial: ev('devuelta', 'P30001', 'corta') }));
  await assertSucceeds(p.update({ estado: 'devuelta', actualizado: TS(), historial: ev('devuelta', 'P30001', 'La captura no muestra la fecha del envío.') }));
  await assertFails(a.update({ estado: 'registrado', actualizado: TS(), historial: ev('registrado', '100001') }));
  const d = db('alumno'), b = d.batch();
  b.update(d.doc('practicas/' + IDX), { estado: 'registrado', evidencias: ['e0000001', 'e0000002'], actualizado: TS(), historial: ev('registrado', '100001', 'Nueva captura con fecha.') });
  b.set(d.doc('practicas/' + IDX + '/evidencias/e0000002'), evidencia());
  await assertSucceeds(b.commit());
  await assertSucceeds(p.update({ estado: 'no_valida', actualizado: TS(), historial: ev('no_valida', 'P30001', 'La evidencia no corresponde a esta empresa.') }));
});
test('prácticas · los registros anteriores (sin v2) quedan de solo lectura', async () => {
  await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc('practicas/viejo').set({ matricula: '100001', estado: 'aprobada', historial: [] }));
  await assertSucceeds(db('alumno').doc('practicas/viejo').get());
  await assertFails(db('profesor').doc('practicas/viejo').update({ estado: 'enviando', actualizado: TS(), historial: ev('enviando', 'P30001') }));
});
test('prácticas · los contactos de los estudios (estudios_privado) no se leen desde ninguna página', async () => {
  await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc('estudios_privado/estudio-a').set({ correo_practicas: 'x@y.com', activo: true }));
  for (const quien of ['alumno', 'profesor', 'principal']) await assertFails(db(quien).doc('estudios_privado/estudio-a').get());
});

/* ── Semestres, subroles y supervisión (29/12/2026) ── */
test('prácticas · el registro queda ligado al semestre en curso; otro semestre no se acepta', async () => {
  await assertFails(registrar('alumno', ID, registroP({ periodo: '2026-2' })));
  await assertFails(registrar('alumno', ID, (({ periodo, ...r }) => r)(registroP())));
  await assertSucceeds(registrar('alumno', ID, registroP()));
});
test('prácticas · solo el responsable del semestre ve y atiende; otro profesor y el colaborador no; el propietario solo supervisa', async () => {
  await assertSucceeds(registrar('alumno', ID, registroP()));
  await assertSucceeds(db('profesor').collection('practicas').where('periodo', '==', '2027-1').get());
  await assertSucceeds(db('profesor').doc('practicas/' + ID + '/evidencias/e0000001').get());
  await assertFails(db('profesor2').doc('practicas/' + ID).get());
  await assertFails(db('profesor2').collection('practicas').where('periodo', '==', '2027-1').get());
  await assertFails(db('auxiliar').doc('practicas/' + ID).get());
  await assertSucceeds(db('principal').collection('practicas').orderBy('actualizado', 'desc').get());
  await assertSucceeds(db('principal').doc('practicas/' + ID + '/evidencias/e0000001').get());
  await assertFails(db('principal').doc('practicas/' + ID).update({ estado: 'en_seguimiento', revisor: 'P30003', actualizado: TS(), historial: ev('en_seguimiento', 'P30003', 'x') }));
  await assertFails(db('profesor2').doc('practicas/' + ID).update({ estado: 'en_seguimiento', revisor: 'P30004', actualizado: TS(), historial: ev('en_seguimiento', 'P30004', 'x') }));
  await assertSucceeds(db('profesor').doc('practicas/' + ID).update({ estado: 'en_seguimiento', revisor: 'P30001', actualizado: TS(), historial: ev('en_seguimiento', 'P30001', 'Evidencia cotejada.') }));
});
const cambiarResponsables = (resp) => (d, b, id) => b.update(d.doc('periodos/2027-1'), { responsables: resp,
  historial: firebase.firestore.FieldValue.arrayUnion({ responsables: resp, por: 'principal', fecha: AHORA() }), actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id });
test('semestres · cambiar de responsable no mueve ni reinicia registros: el nuevo los ve con su historial; el anterior deja de verlos', async () => {
  await assertSucceeds(registrar('alumno', ID, registroP()));
  await db('profesor').doc('practicas/' + ID).update({ estado: 'en_seguimiento', revisor: 'P30001', actualizado: TS(), historial: ev('en_seguimiento', 'P30001', 'Evidencia cotejada.') });
  await assertSucceeds(conBitacora('principal', 'asignar_responsables', 'periodos/2027-1', cambiarResponsables(['profesor2'])));
  const r = await assertSucceeds(db('profesor2').doc('practicas/' + ID).get());
  assert.equal(r.data().historial.length, 2);
  assert.equal(r.data().revisor, 'P30001');
  await assertFails(db('profesor').doc('practicas/' + ID).get());
  await assertFails(db('alumno').doc('practicas/' + ID).update({ periodo: '2026-2', actualizado: TS(), historial: ev('registrado', '100001') }));
});
test('semestres · solo el propietario crea semestres y asigna responsables; el historial de responsables no se reescribe', async () => {
  const crear = (uid) => (d, b, id) => b.set(d.doc('periodos/2027-2'), { nombre: 'Otoño 2027', inicio: '2027-08-09', fin: '2027-12-04', responsables: ['profesor2'],
    historial: [{ responsables: ['profesor2'], por: uid, fecha: AHORA() }], actualizado: TS(), actualizadoPor: uid, ultimaAccion: id });
  await assertFails(conBitacora('auxiliar', 'crear_periodo', 'periodos/2027-2', crear('auxiliar')));
  await assertSucceeds(conBitacora('principal', 'crear_periodo', 'periodos/2027-2', crear('principal')));
  await assertFails(conBitacora('principal', 'asignar_responsables', 'periodos/2027-2', (d, b, id) => b.update(d.doc('periodos/2027-2'),
    { responsables: ['profesor'], historial: [{ responsables: ['profesor'], por: 'principal', fecha: AHORA() }], actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertSucceeds(conBitacora('principal', 'periodo_actual', 'sistema/periodo_practicas', (d, b, id) =>
    b.set(d.doc('sistema/periodo_practicas'), { id: '2027-2', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertFails(conBitacora('principal', 'periodo_actual', 'sistema/periodo_practicas', (d, b, id) =>
    b.set(d.doc('sistema/periodo_practicas'), { id: '2099-9', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
});
test('subroles · el propietario asigna academias y liderazgo; el líder debe pertenecer a la academia; nadie más asigna', async () => {
  const perfil = (uid, a, l) => (d, b, id) => b.set(d.doc('perfiles_docentes/profesor'), { academias: a, lider: l, actualizado: TS(), actualizadoPor: uid, ultimaAccion: id });
  await assertSucceeds(conBitacora('principal', 'asignar_academias', 'perfiles_docentes/profesor', perfil('principal', ['vfx', 'tronco'], ['vfx'])));
  await assertFails(conBitacora('principal', 'asignar_academias', 'perfiles_docentes/profesor', perfil('principal', ['vfx'], ['tronco'])));
  await assertFails(conBitacora('auxiliar', 'asignar_academias', 'perfiles_docentes/profesor', perfil('auxiliar', ['vfx'], [])));
  await assertFails(conBitacora('principal', 'asignar_academias', 'perfiles_docentes/alumno', (d, b, id) =>
    b.set(d.doc('perfiles_docentes/alumno'), { academias: ['vfx'], lider: [], actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertSucceeds(db('profesor2').doc('perfiles_docentes/profesor2').get());
  await assertFails(db('profesor').doc('perfiles_docentes/profesor2').get());
});
test('subroles · ser líder no da permisos de administración ni acceso a prácticas', async () => {
  await assertFails(db('profesor2').collection('solicitudes').get());
  await assertFails(db('profesor2').doc('padron/200001').get());
  await assertFails(db('profesor2').collection('practicas').where('periodo', '==', '2027-1').get());
});
const recursoAcademia = (extra = {}) => ({ titulo: 'Guía de layout 3D', resumen: 'Pasos para armar el layout.', tipo: 'guia', audiencia: ['alumno'],
  estado: 'publicado', enlace: 'https://drive.google.com/z', autor: 'profesor2', creado: TS(), actualizado: TS(), academia: 'animacion-3d', ...extra });
test('Guías · el líder publica directo materiales de su academia; no de otra; un profesor que no es líder no puede usar academia', async () => {
  await assertSucceeds(db('profesor2').doc('recursos/r-lider').set(recursoAcademia()));
  await assertSucceeds(db('alumno').doc('recursos/r-lider').get());
  await assertFails(db('profesor2').doc('recursos/r-otra').set(recursoAcademia({ academia: 'vfx' })));
  await assertFails(db('profesor').doc('recursos/r-no').set(recursoAcademia({ autor: 'profesor' })));
  await assertSucceeds(db('profesor2').doc('recursos/r-lider').update({ estado: 'archivado', actualizado: TS() }));
  await assertFails(db('profesor2').doc('recursos/r-lider').update({ academia: 'vfx', actualizado: TS() }));
});
